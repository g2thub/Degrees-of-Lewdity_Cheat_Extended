#!/usr/bin/env python3
"""Unit tests for tools/prepare_dol_0_5_13_8_host.py."""

from __future__ import annotations

import base64
import io
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

from unittest import mock

from extract_host_mod_inventory import extract_inventory  # noqa: E402
from prepare_dol_0_5_13_8_host import (  # noqa: E402
    MAX_DONOR_HTML_BYTES,
    MAX_DONOR_ZIP_TOTAL_BYTES,
    MAX_EMBEDDED_BOOT_BYTES,
    MAX_MOD_ZIP_TOTAL_BYTES,
    _read_embedded_mod_name,
    inject_modloader_into_dol_html,
    main,
    read_donor_html_from_zip,
)


def _make_mod_zip_b64(name: str, version: str = "1.0.0") -> str:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("boot.json", json.dumps({"name": name, "version": version}))
    return base64.b64encode(buf.getvalue()).decode("ascii")


def _synthetic_vanilla_html(version: str = "0.5.13.8") -> str:
    return f"""<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-eval' 'unsafe-inline'">
<title>Degrees of Lewdity</title>
</head>
<body>
<tw-storydata name="Degrees of Lewdity">
<tw-passagedata pid="1" name="StoryInit">StartConfig.version = "{version}";</tw-passagedata>
</tw-storydata>
<script type="text/javascript">window.StartConfig = {{ version: "{version}" }};</script>
<script id="script-sugarcube" type="text/javascript">window.SugarCube={{}},jQuery((()=>{{console.log("sc2");}}))}})(window,window.document,jQuery);</script>
</body>
</html>
"""


def _synthetic_donor_html(mod_names: list[str], with_i10n: bool = True) -> str:
    encoded = [_make_mod_zip_b64(name) for name in mod_names]
    i10n = (
        '<script id="i10n-sc2patch" type="text/javascript">window.initI10n = () => "ok";</script>'
        if with_i10n
        else ""
    )
    return f"""<!DOCTYPE html>
<html>
<head><title>Degrees of Lewdity</title></head>
<body>
<script type="text/javascript">window.modDataValueZipList = {json.dumps(encoded)};</script>
<script type="text/javascript">window.modSC2DataManager = {{ startInit: () => Promise.resolve() }};</script>
{i10n}
<script id="script-sugarcube" type="text/javascript">window.SugarCube={{}},window.mainStart=((()=>{{}}))}})(window,window.document,jQuery);</script>
</body>
</html>
"""


