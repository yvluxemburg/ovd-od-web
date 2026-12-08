"""Serve a narrow JSON API for the OVd-OD transit layers."""
import csv
import gzip
import io
import json
import math
import os
import shutil
import tempfile
import threading
import time
import zipfile
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen
from xml.etree import ElementTree

import zmq
from google.transit import gtfs_realtime_pb2

OVAPI = "https://gtfs.ovapi.nl/nl/"
TRAIN_FEED = "tcp://pubsub.besteffort.ndovloket.nl:7664"
TRAIN_TOPIC = b"/RIG/NStreinpositiesInterface5"
ORIGIN = os.getenv("OVD_TRANSIT_ORIGIN", "https://yvluxemburg.github.io")
USER_AGENT = os.getenv("OVD_TRANSIT_USER_AGENT", "OvD-OD (+https://github.com/yvluxemburg/ovd-od-web)")
snapshots = {}


def request(url, headers=None, timeout=15):
    return urlopen(Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})}), timeout=timeout)


def bus_routes():
    with tempfile.TemporaryFile() as archive, request(OVAPI + "gtfs-nl.zip", timeout=45) as response:
        shutil.copyfileobj(response, archive)
        with zipfile.ZipFile(archive) as source, source.open("routes.txt") as table:
            rows = csv.DictReader(io.TextIOWrapper(table, encoding="utf-8-sig"))
            return {r["route_id"]: r["route_short_name"] for r in rows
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
        identifier = vehicle.vehicle.id or entity.id
        label = "Bus " + routes[route] if routes[route] else "Bus " + identifier
        item = point("bus", identifier, label, vehicle.position.longitude, vehicle.position.latitude, vehicle.timestamp)
        if item and 0 <= time.time() - vehicle.timestamp <= 120 and item["at"] > vehicles.get(identifier, {}).get("at", 0):
            vehicles[identifier] = item
    return list(vehicles.values())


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
                vehicles[identifier] = item
    return list(vehicles.values())


def publish(mode, vehicles):
    snapshots[mode] = (time.monotonic(), json.dumps({"vehicles": vehicles}, ensure_ascii=False).encode())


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
    routes = {}
    next_schedule = 0
    while True:
        try:
            if time.monotonic() >= next_schedule:
                try:
                    routes = bus_routes()
                    next_schedule = time.monotonic() + 6 * 3600
                except Exception:
                    next_schedule = time.monotonic() + 300
                    if not routes:
                        raise
            publish("bus", buses(routes))
        except Exception as error:
            print(f"bus: {type(error).__name__}", flush=True)
        time.sleep(30)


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
        if mode not in ("bus", "train"):
            code, body = 404, b"{}"
        elif not snapshot or time.monotonic() - snapshot[0] > 60:
            code, body = 503, b"{}"
        else:
            code, body = 200, snapshot[1]
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", ORIGIN)
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    threading.Thread(target=refresh_buses, daemon=True).start()
    threading.Thread(target=refresh_trains, daemon=True).start()
    host = os.getenv("OVD_TRANSIT_HOST", "127.0.0.1")
    port = int(os.getenv("OVD_TRANSIT_PORT", os.getenv("PORT", "8787")))
    ThreadingHTTPServer((host, port), Handler).serve_forever()
