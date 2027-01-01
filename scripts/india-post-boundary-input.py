"""Emit CSV for PostGIS from the attributed India Post PIN boundary GeoJSON Lines."""
import csv
import json
import re
import sys
from collections import Counter

circle_states = {
    "northeastern": {"arunachalpradesh", "manipur", "meghalaya", "mizoram", "nagaland", "tripura"},
    "jammukashmir": {"jammuandkashmir", "ladakh"},
    "kerala": {"kerala", "lakshadweep"},
    "chattisgarh": {"chhattisgarh"},
}
def normalize(value):
    return re.sub(r"[^a-z]", "", value.lower())

with open(sys.argv[1], newline="") as file:
    missing = {row["postal_code"]: normalize(row["state"]) for row in csv.DictReader(file)
               if not (row["lat"] or row["lon"] or row["postal_code"].startswith("9"))}

candidates = []
for line in sys.stdin:
    feature = json.loads(line)
    props = feature["properties"]
    pin = props.get("Pincode")
    circle = normalize(props.get("Circle") or "")
    geom = feature.get("geometry")
    if (pin in missing and circle and (not missing[pin] or missing[pin] in circle_states.get(circle, {circle}))
            and geom and geom.get("type") in ("Polygon", "MultiPolygon")):
        candidates.append((pin, json.dumps(geom, separators=(",", ":"))))

counts = Counter(pin for pin, _ in candidates)
output = csv.writer(sys.stdout, lineterminator="\n")
output.writerows((pin, geometry) for pin, geometry in candidates if counts[pin] == 1)
