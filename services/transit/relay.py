"""Serve a narrow JSON API for the OVd-OD transit layers."""
import csv
import gzip
import hashlib
import io
import json
import math
import os
import tempfile
import threading
import time
import zipfile
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from xml.etree import ElementTree

import zmq
from google.transit import gtfs_realtime_pb2
import kv6
from timetable import load_train_routes, train_route

OVAPI = "https://gtfs.ovapi.nl/nl/"
TRAIN_FEED = "tcp://pubsub.besteffort.ndovloket.nl:7664"
TRAIN_TOPIC = b"/RIG/NStreinpositiesInterface5"
ORIGIN = os.getenv("OVD_TRANSIT_ORIGIN", "https://yvluxemburg.github.io")
USER_AGENT = os.getenv("OVD_TRANSIT_USER_AGENT", "OvD-OD (+https://github.com/yvluxemburg/ovd-od-web)")
snapshots = {}
train_timetable = None
bus_state_lock = threading.Lock()
kv6_fixes = {}
bus_catalog = None


def request(url, headers=None, timeout=15):
    return urlopen(Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})}), timeout=timeout)


def schedule_range(value, limit, etag=None):
    headers = {"Range": value}
    if etag:
        headers["If-Range"] = etag
    with request(OVAPI + "gtfs-nl.zip", headers) as response:
        if response.status != 206 or (etag and response.headers.get("ETag") != etag):
            raise ValueError("Unexpected GTFS range response")
        span, total = response.headers["Content-Range"].removeprefix("bytes ").split("/")
        start, end = map(int, span.split("-"))
        raw = response.read(limit + 1)
        if len(raw) != end - start + 1 or len(raw) > limit:
            raise ValueError("Invalid GTFS range length")
        return start, int(total), response.headers.get("ETag"), raw


def bus_routes():
    tail_start, total, etag, tail = schedule_range("bytes=-65557", 65557)
    with tempfile.TemporaryFile() as archive:
        archive.seek(tail_start)
        archive.write(tail)
        with zipfile.ZipFile(archive) as source:
            entry = source.getinfo("routes.txt")
        if entry.file_size > 4_000_000 or entry.compress_size > 1_000_000:
            raise ValueError("GTFS routes table exceeds size limit")
        # A ZIP local header can have two variable fields of up to 65535 bytes.
        end = min(total - 1, entry.header_offset + 30 + 2 * 65535 + entry.compress_size)
        start, same_total, _, raw = schedule_range(f"bytes={entry.header_offset}-{end}", end-entry.header_offset+1, etag)
        if start != entry.header_offset or same_total != total:
            raise ValueError("Unexpected routes table offset")
        archive.seek(start)
        archive.write(raw)
        with zipfile.ZipFile(archive) as source, source.open("routes.txt") as table:
            rows = csv.DictReader(io.TextIOWrapper(table, encoding="utf-8-sig"))
            return {r["route_id"]: (r["route_short_name"], r["route_long_name"], r["agency_id"]) for r in rows
                    if r["route_type"] == "3" or 700 <= int(r["route_type"] or 0) <= 799}


def point(mode, identifier, label, lon, lat, timestamp):
    if not identifier or not all(isinstance(v, (int, float)) and math.isfinite(v) for v in (lon, lat, timestamp)):
        return None
    if not (2 <= lon <= 9 and 49 <= lat <= 55):
        return None
    return {"mode": mode, "id": str(identifier), "label": label,
            "position": [lon, lat], "at": int(timestamp * 1000)}


def buses(routes):
    with request(OVAPI + "vehiclePositions.pb") as response:
        raw = response.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError("GTFS-RT exceeds size limit")
    feed = gtfs_realtime_pb2.FeedMessage.FromString(raw)
    vehicles = {}
    for entity in feed.entity:
        vehicle = entity.vehicle
        route = vehicle.trip.route_id
        if entity.is_deleted or route not in routes or not vehicle.HasField("position") or not vehicle.timestamp:
            continue
        if not vehicle.position.HasField("latitude") or not vehicle.position.HasField("longitude"):
            continue
        line, description, agency = routes[route]
        vehicle_id = vehicle.vehicle.id or entity.id
        identifier = f"{agency}:{vehicle_id}"
        label = "Bus " + (line or vehicle_id)
        item = point("bus", identifier, label, vehicle.position.longitude, vehicle.position.latitude, vehicle.timestamp)
        if item and item["at"] > vehicles.get(identifier, (None, {}))[1].get("at", 0):
            item.update(line=line, route=description, positionSource="OVapi")
            if vehicle.vehicle.id:
                item["vehicleNumber"] = vehicle.vehicle.id
            vehicles[identifier] = (kv6.ovapi_trip_key(entity.id), item)
    return list(vehicles.values())


def refresh_kv6():
    with zmq.Context.instance().socket(zmq.SUB) as socket:
        socket.maxmsgsize = kv6.MAX_MESSAGE
        socket.rcvhwm = 256
        socket.subscribe(b"/")
        socket.connect(kv6.FEED)
        while True:
            frames = socket.recv_multipart()
            if len(frames) != 2 or not frames[0].endswith(kv6.TOPIC):
                continue
            try:
                fixes = list(kv6.positions(frames[1], time.time()))
                with bus_state_lock:
                    for key, fix in fixes:
                        if fix["at"] > kv6_fixes.get(key, {}).get("at", 0):
                            kv6_fixes[key] = fix
            except (OSError, EOFError, ValueError, ElementTree.ParseError) as error:
                print(f"kv6: {type(error).__name__}", flush=True)


