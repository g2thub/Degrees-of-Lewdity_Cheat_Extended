#!/usr/bin/env python3
"""Build and verify a reproducible Cheat Extended release archive."""

from __future__ import annotations

import argparse
import io
import json
import sys
import zipfile
from pathlib import Path
from typing import Iterable

from runtime_baseline_harness import build_ce_zip, sha256_bytes


DEFAULT_ARCHIVE_NAME = "cheat-extended.mod.zip"


def verify_release_archive(
    payload: bytes, ce_root: Path, expected_resources: list[str], expected_boot: dict
) -> None:
    """Verify the emitted bytes against the source manifest and resources."""
    try:
        with zipfile.ZipFile(io.BytesIO(payload)) as archive:
            names = archive.namelist()
            if names != expected_resources:
                raise ValueError("release archive file list does not match manifest resources")
            if len(names) != len(set(names)):
                raise ValueError("release archive contains duplicate paths")
            if json.loads(archive.read("boot.json")) != expected_boot:
                raise ValueError("release archive boot.json differs from source manifest")
            for resource in expected_resources:
                if archive.read(resource) != (ce_root / resource).read_bytes():
                    raise ValueError(f"release archive resource differs from source: {resource}")
            bad_entries = [info.filename for info in archive.infolist() if info.is_dir()]
            if bad_entries:
                raise ValueError(f"release archive contains directory entries: {bad_entries}")
    except (KeyError, OSError, zipfile.BadZipFile, json.JSONDecodeError) as exc:
        raise ValueError(f"cannot verify release archive: {exc}") from exc


def build_release(ce_root: Path, output_dir: Path) -> dict[str, object]:
    root = ce_root.resolve()
    destination = output_dir.resolve()
    payload, boot, resources = build_ce_zip(root)
    verify_release_archive(payload, root, resources, boot)

    destination.mkdir(parents=True, exist_ok=True)
    archive_path = destination / DEFAULT_ARCHIVE_NAME
    checksum_path = destination / f"{DEFAULT_ARCHIVE_NAME}.sha256"
    digest = sha256_bytes(payload)
    archive_path.write_bytes(payload)
    checksum_path.write_text(f"{digest}  {DEFAULT_ARCHIVE_NAME}\n", encoding="ascii")

    written = archive_path.read_bytes()
    if written != payload or sha256_bytes(written) != digest:
        raise ValueError("written release archive failed byte-for-byte verification")
    verify_release_archive(written, root, resources, boot)

    return {
        "archive": str(archive_path),
        "checksumFile": str(checksum_path),
        "name": boot.get("name"),
        "version": boot.get("version"),
        "resourceCount": len(resources),
        "sizeBytes": len(payload),
        "sha256": digest,
        "verified": True,
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Build a deterministic Cheat Extended Mod ZIP and SHA-256 checksum."
    )
    parser.add_argument("--ce-root", type=Path, default=Path.cwd())
    parser.add_argument(
        "--output-dir",
        type=Path,
        help="Destination directory (defaults to <ce-root>/dist).",
    )
    return parser


def main(argv: Iterable[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        output_dir = args.output_dir or args.ce_root / "dist"
        report = build_release(args.ce_root, output_dir)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    print(json.dumps(report, ensure_ascii=False, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
