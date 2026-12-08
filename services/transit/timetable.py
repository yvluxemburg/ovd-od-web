"""Read train numbers and scheduled endpoints from the public NS IFF archive."""
import io
import zipfile
from collections import defaultdict
from datetime import datetime
from zoneinfo import ZoneInfo

AMSTERDAM = ZoneInfo("Europe/Amsterdam")
TIMETABLE_URL = "https://data.ndovloket.nl/ns/ns-latest.zip"


def load_train_routes(request):
    with request(TIMETABLE_URL) as response:
        raw = response.read(25_000_001)
    if len(raw) > 25_000_000:
        raise ValueError("IFF archive exceeds size limit")
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        def lines(name):
            if archive.getinfo(name).file_size > 100_000_000:
                raise ValueError("IFF table exceeds size limit")
            return io.TextIOWrapper(archive.open(name), encoding="cp1252", errors="replace")

        with lines("stations.dat") as table:
            stations = {row[1].strip(): row[9].strip() for line in table if not line.startswith("@")
                        if len(row := line.rstrip("\r\n").split(",")) >= 10}
        with lines("footnote.dat") as table:
            start = datetime.strptime(next(table).split(",")[1], "%d%m%Y").date()
            calendars = {}
            for line in table:
                if line.startswith("#"):
                    calendars[line[1:].strip()] = next(table, "").strip()
        routes = defaultdict(list)

        def add_service(records):
            stops = []
            sections = []
            validity = []
            for record in records:
                kind, fields = record[0], record[1:].strip().split(",")
                if kind in ">.+<":
                    stops.append(fields[0].strip())
                elif kind == "%" and len(fields) >= 5 and all(fields[i].strip().isdigit() for i in (1, 3, 4)):
                    sections.append((str(int(fields[1])), int(fields[3]), int(fields[4])))
                elif kind == "-" and len(fields) >= 3 and fields[1].strip().isdigit() and fields[2].strip().isdigit():
                    validity.append((fields[0].strip(), int(fields[1]), int(fields[2])))
            for number, first, last in sections:
                if first < 1 or last > len(stops) or last <= first:
                    continue
                origin, destination = stations.get(stops[first-1]), stations.get(stops[last-1])
                if origin and destination:
                    masks = [calendars.get(key, "") for key, begin, end in validity if begin <= first and end >= last]
                    routes[number].extend((mask, origin, destination) for mask in masks if mask)

        with lines("timetbls.dat") as table:
            block = []
            for line in table:
                if line.startswith("#"):
                    add_service(block)
                    block = []
                elif line.strip():
                    block.append(line)
            add_service(block)
    return start, routes


def train_route(timetable, number, timestamp):
    if timetable is None or not number or not number.isdigit():
        return None
    start, routes = timetable
    index = (datetime.fromtimestamp(timestamp, AMSTERDAM).date() - start).days
    matches = {(origin, destination) for mask, origin, destination in routes.get(str(int(number)), ())
               if 0 <= index < len(mask) and mask[index] == "1"}
    if len(matches) == 1:
        origin, destination = matches.pop()
        return {"origin": origin, "destination": destination}
    return None
