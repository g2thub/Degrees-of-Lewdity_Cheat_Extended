#!/usr/bin/env python3
"""Extract a stable, reviewable story candidate catalog from a DoL HTML build.

The game is a SugarCube HTML export, so passage data is parsed with HTMLParser
instead of treating the whole 77 MB file as a regular-expression input. Regexes
are only applied to the text of one already-parsed passage to find SugarCube
syntax clues.
"""

from __future__ import annotations

import argparse
import codecs
import hashlib
import html.parser
import json
import re
import sys
from pathlib import Path
from typing import Any, Iterable


PASSAGE_TAG = "tw-passagedata"
VERSION_RE = re.compile(
    r"(?:"
    r"\bStartConfig\.version\s*=|"
    r"\b(?:const|let|var)\s+StartConfig\s*=\s*\{.{0,8192}?\bversion\s*:"
    r")\s*[\"']([^\"']+)[\"']",
    re.DOTALL,
)
LINK_RE = re.compile(r"\[\[([^\]]+)\]\]")
ENGINE_PLAY_RE = re.compile(r"\bEngine\.play\s*\(\s*[\"']([^\"']+)[\"']")
MACRO_RE = re.compile(r"<<\s*([A-Za-z][\w-]*)\b([^>]*)>>")
QUOTED_ARG_RE = re.compile(r"[\"']([^\"']+)[\"']")

# These are SugarCube/Twee control macros, not CE/game widgets. The list is
# deliberately conservative: false positives remain useful review candidates.
BUILTIN_MACROS = {
    "if", "elseif", "else", "unless", "switch", "case", "default", "for",
    "silently", "set", "run", "script", "print", "=", "link", "button",
    "listbox", "option", "radiobutton", "checkbox", "textbox", "cycle",
    "include", "display", "goto", "back", "return", "repeat", "timed",
    "widget", "nobr", "capture", "append", "prepend", "replace", "remove",
    "done", "stop", "break", "continue", "remember", "copy", "audio",
    "cacheaudio", "createplaylist", "playlist", "masteraudio", "wait",
}


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _split_link_target(markup: str) -> str:
    """Return the target from SugarCube's [[label|target]] variants."""
    text = markup.strip()
    if "->" in text:
        return text.split("->", 1)[1].strip()
    if "<-" in text:
        return text.split("<-", 1)[0].strip()
    if "|" in text:
        return text.rsplit("|", 1)[1].strip()
    return text


