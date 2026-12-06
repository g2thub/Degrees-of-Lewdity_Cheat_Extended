#!/usr/bin/env python3
import base64
import hashlib
import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

from extract_host_mod_inventory import MAX_MOD_BOOT_BYTES, MAX_MOD_ZIP_TOTAL_BYTES, extract_inventory


def make_zip(files: dict[str, bytes]) -> bytes:
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name, content in files.items():
            archive.writestr(name, content)
    return output.getvalue()


def make_mod(name: str, version: str) -> tuple[bytes, bytes]:
    boot_json = json.dumps(
        {"name": name, "version": version}, separators=(",", ":")
    ).encode("utf-8")
    return make_zip({"boot.json": boot_json}), boot_json


def write_host(path: Path, zip_values: list[str]) -> None:
    path.write_text(
        "<script>const StartConfig = { version: \"0.5.10.12\" };</script>\n"
        f"<script>window.modDataValueZipList = {json.dumps(zip_values)};</script>\n",
        encoding="utf-8",
    )


class HostModInventoryTest(unittest.TestCase):
    def test_extracts_order_identity_and_hashes(self) -> None:
        first_zip, first_boot = make_mod("First", "1.2.3")
        second_zip, second_boot = make_mod("Second", "4.5.6")
        encoded = [
            base64.b64encode(first_zip).decode("ascii"),
            base64.b64encode(second_zip).decode("ascii"),
        ]

        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "game.html"
            write_host(source, encoded)
            inventory = extract_inventory(source)

        self.assertEqual(inventory["host"]["gameVersion"], "0.5.10.12")
        self.assertEqual(inventory["source"]["embeddedCount"], 2)
        self.assertEqual(
            [(mod["embeddedOrder"], mod["name"], mod["version"]) for mod in inventory["mods"]],
            [(1, "First", "1.2.3"), (2, "Second", "4.5.6")],
        )
        self.assertEqual(inventory["mods"][0]["zipSha256"], hashlib.sha256(first_zip).hexdigest())
        self.assertEqual(inventory["mods"][1]["zipSha256"], hashlib.sha256(second_zip).hexdigest())
        self.assertEqual(
            inventory["mods"][0]["bootJsonSha256"], hashlib.sha256(first_boot).hexdigest()
        )
        self.assertEqual(
            inventory["mods"][1]["bootJsonSha256"], hashlib.sha256(second_boot).hexdigest()
        )

    def test_rejects_malformed_base64(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "game.html"
            write_host(source, ["not-valid-base64!"])
            with self.assertRaisesRegex(ValueError, r"embedded Mod #1"):
                extract_inventory(source)

    def test_rejects_zip_without_boot_json(self) -> None:
        zip_bytes = make_zip({"README.md": b"missing manifest"})
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "game.html"
            write_host(source, [base64.b64encode(zip_bytes).decode("ascii")])
            with self.assertRaisesRegex(ValueError, r"expected one boot.json, found 0"):
                extract_inventory(source)

    def test_rejects_embedded_mod_zip_bomb(self) -> None:
        bomb_boot = make_zip({"boot.json": b" " * (MAX_MOD_BOOT_BYTES + 1024)})
        bomb_total = make_zip({
            "boot.json": b'{"name":"Bomb","version":"1.0.0"}',
            "asset.bin": b"0" * (MAX_MOD_ZIP_TOTAL_BYTES + 1024),
        })
        for payload in (bomb_boot, bomb_total):
            with tempfile.TemporaryDirectory() as directory:
                source = Path(directory) / "game.html"
                write_host(source, [base64.b64encode(payload).decode("ascii")])
                with self.assertRaisesRegex(ValueError, r"embedded Mod #1.*exceeds"):
                    extract_inventory(source)


if __name__ == "__main__":
    unittest.main()
