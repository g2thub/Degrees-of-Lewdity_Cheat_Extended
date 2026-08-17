#!/usr/bin/env python3
"""Compare two extractor outputs at the passage-content boundary."""

import argparse
import json
import sys
from pathlib import Path


def load(path: Path):
    with path.open(encoding="utf-8") as handle:
        value = json.load(handle)
    if value.get("schema_version") != 1:
        raise ValueError(f"{path}: unsupported schema_version")
    return value


def passage_map(value):
    return {item["pid"]: item for item in value.get("passages", [])}


def compare(left, right):
    differences = []
    if left.get("host", {}).get("version") != right.get("host", {}).get("version"):
        differences.append("host.version")
    left_passages = passage_map(left)
    right_passages = passage_map(right)
    if set(left_passages) != set(right_passages):
        differences.append("passage pid set")
    for pid in sorted(set(left_passages) & set(right_passages), key=lambda item: int(item)):
        fields = ("title", "tags", "content_length", "content_sha256")
        if any(left_passages[pid].get(field) != right_passages[pid].get(field) for field in fields):
            differences.append(f"passage {pid}")
    return differences


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("left", type=Path)
    parser.add_argument("right", type=Path)
    args = parser.parse_args()
    try:
        differences = compare(load(args.left), load(args.right))
    except (OSError, ValueError, json.JSONDecodeError) as error:
        print(f"comparison failed: {error}", file=sys.stderr)
        return 2
    if differences:
        print(f"different: {len(differences)} ({', '.join(differences[:5])})")
        return 1
    print("equivalent passage content: version, pid set, title, tags, length, and SHA-256")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