class PassageParser(html.parser.HTMLParser):
    """Stream parser for tw-passagedata and lightweight host version discovery."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.passages: list[dict[str, Any]] = []
        self._current: dict[str, Any] | None = None
        self._content: list[str] = []
        self._version_scan_tail = ""
        self.version: str | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() != PASSAGE_TAG:
            return
        if self._current is not None:
            raise ValueError("nested tw-passagedata element")
        values = {key.lower(): value or "" for key, value in attrs}
        self._current = {
            "pid": values.get("pid", ""),
            "title": values.get("name", ""),
            "tags": values.get("tags", "").split(),
        }
        self._content = []

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() != PASSAGE_TAG:
            return
        if self._current is None:
            return
        content = "".join(self._content)
        item = dict(self._current)
        item["content"] = content
        item["content_sha256"] = sha256_bytes(content.encode("utf-8"))
        item["content_length"] = len(content)
        self.passages.append(item)
        self._current = None
        self._content = []

    def handle_data(self, data: str) -> None:
        if self._current is not None:
            self._content.append(data)
        if self.version is None:
            # Keep a bounded tail in case HTMLParser delivers a script block in
            # multiple handle_data calls around the StartConfig declaration.
            version_input = self._version_scan_tail + data
            match = VERSION_RE.search(version_input)
            if match:
                self.version = match.group(1)
            else:
                self._version_scan_tail = version_input[-16384:]

    def close(self) -> None:
        super().close()
        if self._current is not None:
            raise ValueError("unterminated tw-passagedata element")


def _candidate_clues(passage: dict[str, Any]) -> list[dict[str, str]]:
    content = passage["content"]
    title = passage["title"]
    clues: set[tuple[str, str, str]] = set()

    for match in LINK_RE.finditer(content):
        target = _split_link_target(match.group(1))
        if target:
            clues.add(("internal-link", target, ""))

    for match in ENGINE_PLAY_RE.finditer(content):
        clues.add(("engine-play", match.group(1).strip(), ""))

    for match in MACRO_RE.finditer(content):
        name = match.group(1)
        lower_name = name.lower()
        args = match.group(2).strip()
        quoted = QUOTED_ARG_RE.search(args) if args else None
        if lower_name == "widget" and quoted:
            clues.add(("widget-definition", quoted.group(1), ""))
            continue
        if lower_name in {"include", "display", "goto"} and quoted:
            kind = "macro-goto" if lower_name == "goto" else "passage-include"
            clues.add((kind, quoted.group(1), ""))
            continue
        if lower_name in BUILTIN_MACROS:
            continue
        symbol = f"{name} {quoted.group(1)}" if quoted else name
        clues.add(("widget-call", symbol, ""))

    return [
        {"passage": title, "kind": kind, "target": target}
        for kind, target, _ in sorted(clues, key=lambda row: row[:2])
    ]


def extract_catalog(
    source: Path,
    host_version: str | None = None,
    include_content: bool = False,
) -> dict[str, Any]:
    """Parse *source* and return a deterministic catalog dictionary."""
    digest = hashlib.sha256()
    parser = PassageParser()
    try:
        decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")
        with source.open("rb") as stream:
            while chunk := stream.read(1024 * 1024):
                digest.update(chunk)
                parser.feed(decoder.decode(chunk, final=False))
            parser.feed(decoder.decode(b"", final=True))
        parser.close()
    except (OSError, UnicodeError, ValueError) as exc:
        raise RuntimeError(f"failed to parse {source}: {exc}") from exc

    passages = parser.passages
    candidates = [clue for passage in passages for clue in _candidate_clues(passage)]
    candidates.sort(key=lambda row: (row["passage"], row["kind"], row["target"]))
    if not include_content:
        passages = [{key: value for key, value in passage.items() if key != "content"} for passage in passages]
    return {
        "schema_version": 1,
        "host": {
            "file": source.name,
            "version": host_version or parser.version or "unknown",
            "sha256": digest.hexdigest(),
        },
        "passages": passages,
        "candidate_clues": candidates,
    }


def _find_default_source() -> Path | None:
    root = Path(__file__).resolve().parents[2]
    matches = sorted(root.glob("DoL-*/Degrees of Lewdity.html"))
    return matches[0] if len(matches) == 1 else None


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Extract DoL tw-passagedata and story-entry candidate clues into stable JSON."
    )
    parser.add_argument("source", nargs="?", type=Path, help="DoL HTML file (auto-detected when omitted)")
    parser.add_argument("-o", "--output", type=Path, help="JSON output path (stdout by default)")
    parser.add_argument("--host-version", help="override the version discovered in script data")
    parser.add_argument(
        "--include-content",
        action="store_true",
        help="include full passage text (omitted by default to keep output compact)",
    )
    return parser


def main(argv: Iterable[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    source = args.source or _find_default_source()
    if source is None:
        print("error: provide a DoL HTML path (no unique sibling DoL-* build found)", file=sys.stderr)
        return 2
    if not source.is_file():
        print(f"error: source is not a file: {source}", file=sys.stderr)
        return 2
    try:
        catalog = extract_catalog(source, args.host_version, args.include_content)
    except RuntimeError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    rendered = json.dumps(catalog, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    if args.output:
        try:
            args.output.parent.mkdir(parents=True, exist_ok=True)
            args.output.write_text(rendered, encoding="utf-8")
        except OSError as exc:
            print(f"error: cannot write {args.output}: {exc}", file=sys.stderr)
            return 1
    else:
        sys.stdout.write(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