def publish_bus_positions():
    while True:
        now = time.time() * 1000
        cutoff = now - kv6.MAX_AGE * 1000
        with bus_state_lock:
            catalog = bus_catalog
            for key, fix in list(kv6_fixes.items()):
                if fix["at"] <= cutoff:
                    del kv6_fixes[key]
            fixes = kv6_fixes.copy()
        if catalog and time.monotonic() - catalog[0] < 300:
            vehicles = []
            for key, vehicle in catalog[1]:
                fix = fixes.get(key)
                latest = {**vehicle, **fix} if fix and fix["at"] > vehicle["at"] else vehicle
                if cutoff < latest["at"] <= now + 10_000:
                    vehicles.append(latest)
            publish("bus", vehicles)
        time.sleep(2)


def decode_trains(compressed, now):
    with gzip.GzipFile(fileobj=io.BytesIO(compressed)) as stream:
        raw = stream.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError("Train feed exceeds size limit")
    root = ElementTree.fromstring(raw)
    vehicles = {}
    for train in root.findall(".//{*}TreinLocation"):
        identifier = train.findtext("{*}TreinNummer")
        for car in train.findall("{*}TreinMaterieelDelen"):
            try:
                timestamp = datetime.fromisoformat(car.findtext("{*}GpsDatumTijd", "").replace("Z", "+00:00"))
                if timestamp.utcoffset() is None or not -10 <= now - timestamp.timestamp() <= 90:
                    continue
                lon = float(car.findtext("{*}Longitude", ""))
                lat = float(car.findtext("{*}Latitude", ""))
            except ValueError:
                continue
            item = point("train", identifier, "Trein " + str(identifier), lon, lat, timestamp.timestamp())
            if item and item["at"] > vehicles.get(identifier, {}).get("at", 0):
                item.update(train_route(train_timetable, identifier, timestamp.timestamp()) or {})
                vehicles[identifier] = item
    return list(vehicles.values())


def publish(mode, vehicles):
    raw = json.dumps({"vehicles": vehicles}, ensure_ascii=False, separators=(",", ":")).encode()
    tag = 'W/"' + hashlib.sha256(raw).hexdigest() + '"'
    previous = snapshots.get(mode)
    compressed = previous[3] if previous and previous[1] == tag else gzip.compress(raw, compresslevel=3, mtime=0)
    snapshots[mode] = (time.monotonic(), tag, raw, compressed)


def refresh_train_timetable():
    global train_timetable
    while True:
        try:
            train_timetable = load_train_routes(request)
            time.sleep(6 * 3600)
        except Exception as error:
            print(f"timetable: {type(error).__name__}", flush=True)
            time.sleep(300)


def refresh_trains():
    with zmq.Context.instance().socket(zmq.SUB) as socket:
        socket.maxmsgsize = 2_000_000
        socket.rcvhwm = 5
        socket.subscribe(TRAIN_TOPIC)
        socket.connect(TRAIN_FEED)
        while True:
            frames = socket.recv_multipart()
            if len(frames) != 2 or frames[0] != TRAIN_TOPIC:
                continue
            try:
                publish("train", decode_trains(frames[1], time.time()))
            except (OSError, EOFError, ValueError, ElementTree.ParseError) as error:
                print(f"train: {type(error).__name__}", flush=True)


def refresh_buses():
    global bus_catalog
    routes = {}
    next_schedule = 0
    while True:
        interval = 30
        try:
            if time.monotonic() >= next_schedule:
                try:
                    routes = bus_routes()
                    next_schedule = time.monotonic() + 6 * 3600
                except Exception:
                    next_schedule = time.monotonic() + 300
                    if not routes:
                        raise
            catalog = buses(routes)
            with bus_state_lock:
                bus_catalog = (time.monotonic(), catalog)
        except HTTPError as error:
            print(f"bus: HTTP {error.code}", flush=True)
            if error.code == 429:
                interval = 60
        except Exception as error:
            print(f"bus: {type(error).__name__}", flush=True)
        time.sleep(interval)


class Handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        if self.path not in ("/bus", "/train") or self.headers.get("Origin") != ORIGIN:
            self.send_error(403)
            return
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", ORIGIN)
        self.send_header("Access-Control-Allow-Methods", "GET")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.end_headers()

    def do_GET(self):
        mode = self.path.removeprefix("/")
        snapshot = snapshots.get(mode)
        tag = None
        compressed = False
        if mode == "healthz":
            code, body = 200, b'{"ok":true}'
        elif mode not in ("bus", "train"):
            code, body = 404, b"{}"
        elif not snapshot or time.monotonic() - snapshot[0] > 60:
            code, body = 503, b"{}"
        else:
            _, tag, body, gzip_body = snapshot
            if self.headers.get("If-None-Match") == tag:
                code, body = 304, b""
            else:
                code = 200
                compressed = "gzip" in self.headers.get("Accept-Encoding", "").split(", ")
                if compressed:
                    body = gzip_body
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache" if tag else "no-store")
        if tag:
            self.send_header("ETag", tag)
            self.send_header("Vary", "Accept-Encoding")
        if compressed:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Access-Control-Allow-Origin", ORIGIN)
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    threading.Thread(target=refresh_buses, daemon=True).start()
    threading.Thread(target=refresh_kv6, daemon=True).start()
    threading.Thread(target=publish_bus_positions, daemon=True).start()
    threading.Thread(target=refresh_trains, daemon=True).start()
    threading.Thread(target=refresh_train_timetable, daemon=True).start()
    host = os.getenv("OVD_TRANSIT_HOST", "127.0.0.1")
    port = int(os.getenv("OVD_TRANSIT_PORT", os.getenv("PORT", "8787")))
    ThreadingHTTPServer((host, port), Handler).serve_forever()
