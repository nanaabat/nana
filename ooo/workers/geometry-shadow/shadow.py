"""Rebuild a shape off to the side of Doud.

Reads a JSON job on stdin:
  {"points": [[x, y, z], ...]}

Writes normalized points and top, front, and side views as JSON on stdout.
The vault is never written. Mesh bytes stay in the geometry-training bucket.
"""

import json
import sys


def normalize(points):
    if not points:
        return []
    count = len(points)
    center = [sum(point[axis] for point in points) / count for axis in range(3)]
    shifted = [[point[axis] - center[axis] for axis in range(3)] for point in points]
    scale = max(abs(value) for point in shifted for value in point) or 1
    return [[value / scale for value in point] for point in shifted]


def views(points):
    clean = normalize(points)
    return {
        "normalized": clean,
        "top": [[point[0], point[1]] for point in clean],
        "front": [[point[0], point[2]] for point in clean],
        "side": [[point[1], point[2]] for point in clean],
    }


def main():
    job = json.load(sys.stdin)
    json.dump(views(job.get("points") or []), sys.stdout)


if __name__ == "__main__":
    main()
