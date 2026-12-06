#!/usr/bin/env python3
"""Inject the ModLoader runtime and base mod bundle from a donor DoL HTML/ZIP into a vanilla DoL 0.5.13.8 HTML."""

from __future__ import annotations

import argparse
import base64
import io
import json
import re
import sys
import zipfile
from pathlib import Path
from typing import Iterable

from extract_host_mod_inventory import (
    ARRAY_PREFIX,
    MAX_MOD_BOOT_BYTES,
    MAX_MOD_ZIP_TOTAL_BYTES,
    extract_inventory,
    safe_read_zip_member,
)

MAX_EMBEDDED_BOOT_BYTES = MAX_MOD_BOOT_BYTES
MAX_DONOR_HTML_BYTES = 256 * 1024 * 1024
MAX_DONOR_ZIP_TOTAL_BYTES = 512 * 1024 * 1024


CSP_FIND = """content="default-src 'self' 'unsafe-eval' 'unsafe-inline'"""
CSP_REPLACE = """content="default-src 'self' 'unsafe-eval' 'unsafe-inline' *"""

SC2_START_OLD = "window.SugarCube={},jQuery((()=>{"
SC2_START_NEW = "window.SugarCube={},window.mainStart=((()=>{"
SC2_TAIL_OLD = "}))})(window,window.document,jQuery);"
SC2_TAIL_NEW = (
    "}))\n"
    "// inject ModLoader on there\n"
    "if (typeof window.modSC2DataManager !== 'undefined') {\n"
    "window.modSC2DataManager.startInit().then(() => window.jsPreloader.startLoad()).then(() => "
    "{window.mainStart();window.initI10n(l10nStrings);}).catch(err => {console.error(err);});}"
    "else {window.mainStart();window.initI10n(l10nStrings);\n"
    "}\n"
    "    })(window,window.document,jQuery);"
)
DEFAULT_I10N_SCRIPT = (
    '<script id="i10n-sc2patch" type="text/javascript">\n'
    "    window.initI10n = window.initI10n || function(){};\n"
    "</script>"
)

ZIP_LIST_SCRIPT_RE = re.compile(
    r"<script[^>]*>\s*window\.modDataValueZipList\s*=\s*(\[.*?\]);\s*</script>",
    re.DOTALL,
)
SCRIPT_TAG_RE = re.compile(r"<script\b[^>]*>.*?</script>", re.DOTALL)
I10N_SCRIPT_RE = re.compile(
    r'<script\b[^>]*\bid=["\']i10n-sc2patch["\'][^>]*>.*?</script>',
    re.DOTALL,
)
SC2_SCRIPT_OPEN_RE = re.compile(
    r'<script\b[^>]*\bid=["\']script-sugarcube["\'][^>]*>',
    re.IGNORECASE,
)
SC2_SCRIPT_FULL_RE = re.compile(
    r'(<script\b[^>]*\bid=["\']script-sugarcube["\'][^>]*>)(.*?)(</script>)',
    re.DOTALL | re.IGNORECASE,
)


def _extract_donor_payload(
    donor_html: str,
    exclude_mod_names: set[str] | None = None,
) -> tuple[str, str, str]:
    zip_match = ZIP_LIST_SCRIPT_RE.search(donor_html)
    if not zip_match:
        raise ValueError("donor HTML is missing window.modDataValueZipList script")
    raw_zips = json.loads(zip_match.group(1))
    if not isinstance(raw_zips, list) or not all(isinstance(item, str) for item in raw_zips):
        raise ValueError("donor window.modDataValueZipList must be a string array")

    if exclude_mod_names:
        filtered: list[str] = []
        for encoded in raw_zips:
            mod_name = _read_embedded_mod_name(base64.b64decode(encoded))
            if mod_name not in exclude_mod_names:
                filtered.append(encoded)
        zip_list_script = (
            f'<script type="text/javascript">window.modDataValueZipList = '
            f'{json.dumps(filtered, separators=(",", ":"))};</script>'
        )
    else:
        zip_list_script = zip_match.group(0)

    next_script_match = SCRIPT_TAG_RE.search(donor_html, zip_match.end())
    if not next_script_match:
        raise ValueError("donor HTML is missing BeforeSC2 script after window.modDataValueZipList")
    before_sc2_script = next_script_match.group(0)
    if "modSC2DataManager" not in before_sc2_script and "BeforeSC2" not in before_sc2_script:
        raise ValueError("script following window.modDataValueZipList does not look like ModLoader BeforeSC2")

    i10n_match = I10N_SCRIPT_RE.search(donor_html)
    i10n_script = i10n_match.group(0) if i10n_match else DEFAULT_I10N_SCRIPT
    return zip_list_script, before_sc2_script, i10n_script