class PrepareDol05138HostTest(unittest.TestCase):
    def test_injects_modloader_and_validates_host_inventory(self) -> None:
        vanilla = _synthetic_vanilla_html("0.5.13.8")
        donor = _synthetic_donor_html(["TweeReplacer", "ReplacePatcher", "SweetAlert2Mod", "CheckGameVersion"])
        patched = inject_modloader_into_dol_html(vanilla, donor)

        self.assertIn("content=\"default-src 'self' 'unsafe-eval' 'unsafe-inline' *\"", patched)
        self.assertIn("window.mainStart=((()=>{", patched)
        self.assertIn("window.modSC2DataManager.startInit()", patched)
        self.assertIn('<script id="i10n-sc2patch"', patched)

        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "host.html"
            out.write_text(patched, encoding="utf-8")
            inventory = extract_inventory(out)

        self.assertEqual(inventory["host"]["gameVersion"], "0.5.13.8")
        self.assertEqual(
            [m["name"] for m in inventory["mods"]],
            ["TweeReplacer", "ReplacePatcher", "SweetAlert2Mod", "CheckGameVersion"],
        )

    def test_cli_donor_zip_and_exclude_embedded_mods(self) -> None:
        vanilla = _synthetic_vanilla_html("0.5.13.8")
        donor = _synthetic_donor_html(["TweeReplacer", "CheckGameVersion"], with_i10n=False)
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            vanilla_path = tmp_path / "vanilla.html"
            donor_zip = tmp_path / "donor.zip"
            out_path = tmp_path / "patched.html"

            vanilla_path.write_text(vanilla, encoding="utf-8")
            with zipfile.ZipFile(donor_zip, "w") as archive:
                archive.writestr("Degrees of Lewdity.html.mod-polyfill.html", "ignore")
                archive.writestr("Degrees of Lewdity.html.mod.html", donor)

            rc = main([
                "--vanilla-html", str(vanilla_path),
                "--donor-zip", str(donor_zip),
                "--exclude-embedded-mods", "CheckGameVersion",
                "--output", str(out_path),
            ])
            self.assertEqual(rc, 0)
            inventory = extract_inventory(out_path)
            self.assertEqual([m["name"] for m in inventory["mods"]], ["TweeReplacer"])
            self.assertIn("window.initI10n = window.initI10n || function(){};", out_path.read_text(encoding="utf-8"))

    def test_rejects_already_patched_or_missing_markers(self) -> None:
        donor = _synthetic_donor_html(["TweeReplacer"])
        with self.assertRaises(ValueError):
            inject_modloader_into_dol_html("<html><body>no sugarcube</body></html>", donor)
        with self.assertRaises(ValueError):
            inject_modloader_into_dol_html(donor, donor)

    def test_rejects_donor_zip_bomb_single_file_and_total_before_reading(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)

            # 1. Single-file uncompressed limit exceeded
            single_bomb = tmp_path / "single-bomb.zip"
            with zipfile.ZipFile(single_bomb, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=1) as archive:
                archive.writestr(
                    "Degrees of Lewdity.html.mod.html",
                    b"0" * (MAX_DONOR_HTML_BYTES + 1024),
                )
            with mock.patch.object(zipfile.ZipFile, "open", side_effect=AssertionError("must check sizes before opening")) as _:
                with mock.patch.object(zipfile.ZipFile, "read", side_effect=AssertionError("must check sizes before reading")) as _:
                    with self.assertRaisesRegex(ValueError, "exceeds"):
                        read_donor_html_from_zip(single_bomb)

            # 2. Total uncompressed archive limit exceeded across entries even when chosen entry is small
            total_bomb = tmp_path / "total-bomb.zip"
            chunk = b"0" * (180 * 1024 * 1024)
            with zipfile.ZipFile(total_bomb, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=1) as archive:
                archive.writestr("Degrees of Lewdity.html.mod.html", "<html>small</html>")
                for idx in range(3):
                    archive.writestr(f"Degrees of Lewdity.html.mod-polyfill-{idx}.html", chunk)
            self.assertGreater(3 * len(chunk), MAX_DONOR_ZIP_TOTAL_BYTES)
            with mock.patch.object(zipfile.ZipFile, "open", side_effect=AssertionError("must check total size before opening")) as _:
                with mock.patch.object(zipfile.ZipFile, "read", side_effect=AssertionError("must check total size before reading")) as _:
                    with self.assertRaisesRegex(ValueError, "exceeds"):
                        read_donor_html_from_zip(total_bomb)

            # 3. Spoofed stream exceeding custom member limit stops at bounded read
            spoof_zip = tmp_path / "small-stream.zip"
            with zipfile.ZipFile(spoof_zip, "w", compression=zipfile.ZIP_DEFLATED) as archive:
                archive.writestr("Degrees of Lewdity.html.mod.html", "x" * 10)
            with zipfile.ZipFile(spoof_zip, "r") as archive:
                with mock.patch.object(archive, "open", return_value=io.BytesIO(b"x" * 2048)):
                    with self.assertRaisesRegex(ValueError, "exceeds"):
                        from extract_host_mod_inventory import safe_read_zip_member
                        safe_read_zip_member(archive, "Degrees of Lewdity.html.mod.html", max_member_bytes=512, max_total_bytes=1024)

    def test_rejects_embedded_mod_zip_bomb_before_reading_boot_json(self) -> None:
        # 1. Oversized boot.json
        boot_buf = io.BytesIO()
        with zipfile.ZipFile(boot_buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=1) as archive:
            archive.writestr("boot.json", b" " * (MAX_EMBEDDED_BOOT_BYTES + 1024))
        with mock.patch.object(zipfile.ZipFile, "open", side_effect=AssertionError("must check boot.json size before opening")):
            with self.assertRaisesRegex(ValueError, "exceeds"):
                _read_embedded_mod_name(boot_buf.getvalue())

        # 2. Small boot.json but oversized total uncompressed mod zip
        total_buf = io.BytesIO()
        with zipfile.ZipFile(total_buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=1) as archive:
            archive.writestr("boot.json", json.dumps({"name": "BombMod", "version": "1.0.0"}))
            archive.writestr("payload.bin", b"0" * (MAX_MOD_ZIP_TOTAL_BYTES + 1024))
        with mock.patch.object(zipfile.ZipFile, "open", side_effect=AssertionError("must check total mod zip size before opening")):
            with self.assertRaisesRegex(ValueError, "exceeds"):
                _read_embedded_mod_name(total_buf.getvalue())


if __name__ == "__main__":
    unittest.main()
