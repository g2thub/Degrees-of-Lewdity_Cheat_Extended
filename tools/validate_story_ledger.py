#!/usr/bin/env python3
"""Validate the story review ledger against its Draft 2020-12 schema."""

import argparse
import json
from pathlib import Path

from jsonschema import Draft202012Validator


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("ledger", type=Path)
    parser.add_argument("schema", type=Path)
    args = parser.parse_args()
    with args.schema.open(encoding="utf-8") as handle:
        schema = json.load(handle)
    with args.ledger.open(encoding="utf-8") as handle:
        ledger = json.load(handle)
    Draft202012Validator.check_schema(schema)
    errors = sorted(Draft202012Validator(schema).iter_errors(ledger), key=lambda error: list(error.path))
    if errors:
        for error in errors:
            location = ".".join(str(part) for part in error.path) or "<root>"
            print(f"{location}: {error.message}")
        return 1
    print(f"valid: {args.ledger} against {args.schema}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