def _read_embedded_mod_name(zip_bytes: bytes) -> str:
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as archive:
        boot_paths = [
            name for name in archive.namelist()
            if name == "boot.json" or name.endswith("/boot.json")
        ]
        if len(boot_paths) != 1:
            raise ValueError(f"expected single boot.json inside embedded mod zip, found {len(boot_paths)}")
        raw = safe_read_zip_member(
            archive,
            boot_paths[0],
            max_member_bytes=MAX_EMBEDDED_BOOT_BYTES,
            max_total_bytes=MAX_MOD_ZIP_TOTAL_BYTES,
        )
        boot = json.loads(raw)
        return str(boot.get("name") or "")


def inject_modloader_into_dol_html(
    vanilla_html: str,
    donor_modloader_html: str,
    *,
    exclude_embedded_mods: set[str] | None = None,
) -> str:
    """Splice ModLoader runtime and base mod bundle into a compiled vanilla DoL HTML string."""
    if ARRAY_PREFIX.decode("utf-8") in vanilla_html:
        raise ValueError("vanilla HTML already contains window.modDataValueZipList")

    zip_list_script, before_sc2_script, i10n_script = _extract_donor_payload(
        donor_modloader_html,
        exclude_mod_names=exclude_embedded_mods,
    )

    sc2_match = SC2_SCRIPT_FULL_RE.search(vanilla_html)
    if not sc2_match:
        raise ValueError('vanilla HTML is missing <script id="script-sugarcube">')
    sc2_body = sc2_match.group(2)
    if SC2_START_OLD not in sc2_body:
        raise ValueError("SugarCube start marker not found in script#script-sugarcube")
    if SC2_TAIL_OLD not in sc2_body:
        raise ValueError("SugarCube tail marker not found in script#script-sugarcube")

    patched_sc2_body = (
        sc2_body
        .replace(SC2_START_OLD, SC2_START_NEW)
        .replace(SC2_TAIL_OLD, SC2_TAIL_NEW)
    )
    if SC2_START_OLD in patched_sc2_body or SC2_TAIL_OLD in patched_sc2_body:
        raise ValueError("SugarCube start/tail replacement left unpatched marker")

    html = vanilla_html[:sc2_match.start()] + i10n_script + "\n" + sc2_match.group(1) + patched_sc2_body + sc2_match.group(3) + vanilla_html[sc2_match.end():]
    if CSP_FIND in html:
        html = html.replace(CSP_FIND, CSP_REPLACE, 1)

    first_script_idx = html.find("<script")
    if first_script_idx < 0:
        raise ValueError("cannot locate first <script tag in vanilla HTML")

    return (
        html[:first_script_idx]
        + zip_list_script
        + "\n"
        + before_sc2_script
        + "\n"
        + html[first_script_idx:]
    )


def read_donor_html_from_zip(zip_path: Path) -> str:
    """Extract the standard (non-polyfill) .mod.html host file from a DoL-ModLoader release ZIP."""
    with zipfile.ZipFile(zip_path) as archive:
        html_candidates = [
            name for name in archive.namelist()
            if name.endswith(".mod.html") and "polyfill" not in name.lower()
        ]
        if not html_candidates:
            html_candidates = [name for name in archive.namelist() if name.endswith(".html")]
        if not html_candidates:
            raise ValueError(f"no .html file found inside donor zip: {zip_path}")
        chosen = sorted(html_candidates, key=len)[0]
        raw = safe_read_zip_member(
            archive,
            chosen,
            max_member_bytes=MAX_DONOR_HTML_BYTES,
            max_total_bytes=MAX_DONOR_ZIP_TOTAL_BYTES,
        )
        return raw.decode("utf-8")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vanilla-html", required=True, type=Path, help="Vanilla compiled DoL 0.5.13.8 HTML")
    donor_group = parser.add_mutually_exclusive_group(required=True)
    donor_group.add_argument("--donor-html", type=Path, help="Donor DoL-ModLoader *.mod.html path")
    donor_group.add_argument("--donor-zip", type=Path, help="Donor DoL-ModLoader release ZIP path")
    parser.add_argument("--output", required=True, type=Path, help="Output ModLoader-enabled DoL HTML path")
    parser.add_argument(
        "--exclude-embedded-mods",
        default="",
        help="Comma-separated embedded donor mod names to exclude (e.g., CheckGameVersion)",
    )
    return parser


def main(argv: Iterable[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    vanilla_html = args.vanilla_html.read_text(encoding="utf-8")
    donor_html = (
        args.donor_html.read_text(encoding="utf-8")
        if args.donor_html
        else read_donor_html_from_zip(args.donor_zip)
    )
    excludes = {name.strip() for name in args.exclude_embedded_mods.split(",") if name.strip()}
    result_html = inject_modloader_into_dol_html(
        vanilla_html,
        donor_html,
        exclude_embedded_mods=excludes or None,
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(result_html, encoding="utf-8")

    # Validate output immediately using canonical mod inventory extractor.
    inventory = extract_inventory(args.output)
    summary = {
        "output": str(args.output),
        "gameVersion": inventory["host"]["gameVersion"],
        "sha256": inventory["host"]["sha256"],
        "embeddedModCount": inventory["source"]["embeddedCount"],
        "mods": [mod["name"] for mod in inventory["mods"]],
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
