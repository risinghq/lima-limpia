"""Builds lima-districts.geojson: the 43 districts of Lima province, clipped to land.

Usage: build-lima-districts.py ADMIN_LEVEL_8.geojson COASTLINE.geojson OUTPUT.geojson
Inputs are ogr2ogr extracts of the Geofabrik Peru file (see docs/sample-data.md).
Data: OpenStreetMap contributors, ODbL 1.0.
"""

import itertools
import json
import sys

from shapely import coverage_simplify
from shapely.geometry import Point, box, mapping, shape
from shapely.ops import polygonize, unary_union


BBOX = box(-77.30, -12.50, -76.40, -11.60)
INLAND = Point(-77.03, -12.046)
SIMPLIFY_DEGREES = 0.00002
OVERLAP_DEGREES2 = 1e-9


def read(path):
    with open(path) as source:
        return json.load(source)["features"]


def land_of(coastline_path):
    lines = [shape(f["geometry"]).intersection(BBOX) for f in read(coastline_path)]
    pieces = list(polygonize(unary_union([*lines, BBOX.boundary])))
    land = [p for p in pieces if p.contains(INLAND)]
    if len(land) != 1:
        raise SystemExit(f"expected one land polygon, found {len(land)}")
    return land[0]


def ubigeo_of(feature):
    tags = feature["properties"]["other_tags"] or ""
    marker = '"pe:ubigeo"=>"'
    return tags.split(marker)[1].split('"')[0] if marker in tags else None


def main(admin_path, coast_path, out_path):
    land = land_of(coast_path)
    shapes = {}
    for feature in read(admin_path):
        ubigeo = ubigeo_of(feature)
        if ubigeo and ubigeo.startswith("1501"):
            shapes[ubigeo] = shape(feature["geometry"]).buffer(0).intersection(land)
    expected = {f"1501{n:02d}" for n in range(1, 44)}
    if set(shapes) != expected:
        raise SystemExit(
            f"missing {sorted(expected - set(shapes))}, extra {sorted(set(shapes) - expected)}"
        )
    for a, b in itertools.combinations(sorted(shapes), 2):
        overlap = shapes[a].intersection(shapes[b])
        if overlap.area > OVERLAP_DEGREES2:
            bigger = a if shapes[a].area >= shapes[b].area else b
            smaller = b if bigger == a else a
            sys.stderr.write(
                f"overlap {a}/{b}: {overlap.area * 1.2e4:.3f} km2 taken from {bigger}\n"
            )
            shapes[bigger] = shapes[bigger].difference(shapes[smaller])
    ubigeos = sorted(shapes)
    simplified = coverage_simplify([shapes[u] for u in ubigeos], SIMPLIFY_DEGREES)
    features = [
        {"type": "Feature", "properties": {"IDDIST": u}, "geometry": mapping(g)}
        for u, g in zip(ubigeos, simplified, strict=True)
    ]
    text = json.dumps(
        {"type": "FeatureCollection", "features": features}, separators=(",", ":")
    )
    with open(out_path, "w") as out:
        out.write(text)
    sys.stderr.write(f"{len(features)} districts, {len(text) // 1024} KB\n")


main(*sys.argv[1:4])
