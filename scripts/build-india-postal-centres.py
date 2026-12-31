"""Convert an India Post GODL CSV into a compact application snapshot."""
import csv
import math
import re
import statistics
import sys
from collections import defaultdict


def snapshot(source):
    rows = defaultdict(list)
    for office in csv.DictReader(source):
        pin = office["Pincode"].strip()
        if not re.fullmatch(r"[1-9][0-9]{5}", pin):
            continue
        district = office["District"].strip().title()
        state = office["StateName"].strip().title()
        try:
            lat, lon = float(office["Latitude"]), float(office["Longitude"])
            point = (lat, lon) if 6 <= lat <= 38 and 67 <= lon <= 99 else None
        except ValueError:
            point = None
        rows[pin].append((state, district, point))

    for pin, offices in sorted(rows.items()):
        states = {state for state, _, _ in offices if state}
        districts = {district for _, district, _ in offices if district}
        state = next(iter(states)) if len(states) == 1 else ""
        district = next(iter(districts)) if len(districts) == 1 else ""
        locations = {point for _, _, point in offices if point}
        centre = ()
        if state and locations and pin[0] != "9":
            lat, lon = (statistics.median(axis) for axis in zip(*locations))
            # Drop isolated far-away coordinates. A geographically split PIN remains unlocated.
            nearby = [(y, x) for y, x in locations if math.hypot(y-lat, (x-lon)*math.cos(math.radians(lat))) <= .25]
            if len(nearby) > len(locations) / 2:
                centre = tuple(round(statistics.median(axis), 5) for axis in zip(*nearby))
        yield (pin, state, district, *(centre or ("", "")))


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8-sig", newline="") as file:
        writer = csv.writer(sys.stdout, lineterminator="\n")
        writer.writerow(("postal_code", "state", "district", "lat", "lon"))
        writer.writerows(snapshot(file))
