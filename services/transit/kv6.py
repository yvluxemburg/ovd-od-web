"""Read vehicle fixes from the public NDOV KV6 stream."""
import gzip
import io
from datetime import datetime
from xml.etree import ElementTree

from pyproj import Transformer

FEED = "tcp://pubsub.besteffort.ndovloket.nl:7658"
TOPIC = b"/KV6posinfo"
MAX_AGE = 120
MAX_MESSAGE = 2_000_000
RD_TO_WGS84 = Transformer.from_crs(28992, 4326, always_xy=True)


def trip_key(day, owner, line, journey):
    if not all((day, owner, line, journey)) or not journey.isdecimal():
        return None
    return day, owner.upper(), line.upper(), str(int(journey))


def ovapi_trip_key(entity_id):
    parts = entity_id.split(":")
    return trip_key(*parts) if len(parts) == 4 else None


def positions(compressed, now):
    with gzip.GzipFile(fileobj=io.BytesIO(compressed)) as stream:
        raw = stream.read(MAX_MESSAGE + 1)
    if len(raw) > MAX_MESSAGE:
        raise ValueError("KV6 message exceeds size limit")
    root = ElementTree.fromstring(raw)
    for group in root.findall(".//{*}KV6posinfo"):
        for event in group:
            fields = {child.tag.rsplit("}", 1)[-1].lower(): (child.text or "").strip() for child in event}
            if fields.get("source", "").upper() != "VEHICLE" or fields.get("reinforcementnumber", "0") != "0":
                continue
            key = trip_key(fields.get("operatingday"), fields.get("dataownercode"),
                           fields.get("lineplanningnumber"), fields.get("journeynumber"))
            if not key:
                continue
            try:
                timestamp = datetime.fromisoformat(fields["timestamp"].replace("Z", "+00:00"))
                if timestamp.utcoffset() is None or not -10 <= now - timestamp.timestamp() < MAX_AGE:
                    continue
                x, y = int(fields["rd-x"]), int(fields["rd-y"])
            except (KeyError, ValueError):
                continue
            if not (-50_000 <= x <= 320_000 and 280_000 <= y <= 650_000):
                continue
            lon, lat = RD_TO_WGS84.transform(x, y)
            yield key, {"position": [round(lon, 6), round(lat, 6)], "at": int(timestamp.timestamp() * 1000),
                        "positionSource": "NDOV KV6"}
