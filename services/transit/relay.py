"""Serve a narrow JSON API for the OVd-OD transit layers."""
import csv
import io
import json
import math
import os
import shutil
import tempfile
import threading
import time
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen

from google.transit import gtfs_realtime_pb2

OVAPI = "https://gtfs.ovapi.nl/nl/"
NS = "https://gateway.apiportal.ns.nl/virtual-train-api/vehicle?features=trein"
ORIGIN = os.getenv("OVD_TRANSIT_ORIGIN", "https://yvluxemburg.github.io")
USER_AGENT = os.getenv("OVD_TRANSIT_USER_AGENT", "OvD-OD (+https://github.com/yvluxemburg/ovd-od-web)")
NS_KEY = os.getenv("OVD_NS_KEY")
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


def trains():
    if not NS_KEY:
        raise ValueError("NS subscription key required")
    with request(NS, {"Ocp-Apim-Subscription-Key": NS_KEY, "Accept": "application/json"}) as response:
        payload = json.loads(response.read(2_000_001))["payload"]["treinen"]
    received = time.time()
    vehicles = {}
    for train in payload:
        identifier = train.get("treinNummer") or train.get("ritId")
        # NS does not expose a fix time in this response. Preserve the retrieval time.
        item = point("train", identifier, "Trein " + str(identifier), train.get("lng"), train.get("lat"), received)
        if item:
            vehicles[identifier] = item
    return list(vehicles.values())


def refresh(mode, interval):
    routes = {}
    next_schedule = 0
    while True:
        try:
            if mode == "bus" and time.monotonic() >= next_schedule:
                try:
                    routes = bus_routes()
                    next_schedule = time.monotonic() + 6 * 3600
                except Exception:
                    next_schedule = time.monotonic() + 300
                    if not routes:
                        raise
            vehicles = buses(routes) if mode == "bus" else trains()
            snapshots[mode] = (time.monotonic(), json.dumps({"vehicles": vehicles}, ensure_ascii=False).encode())
        except Exception as error:
            print(f"{mode}: {type(error).__name__}", flush=True)
        time.sleep(interval)


class Handler(BaseHTTPRequestHandler):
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
    threading.Thread(target=refresh, args=("bus", 30), daemon=True).start()
    if NS_KEY:
        threading.Thread(target=refresh, args=("train", 15), daemon=True).start()
    ThreadingHTTPServer(("127.0.0.1", int(os.getenv("OVD_TRANSIT_PORT", "8787"))), Handler).serve_forever()
