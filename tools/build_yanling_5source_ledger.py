#!/usr/bin/env python3
"""Deterministic 5-source ground-truth ledger builder for DoL 0.5.13.8 Yanling presets.

Scans an official Degrees of Lewdity 0.5.13.8 source tree directly and generates
`data/yanling/0.5.13.8/audit-5source-ledger.json` covering all 5 ground-truth sources:
  1. game_files: all directories & files under game/
  2. journal_and_quests: journal.twee sections + questmarkers.js timed reminders
  3. debug_and_cheats: debug-menu.js actionable entries + cheats.twee sections (incl. 9 regional reputations)
  4. feats: all achievements in feats.js (active mapped + upstream commented-out stubs explicitly excluded)
  5. characters_and_antiques: all 40 characters (32 named + 8 persistent) & all museum antiques + paintings
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any


SCHEMA_VERSION = 1
DOL_VERSION = "0.5.13.8"
DEFAULT_DOL_COMMIT = "fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad"
GENERATOR_PATH = "tools/build_yanling_5source_ledger.py"

ALLOWED_EXCLUDE_CATEGORIES = (
    "engine_plumbing",
    "rendering_plumbing",
    "empty_stub",
    "dev_debug_plumbing",
)

DOMAINS: list[dict[str, Any]] = [
    {
        "id": "D01",
        "domainNumber": 1,
        "ticket": 10,
        "presetFile": "scripts/CE_YanlingPresets_D01.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D01.json",
        "title": "领域 1：核心状态、生理、卧室药丸与日常急救",
    },
    {
        "id": "D02",
        "domainNumber": 2,
        "ticket": 11,
        "presetFile": "scripts/CE_YanlingPresets_D02.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D02.json",
        "title": "领域 2：技能、特质、态度与全战斗/尾随/机器/吞噬/虫群",
    },
    {
        "id": "D03",
        "domainNumber": 3,
        "ticket": 12,
        "presetFile": "scripts/CE_YanlingPresets_D03.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D03.json",
        "title": "领域 3：外观、服装、全商店、传送内裤、家具与限制装备",
    },
    {
        "id": "D04",
        "domainNumber": 4,
        "ticket": 13,
        "presetFile": "scripts/CE_YanlingPresets_D04.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D04.json",
        "title": "领域 4：8 条转化、妊娠育儿、耳史莱姆、催眠、10 大噩梦与超自然",
    },
    {
        "id": "D05",
        "domainNumber": 5,
        "ticket": 14,
        "presetFile": "scripts/CE_YanlingPresets_D05.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D05.json",
        "title": "领域 5：遗迹、宝藏、博物馆 67 古董与双画作及冷门探索",
    },
    {
        "id": "D06",
        "domainNumber": 6,
        "ticket": 15,
        "presetFile": "scripts/CE_YanlingPresets_D06.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D06.json",
        "title": "领域 6：种植、厨房与篝火烹饪、垂钓图鉴与农牧经营",
    },
    {
        "id": "D07",
        "domainNumber": 7,
        "ticket": 16,
        "presetFile": "scripts/CE_YanlingPresets_D07.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D07.json",
        "title": "领域 7：城镇基建、孤儿院、社区设施、巴布街公寓与 9 大声望",
    },
    {
        "id": "D08",
        "domainNumber": 8,
        "ticket": 17,
        "presetFile": "scripts/CE_YanlingPresets_D08.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D08.json",
        "title": "领域 8：校园体系、圣殿体系与多瑙河街邪教调查",
    },
    {
        "id": "D09",
        "domainNumber": 9,
        "ticket": 18,
        "presetFile": "scripts/CE_YanlingPresets_D09.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D09.json",
        "title": "领域 9：全 12 类职业打工、娱乐场所与隐藏任务线",
    },
    {
        "id": "D10",
        "domainNumber": 10,
        "ticket": 19,
        "presetFile": "scripts/CE_YanlingPresets_D10.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D10.json",
        "title": "领域 10：犯罪、通缉、Mickey 13 项名声操控与黑道/走私/打手",
    },
    {
        "id": "D11",
        "domainNumber": 11,
        "ticket": 20,
        "presetFile": "scripts/CE_YanlingPresets_D11.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D11.json",
        "title": "领域 11：12 类囚禁循环、异境生存、角色监禁与终局路线",
    },
    {
        "id": "D12A",
        "domainNumber": 12,
        "ticket": 21,
        "presetFile": "scripts/CE_YanlingPresets_D12A.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D12A.json",
        "title": "领域 12A：季节天气、血月、三大节日与湖面滑冰",
    },
    {
        "id": "D12B",
        "domainNumber": 12,
        "ticket": 22,
        "presetFile": "scripts/CE_YanlingPresets_D12B.js",
        "domainBindingFile": "data/yanling/0.5.13.8/domains/D12B.json",
        "title": "领域 12B：全 40 位具名及持久化 NPC 关系与专属支线前置",
    },
]

CANONICAL_DOMAIN_IDS = tuple(d["id"] for d in DOMAINS)


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", text.strip().lower()).strip("_")
    return slug or "item"


def _dedupe_secondary(primary: str, secondary: list[str] | None) -> list[str]:
    if not secondary:
        return []
    out: list[str] = []
    for d in secondary:
        if d != primary and d not in out:
            out.append(d)
    return out


def _mapped_entry(
    *,
    asset_id: str,
    source: str,
    sub_source: str,
    domain_id: str,
    kinds: list[str],
    summary: str,
    secondary_domains: list[str] | None = None,
    extra: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if domain_id not in CANONICAL_DOMAIN_IDS:
        raise ValueError(f"Invalid domain_id {domain_id!r} for {asset_id}")
    entry: dict[str, Any] = {
        "assetId": asset_id,
        "source": source,
        "subSource": sub_source,
        "status": "mapped",
        "domainId": domain_id,
        "secondaryDomainIds": _dedupe_secondary(domain_id, secondary_domains),
        "presetContract": {
            "kinds": kinds,
            "summary": summary,
        },
    }
    if extra:
        entry.update(extra)
    return entry


def _excluded_entry(
    *,
    asset_id: str,
    source: str,
    sub_source: str,
    category: str,
    reason: str,
    extra: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if category not in ALLOWED_EXCLUDE_CATEGORIES:
        raise ValueError(f"Invalid excludeCategory {category!r} for {asset_id}")
    entry: dict[str, Any] = {
        "assetId": asset_id,
        "source": source,
        "subSource": sub_source,
        "status": "excluded",
        "domainId": None,
        "excludeCategory": category,
        "excludeReason": reason,
    }
    if extra:
        entry.update(extra)
    return entry


# =============================================================================
# Pure-Python JS / Twee balanced-delimiter helpers
# =============================================================================


def _skip_string(text: str, pos: int) -> int:
    quote = text[pos]
    pos += 1
    n = len(text)
    while pos < n:
        ch = text[pos]
        if ch == "\\":
            pos += 2
            continue
        if quote == "`" and ch == "$" and pos + 1 < n and text[pos + 1] == "{":
            pos = _find_matching_delim(text, pos + 1, "{", "}") + 1
            continue
        if ch == quote:
            return pos + 1
        pos += 1
    return n


def _skip_comment(text: str, pos: int) -> int:
    n = len(text)
    if text.startswith("//", pos):
        nl = text.find("\n", pos + 2)
        return n if nl == -1 else nl + 1
    if text.startswith("/*", pos):
        end = text.find("*/", pos + 2)
        return n if end == -1 else end + 2
    return pos


def _find_matching_delim(text: str, start: int, open_ch: str, close_ch: str) -> int:
    if text[start] != open_ch:
        raise ValueError(f"Expected {open_ch!r} at offset {start}")
    depth = 0
    pos = start
    n = len(text)
    while pos < n:
        ch = text[pos]
        if ch in ("'", '"', "`"):
            pos = _skip_string(text, pos)
            continue
        if ch == "/" and pos + 1 < n and text[pos + 1] in ("/", "*"):
            pos = _skip_comment(text, pos)
            continue
        if ch == open_ch:
            depth += 1
        elif ch == close_ch:
            depth -= 1
            if depth == 0:
                return pos
        pos += 1
    raise ValueError(f"Unclosed {open_ch!r} starting at offset {start}")


def _split_top_level_elements(inner: str) -> list[str]:
    """Split a JS array body into top-level element raw slices."""
    items: list[str] = []
    n = len(inner)
    pos = 0
    depth = 0
    start = 0
    while pos < n:
        ch = inner[pos]
        if ch in ("'", '"', "`"):
            pos = _skip_string(inner, pos)
            continue
        if ch == "/" and pos + 1 < n and inner[pos + 1] in ("/", "*"):
            pos = _skip_comment(inner, pos)
            continue
        if ch in "{[(":
            depth += 1
        elif ch in "}])":
            depth -= 1
        elif ch == "," and depth == 0:
            chunk = inner[start:pos].strip()
            if chunk:
                items.append(chunk)
            start = pos + 1
        pos += 1
    tail = inner[start:].strip()
    if tail:
        items.append(tail)
    return items


def _strip_js_comments(src: str) -> str:
    """Remove JS // and /* */ comments while preserving string literals."""
    out: list[str] = []
    pos = 0
    n = len(src)
    while pos < n:
        ch = src[pos]
        if ch in ("'", '"', "`"):
            end = _skip_string(src, pos)
            out.append(src[pos:end])
            pos = end
            continue
        if ch == "/" and pos + 1 < n and src[pos + 1] in ("/", "*"):
            pos = _skip_comment(src, pos)
            continue
        out.append(ch)
        pos += 1
    return "".join(out)


def _unquote_js_literal(raw: str) -> str:
    raw = raw.strip()
    if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in ("'", '"', "`"):
        inner = raw[1:-1]
        inner = inner.replace("\\'", "'").replace('\\"', '"').replace("\\`", "`").replace("\\n", "\n")
        return inner
    return raw


def _parse_top_level_object_entries(block_body: str) -> list[tuple[str, str]]:
    """Parse `{ key: { ... }, ... }` top-level key -> object-body pairs (ignoring comments)."""
    entries: list[tuple[str, str]] = []
    pos = 0
    n = len(block_body)
    while pos < n:
        ch = block_body[pos]
        if ch.isspace() or ch == ",":
            pos += 1
            continue
        if ch == "/" and pos + 1 < n and block_body[pos + 1] in ("/", "*"):
            pos = _skip_comment(block_body, pos)
            continue
        # Parse key (quoted or bare identifier)
        if ch in ('"', "'"):
            end_q = _skip_string(block_body, pos)
            key = _unquote_js_literal(block_body[pos:end_q])
            pos = end_q
        else:
            m = re.match(r"[A-Za-z_$][A-Za-z0-9_$]*", block_body[pos:])
            if not m:
                pos += 1
                continue
            key = m.group(0)
            pos += len(key)
        # Skip whitespace/comments to colon
        while pos < n and (block_body[pos].isspace() or (block_body[pos] == "/" and pos + 1 < n and block_body[pos + 1] in ("/", "*"))):
            if block_body[pos] == "/":
                pos = _skip_comment(block_body, pos)
            else:
                pos += 1
        if pos >= n or block_body[pos] != ":":
            continue
        pos += 1
        while pos < n and (block_body[pos].isspace() or (block_body[pos] == "/" and pos + 1 < n and block_body[pos + 1] in ("/", "*"))):
            if block_body[pos] == "/":
                pos = _skip_comment(block_body, pos)
            else:
                pos += 1
        if pos >= n:
            break
        if block_body[pos] == "{":
            end_brace = _find_matching_delim(block_body, pos, "{", "}")
            entries.append((key, block_body[pos + 1 : end_brace]))
            pos = end_brace + 1
        elif block_body[pos] == "[":
            end_br = _find_matching_delim(block_body, pos, "[", "]")
            entries.append((key, block_body[pos + 1 : end_br]))
            pos = end_br + 1
        else:
            # Skip scalar/expression until top-level comma
            start_val = pos
            while pos < n and block_body[pos] != ",":
                if block_body[pos] in ("'", '"', "`"):
                    pos = _skip_string(block_body, pos)
                elif block_body[pos] in "{[(":
                    pair = {"{": "}", "[": "]", "(": ")"}[block_body[pos]]
                    pos = _find_matching_delim(block_body, pos, block_body[pos], pair) + 1
                else:
                    pos += 1
            entries.append((key, block_body[start_val:pos].strip()))
    return entries


# =============================================================================
# Source 1: game/ Directories & Files Classification
# =============================================================================

EXCLUDED_DIR_PREFIXES: list[tuple[str, str, str]] = [
    ("00-framework-tools", "engine_plumbing", "Pure DoL framework runtime (namespace, error, patcher, compression, version migration, datetime engine)."),
    ("03-JavaScript/00-libs", "engine_plumbing", "Third-party utility libraries (mousetrap, renderer core, tinycolor)."),
    ("03-JavaScript/01-overrides", "engine_plumbing", "SugarCube link/passage engine overrides."),
    ("03-JavaScript/02-Helpers", "engine_plumbing", "Generic JS helper utilities, enumerators, image cache, and macro helpers."),
    ("03-JavaScript/03-Templates", "engine_plumbing", "Prose pronoun/fluid/bodypart template helper layer."),
    ("03-JavaScript/05-renderer", "rendering_plumbing", "CanvasModel sprite and combat visual renderer pipeline."),
    ("03-JavaScript/external", "engine_plumbing", "Third-party external libraries (color-namer, iro color picker, md5)."),
    ("03-JavaScript/jQuery", "engine_plumbing", "jQuery DOM font resizer and tooltip UI plugins."),
    ("03-JavaScript/macros", "engine_plumbing", "Generic UI input macros (numberStepper, numberslider, popup, rangeslider, capitalise)."),
    ("03-JavaScript/weather/03-canvas", "rendering_plumbing", "Weather sky/banner canvas particle, effect, and layer rendering engine."),
    ("base-debug", "dev_debug_plumbing", "Official developer testing rooms, encounter harnesses, and scene viewer debug tools."),
    ("base-system/tools", "rendering_plumbing", "Dynamic canvas rendering utility widgets."),
    ("fonts", "rendering_plumbing", "Bundled static typography font asset."),
    ("special-templates", "dev_debug_plumbing", "Developer authoring boilerplate templates not reachable in normal gameplay."),
]

EXCLUDED_EXACT_DIRS: dict[str, tuple[str, str]] = {
    "01-config": ("engine_plumbing", "SugarCube startup configuration and build version metadata directory (character start.twee mapped individually to D01)."),
    "overworld-town/scav-residential": ("empty_stub", "Official DoL 0.5.13.8 zero-story empty stub directory containing only blank main.twee."),
}

EXCLUDED_EXACT_FILES: dict[str, tuple[str, str]] = {
    "dummy.twee": ("engine_plumbing", "Upstream build sanity-check placeholder comment passage."),
    "objectified-globals.txt": ("engine_plumbing", "Developer documentation note listing objectified globals."),
    "01-config/constants.js": ("engine_plumbing", "Global engine constant declarations."),
    "01-config/sugarcubeConfig.js": ("engine_plumbing", "SugarCube runtime engine configuration."),
    "01-config/versionInfo.twee": ("engine_plumbing", "Game version string and build metadata passage."),
    "03-JavaScript/alias2.js": ("engine_plumbing", "Global alias helper bindings."),
    "03-JavaScript/base.js": ("engine_plumbing", "Generic base utility functions."),
    "03-JavaScript/colour-namer.js": ("rendering_plumbing", "Color name display utility."),
    "03-JavaScript/condition.js": ("engine_plumbing", "Generic conditional expression helper."),
    "03-JavaScript/debug-menu.js": ("dev_debug_plumbing", "Official debug menu overlay host script; all 356 actionable entries are individually audited in Source 3 (debug_and_cheats)."),
    "03-JavaScript/domutils.js": ("engine_plumbing", "Low-level DOM helper utilities."),
    "03-JavaScript/event-debug.js": ("dev_debug_plumbing", "Developer event pool debugging console helper."),
    "03-JavaScript/eventpool.js": ("engine_plumbing", "Core random event pool engine runtime."),
    "03-JavaScript/ingame.js": ("engine_plumbing", "In-game passage lifecycle utility hooks."),
    "03-JavaScript/math.js": ("engine_plumbing", "Generic mathematical utility helpers."),
    "03-JavaScript/new-version-check.js": ("engine_plumbing", "Save/game version update checker utility."),
    "03-JavaScript/npc-compressor.js": ("engine_plumbing", "Save-size NPC serialization compressor."),
    "03-JavaScript/pathfinding.js": ("engine_plumbing", "Generic map pathfinding utility."),
    "03-JavaScript/proto.js": ("engine_plumbing", "JS prototype polyfills and utility extensions."),
    "03-JavaScript/safereplace.js": ("engine_plumbing", "DOM safe-replace helper."),
    "03-JavaScript/save.js": ("engine_plumbing", "Save/load serialization engine plumbing."),
    "03-JavaScript/scroll-bar.js": ("rendering_plumbing", "Custom UI scrollbar layout helper."),
    "03-JavaScript/settings-ui.js": ("engine_plumbing", "Game settings overlay UI widget plumbing."),
    "03-JavaScript/tabs.js": ("engine_plumbing", "Overlay tab switching UI helper."),
    "03-JavaScript/text-helpers.js": ("engine_plumbing", "Generic English text formatting helpers."),
    "03-JavaScript/theme.js": ("rendering_plumbing", "CSS visual theme switcher plumbing."),
    "03-JavaScript/ui-radiovar.js": ("engine_plumbing", "Radio-variable UI widget binding helper."),
    "03-JavaScript/ui-sidebar-swipe.js": ("rendering_plumbing", "Mobile sidebar touch-swipe UI helper."),
    "03-JavaScript/ui.js": ("engine_plumbing", "Core SugarCube UI chrome helpers."),
    "03-JavaScript/weather/01-setup/canvas-settings.js": ("rendering_plumbing", "Weather sky canvas dimension and visual configuration."),
    "03-JavaScript/weather/01-setup/location-images.js": ("rendering_plumbing", "Static location banner image path registry."),
    "04-Variables/canvasmodel-combat-editor.twee": ("rendering_plumbing", "Developer combat canvasmodel editor UI."),
    "04-Variables/canvasmodel-example.js": ("rendering_plumbing", "CanvasModel developer example script."),
    "04-Variables/canvasmodel-example.twee": ("rendering_plumbing", "CanvasModel developer example passage."),
    "04-Variables/canvasmodel-lighting.js": ("rendering_plumbing", "CanvasModel lighting shader/tint data."),
    "04-Variables/canvasmodel-main.js": ("rendering_plumbing", "CanvasModel player layer definition data."),
    "04-Variables/canvasmodel-patterns-api.js": ("rendering_plumbing", "CanvasModel clothing pattern rendering API."),
    "04-Variables/canvasmodel-patterns-lib.js": ("rendering_plumbing", "CanvasModel clothing pattern texture definitions."),
    "04-Variables/colours.js": ("rendering_plumbing", "Static RGB/CSS color palette definitions."),
    "04-Variables/variables-passageFooter.twee": ("engine_plumbing", "SugarCube PassageFooter engine hook."),
    "04-Variables/variables-passageHeader.twee": ("engine_plumbing", "SugarCube PassageHeader engine hook."),
    "04-Variables/variables-versionUpdate.twee": ("engine_plumbing", "Legacy save schema migration script."),
    "base-clothing/canvas.twee": ("rendering_plumbing", "Clothing canvas drawing widgets."),
    "base-clothing/canvasmodel-img.js": ("rendering_plumbing", "Clothing CanvasModel image resolver."),
    "base-clothing/canvasmodel-img.twee": ("rendering_plumbing", "Clothing CanvasModel image widget wrapper."),
    "base-clothing/canvasmodel.twee": ("rendering_plumbing", "Clothing CanvasModel widget entry."),
    "base-clothing/images.twee": ("rendering_plumbing", "Clothing sprite icon rendering widgets."),
    "base-clothing/update-clothes.js": ("engine_plumbing", "Clothing save-version compatibility migrator."),
    "base-system/caption.twee": ("rendering_plumbing", "Sidebar StoryCaption layout template."),
    "base-system/disable.twee": ("engine_plumbing", "Generic link/button disable helper widget."),
    "base-system/images.js": ("rendering_plumbing", "Static icon/image path helper functions."),
    "base-system/images.twee": ("rendering_plumbing", "Static UI icon rendering widgets."),
    "base-system/mobileStats.twee": ("rendering_plumbing", "Mobile top stats bar UI layout."),
    "base-system/name-list.twee": ("engine_plumbing", "Random NPC name string pool."),
    "base-system/nicknames.twee": ("engine_plumbing", "Random nickname prose string generator."),
    "base-system/settings.twee": ("engine_plumbing", "Game options and settings overlay UI."),
    "base-system/text.js": ("engine_plumbing", "Generic prose formatting helper script."),
    "base-system/text.twee": ("engine_plumbing", "Generic prose helper widgets."),
    "base-system/tips.twee": ("engine_plumbing", "Loading/menu gameplay tip string pool."),
    "base-system/widgets.js": ("engine_plumbing", "Core generic JS widget helpers."),
    "base-system/widgets.twee": ("engine_plumbing", "Core generic Twee utility widgets."),
    "base-system/overlays/options.twee": ("engine_plumbing", "Game options overlay UI."),
    "base-system/overlays/overlay-replace.twee": ("engine_plumbing", "Overlay dialog container switching plumbing."),
    "base-system/overlays/saves-export-import.twee": ("engine_plumbing", "Save file import/export overlay UI."),
    "base-system/overlays/saves.twee": ("engine_plumbing", "Save slot management overlay UI."),
    "flavour-text-generators/ez-thesaurus.twee": ("engine_plumbing", "Generic prose synonym lookup helper."),
    "overworld-town/scav-residential/main.twee": ("empty_stub", "Official DoL 0.5.13.8 zero-byte blank stub file with zero passages or gameplay."),
}

# Directory -> (domainId, kinds, summary, secondaryDomainIds)
DIR_DOMAIN_MAP: dict[str, tuple[str, list[str], str, list[str]]] = {
    "03-JavaScript": ("D01", ["action", "watcher", "guard"], "核心玩法脚本根目录（卧室药丸、角色基础数值、硬核模式等）", ["D03", "D04", "D06", "D12A", "D12B"]),
    "03-JavaScript/04-Pregnancy": ("D04", ["action", "watcher", "guard"], "妊娠受孕、寄生虫妊娠、胎儿周期与育儿数据引擎", []),
    "03-JavaScript/weather": ("D12A", ["action", "watcher", "guard"], "天气、季节温度与体感温度子系统根目录", []),
    "03-JavaScript/weather/01-setup": ("D12A", ["action", "watcher"], "天气配置、描述与温度基线设置", []),
    "03-JavaScript/weather/02-main": ("D12A", ["action", "watcher", "guard"], "天气模拟、体温变化、起雾/阴晴与温度调节核心逻辑", ["D01"]),
    "04-Variables": ("D01", ["action", "watcher"], "核心游戏状态初始化、成就定义与静态配置目录", ["D03", "D04", "D06", "D12B"]),
    "base-clothing": ("D03", ["action", "watcher", "guard"], "全槽位服装数据、耐久/湿透、衣柜、传送内裤与特殊服装解锁", ["D09"]),
    "base-combat": ("D02", ["action", "watcher", "guard"], "战斗与互动主循环、动作生成、挣扎、虫群与吞噬核心机制", []),
    "base-combat/ejaculation": ("D02", ["action", "watcher"], "全角色与通用场景高潮/射精结算分支", ["D12B"]),
    "base-combat/machine": ("D02", ["action", "watcher", "guard"], "机械装置战斗（性爱机器）状态与脱困控制", ["D09"]),
    "base-combat/speech": ("D02", ["action"], "战斗台词与具名角色战斗反应分支", ["D12B"]),
    "base-combat/stalk": ("D02", ["action", "watcher", "guard"], "尾随追踪遭遇机制与潜行摆脱控制", []),
    "base-combat/tentacles": ("D02", ["action", "watcher", "guard"], "触手与异形战斗状态控制与脱身捷径", ["D04", "D11"]),
    "base-system": ("D01", ["action", "watcher", "guard"], "核心生理状态、睡眠、夹逼、体质、体液、性向与基础系统", ["D02", "D03", "D04", "D06", "D07", "D12B"]),
    "base-system/overlays": ("D01", ["action", "watcher"], "角色面板、作弊、日志、成就、社交与统计覆层视图", ["D02", "D12B"]),
    "base-system/pregnancy": ("D04", ["action", "watcher", "guard"], "妊娠交互、容器培育、寄生虫孵化与子女事件系统", []),
    "base-system/weather": ("D12A", ["action", "guard"], "极端体温与天气昏迷防护及恢复事件", ["D01"]),
    "flavour-text-generators": ("D02", ["action", "watcher"], "露出、体型评价与季节氛围触发系统", ["D03", "D12A"]),
    "overworld-forest": ("D05", ["action", "watcher"], "森林大区总目录（森林探索、湖底遗迹、坟场、营地、狼洞与疯人院）", ["D03", "D11", "D12A", "D12B"]),
    "overworld-forest/loc-asylum": ("D11", ["action", "watcher", "guard"], "疯人院囚禁循环、禁忌区探索、深层隧道与镜子疗法", ["D01", "D12B"]),
    "overworld-forest/loc-bog": ("D05", ["action", "watcher"], "沼泽冷门区域探索与采集机制", []),
    "overworld-forest/loc-cabin": ("D11", ["action", "watcher", "guard"], "伊登森林小屋囚禁与自由度循环（含狩猎、惩罚与节日）", ["D12A", "D12B"]),
    "overworld-forest/loc-churchyard": ("D05", ["action", "watcher"], "教堂墓地与地下墓穴探索及古董发掘", []),
    "overworld-forest/loc-forest": ("D05", ["action", "watcher"], "森林深层探索、菇类采集、神秘祭坛与野生遭遇", ["D06", "D08"]),
    "overworld-forest/loc-forestshop": ("D03", ["action", "watcher"], "森林商店特殊服装套装与格威兰（Gwylan）专属委托/净化线", ["D04", "D12B"]),
    "overworld-forest/loc-lake": ("D05", ["action", "watcher"], "湖泊探索、水下遗迹金贞操带箱、梅森互动与冬日湖面滑冰", ["D03", "D12A", "D12B"]),
    "overworld-forest/loc-lake/ivory": ("D11", ["action", "watcher", "guard"], "象牙怨灵（Ivory Wraith）裂隙回溯、水下牢狱与劫持线", ["D04", "D05", "D12B"]),
    "overworld-forest/loc-tentacle-world": ("D11", ["action", "watcher", "guard"], "触手平原异境生存、异界森林与逃离路线", ["D02", "D05"]),
    "overworld-forest/loc-wolfpack": ("D11", ["action", "watcher", "guard"], "狼洞群体囚禁循环、狼群和谐/凶猛度、狩猎与幼崽洞穴", ["D04", "D07", "D12A", "D12B"]),
    "overworld-plains": ("D06", ["action", "watcher"], "荒原与农田大区总目录（农场、庄园、沼泽荒原、马场与鸟塔）", ["D05", "D10", "D11"]),
    "overworld-plains/loc-bird": ("D11", ["action", "watcher", "guard"], "巨鹰高塔囚禁循环、鸟翼飞行学习、狩猎与鸟巢育儿", ["D04", "D12B"]),
    "overworld-plains/loc-coast": ("D05", ["action", "watcher"], "海岸小径探索与海崖采集事件", ["D06"]),
    "overworld-plains/loc-estate": ("D10", ["action", "watcher", "guard"], "雷米庄园潜入破坏、黑杰克牌局与伦恩（Wren）博弈", ["D06", "D12B"]),
    "overworld-plains/loc-farm": ("D06", ["action", "watcher", "guard"], "艾利克斯农场田地开垦、设施升级、牲畜照料、雷米袭击防御与守卫雇佣", ["D07", "D10", "D12B"]),
    "overworld-plains/loc-livestock": ("D11", ["action", "watcher", "guard"], "雷米畜牧场囚禁循环、挤奶/田间劳役、钥匙偷窃与逃脱", ["D04", "D06"]),
    "overworld-plains/loc-manors": ("D10", ["action", "watcher"], "农田庄园撬锁窃盗与敏感 U 盘情报获取", []),
    "overworld-plains/loc-maze": ("D05", ["action", "watcher"], "荒原迷宫与石化遗迹深层探索", []),
    "overworld-plains/loc-moor": ("D05", ["action", "watcher", "guard"], "荒原深层探索、流沙脱困知识、废弃城堡与劫持风险", ["D11"]),
    "overworld-plains/loc-riding": ("D06", ["action", "watcher"], "雷米马术学校骑乘训练、马匹互动与快递任务", ["D09", "D10"]),
    "overworld-town": ("D07", ["action", "watcher"], "城镇地图总览与区域快速定位系统", []),
    "overworld-town/loc-adultshop": ("D03", ["action", "watcher"], "情趣商店翻新进度、开业事件与情趣玩具/假阳具库存", ["D07", "D09", "D12B"]),
    "overworld-town/loc-alley": ("D07", ["action", "watcher"], "城镇商业/工业/住宅/公园四区小巷穿梭与随机事件", ["D02"]),
    "overworld-town/loc-arcade": ("D09", ["action", "watcher"], "街机厅打工与娱乐互动事件", []),
    "overworld-town/loc-baitshop": ("D06", ["action", "watcher"], "渔具店鱼饵购买与每日鲜鱼悬赏委托", []),
    "overworld-town/loc-beach": ("D05", ["action", "watcher"], "海滩探索、晒黑机制、气球事件与海滩科学课题测量", ["D03", "D06", "D08"]),
    "overworld-town/loc-brothel": ("D09", ["action", "watcher", "guard"], "妓院打工、周五演出、护送任务、贩卖机安装与地下室机器维修", ["D02", "D10"]),
    "overworld-town/loc-bus": ("D07", ["action", "watcher"], "城镇公交出行、痴汉遭遇与贝利打手埋伏", ["D10"]),
    "overworld-town/loc-bus-station": ("D07", ["action", "watcher"], "公交车站中转枢纽与夜间事件", []),
    "overworld-town/loc-cafe": ("D09", ["action", "watcher"], "海风咖啡馆打工、奶油面包主厨隐藏线与翻新开业", ["D06", "D12B"]),
    "overworld-town/loc-chalets": ("D09", ["action", "watcher"], "度假木屋区兼职清理与派对任务", []),
    "overworld-town/loc-compound": ("D10", ["action", "watcher", "guard"], "麋鹿街秘密基地潜入、摄影机安放、催情药剂与审讯脱身", ["D04"]),
    "overworld-town/loc-dance-studio": ("D09", ["action", "watcher"], "查理舞蹈工作室练舞、商业演出与派对任务", ["D08", "D12B"]),
    "overworld-town/loc-danube-homes": ("D08", ["action", "watcher"], "多瑙河街豪宅邪教仪式调查、家教兼职与潜行窃盗", ["D09", "D10"]),
    "overworld-town/loc-docks": ("D09", ["action", "watcher"], "码头搬运工职业、假身份证、码头声望与夜盗金条", ["D07", "D10"]),
    "overworld-town/loc-domus-homes": ("D09", ["action", "watcher"], "多姆斯街入户家政、恶魔猎食事件与潜行窃盗", ["D04", "D10"]),
    "overworld-town/loc-farmers-centre": ("D06", ["action", "watcher"], "农夫中心农产品交易与农业资讯入口", []),
    "overworld-town/loc-flats": ("D07", ["action", "watcher"], "巴布街公寓区、运河建桥、水烟馆继承、防盗警报室与入户打工", ["D09", "D10"]),
    "overworld-town/loc-home": ("D07", ["action", "watcher", "guard"], "孤儿院希望/反抗度、贝利房租与没收、阁楼/花园/泉水/温室基建、卧室药丸与镜子", ["D01", "D03", "D05", "D10", "D12A"]),
    "overworld-town/loc-hospital": ("D01", ["action", "watcher", "guard"], "医院急救、药房、哈珀周五预约、寄生虫移除与门禁卡窃取", ["D04", "D10", "D11", "D12B"]),
    "overworld-town/loc-island": ("D11", ["action", "watcher", "guard"], "神秘岛屿荒野求生、木工面具/王座制作、伪装潜入城堡与圣殿镀金长矛", ["D05", "D08"]),
    "overworld-town/loc-landfill": ("D05", ["action", "watcher"], "垃圾场深处探索、压实机粉色凝胶与古董捡拾", ["D09"]),
    "overworld-town/loc-market": ("D06", ["action", "watcher"], "康努达图斯街晨间摆摊售卖农产品与商贩成就", ["D07"]),
    "overworld-town/loc-monster-tower": ("D11", ["action", "watcher"], "艾弗里摩天塔/怪物塔终局路线与血月落成仪典", ["D12A", "D12B"]),
    "overworld-town/loc-museum": ("D05", ["action", "watcher"], "博物馆 67 件古董收集与捐赠、双画作（流血病房/无望循环）及木马/浸水凳展示", ["D11", "D12B"]),
    "overworld-town/loc-office": ("D09", ["action", "watcher"], "写字楼文秘中介打工、归档/咖啡/会议/碎纸机事件与经理互动", ["D12B"]),
    "overworld-town/loc-park": ("D07", ["action", "watcher"], "城镇公园晨跑、社区环境、罗宾摆摊与科学地衣调查", ["D08", "D12B"]),
    "overworld-town/loc-photography": ("D09", ["action", "watcher"], "尼基摄影工作室模特拍摄、高街传单与名声照片窃取", ["D10", "D12B"]),
    "overworld-town/loc-pier": ("D06", ["action", "watcher"], "码头栈桥垂钓与海滨活动入口", []),
    "overworld-town/loc-pirates": ("D11", ["action", "watcher", "guard"], "泽菲尔海盗船囚禁循环、海盗阶位/声望与黄金罗盘", ["D05", "D07", "D12B"]),
    "overworld-town/loc-police": ("D10", ["action", "watcher", "guard"], "警察局逮捕、社区劳动、颈手枷公开示众与警局黑客", ["D07", "D11"]),
    "overworld-town/loc-pound": ("D11", ["action", "watcher", "guard"], "流浪狗收容所囚禁循环、收容所阶位、举报黑幕与黑狗营救", ["D07"]),
    "overworld-town/loc-prison": ("D11", ["action", "watcher", "guard"], "监狱完整囚禁循环、电击项圈破坏、挖墙越狱、鲨鱼牙与 6 名狱警/囚犯", ["D07", "D10", "D12B"]),
    "overworld-town/loc-pub": ("D10", ["action", "watcher", "guard"], "酒吧兰德里黑箱/黑道线、Mickey 13 项名声操控委托与酒馆交互", ["D07", "D12B"]),
    "overworld-town/loc-school": ("D08", ["action", "watcher", "guard"], "校园全体系：考试、违纪/留堂、声望、图书馆借偷书、三大竞赛、更衣室与检查", ["D04", "D07", "D12B"]),
    "overworld-town/loc-school/classes": ("D08", ["action", "watcher"], "校园六大课程（英语/数学/科学/历史/家政/游泳）与课堂耳史莱姆事件", ["D04"]),
    "overworld-town/loc-sea": ("D05", ["action", "watcher"], "开放海域游泳探索、无尽深海、巨型海蛞蝓与沉海古董", []),
    "overworld-town/loc-shop": ("D03", ["action", "watcher"], "购物中心全商店（服装/化妆品/家具/理发/宠物/裁缝/纹身/玩具/超市/赃衣）", ["D06", "D10"]),
    "overworld-town/loc-spa": ("D09", ["action", "watcher"], "水疗中心按摩师职业、客户顺手牵羊与美黑体验", ["D10"]),
    "overworld-town/loc-street": ("D07", ["action", "watcher", "guard"], "全镇 13 条主干道探索、城镇基建项目（林道/学校绿地/住宅树林）、街头露出与束缚遭遇", ["D02", "D03", "D10"]),
    "overworld-town/loc-strip club": ("D09", ["action", "watcher"], "脱衣舞俱乐部夜场打工、舞台表演与后台互动", []),
    "overworld-town/loc-temple": ("D08", ["action", "watcher", "guard"], "圣殿阶位（见习/修士/祭司）、恩典值、贞洁考验、抄经室、苦难试炼、主教与施粥处", ["D07", "D10", "D12B"]),
    "overworld-town/loc-town-hall": ("D07", ["action", "watcher"], "市政厅昆恩市长互动、市政基建、秘密电脑与全市竞赛颁奖", ["D08", "D10", "D12B"]),
    "overworld-town/skul-connudatus": ("D10", ["action", "watcher"], "康努达图斯街夜间撬锁盗窃机制", []),
    "overworld-town/skul-shops": ("D10", ["action", "watcher"], "购物中心夜间潜行破门盗窃与赃物变现", []),
    "overworld-town/special-alex": ("D12B", ["action", "watcher"], "艾利克斯（Alex）专属互动支线", ["D06"]),
    "overworld-town/special-avery": ("D12B", ["action", "watcher", "guard"], "艾弗里（Avery）全专属路线：约会、豪宅包养、派对、地牢、狐狸任务与摩天塔", ["D11", "D12A"]),
    "overworld-town/special-doren": ("D12B", ["action", "watcher"], "多伦（Doren）公寓拜访与专属互动", ["D08"]),
    "overworld-town/special-eden": ("D12B", ["action", "watcher"], "伊登（Eden）送礼与专属森林互动", ["D11"]),
    "overworld-town/special-internet": ("D07", ["action", "watcher"], "网络舆论与名声传播机制", ["D09", "D10"]),
    "overworld-town/special-kylar": ("D12B", ["action", "watcher", "guard"], "凯拉尔（Kylar）全专属路线：嫉妒管理、庄园秘史、劫持囚禁与节日事件", ["D11", "D12A"]),
    "overworld-town/special-leighton": ("D12B", ["action", "watcher"], "莱顿（Leighton）校长专属路线与勒索事件", ["D08"]),
    "overworld-town/special-nightmares": ("D04", ["action", "watcher", "guard"], "全 10 大睡眠噩梦与超自然梦境触发/屏蔽控制", ["D01"]),
    "overworld-town/special-robin": ("D12B", ["action", "watcher", "guard"], "罗宾（Robin）全专属路线：约会、女装、游戏机、摆摊、欠债营救与万圣节", ["D07", "D11", "D12A"]),
    "overworld-town/special-sam": ("D12B", ["action", "watcher"], "萨姆（Sam）咖啡馆主线与专属互动", ["D09"]),
    "overworld-town/special-sydney": ("D12B", ["action", "watcher", "guard"], "悉尼（Sydney）纯洁/堕落双轨路线、圣殿、情趣店与送礼", ["D03", "D08"]),
    "overworld-town/special-whitney": ("D12B", ["action", "watcher", "guard"], "惠特尼（Whitney）全专属路线：霸凌/支配度、公园/街道/家访与万圣节", ["D08", "D12A"]),
    "overworld-underground": ("D11", ["action", "watcher"], "地下大区总目录（地下矿洞、地下妓院、旧下水道、海滩洞穴与走私者）", ["D05", "D10", "D12B"]),
    "overworld-underground/loc-cave": ("D05", ["action", "watcher"], "海滩走私洞穴探索、藏宝图与埋藏宝藏", ["D10"]),
    "overworld-underground/loc-mines": ("D11", ["action", "watcher", "guard"], "地下矿洞奴役囚禁循环、矿洞迷宫、采矿、暴动与逃脱", ["D05"]),
    "overworld-underground/loc-sewers": ("D05", ["action", "watcher"], "旧下水道深层探索、摩根互动、古董收集与 U 盘任务", ["D10", "D12B"]),
    "overworld-underground/loc-underground": ("D11", ["action", "watcher", "guard"], "地下妓院囚禁循环、舞台演出与罗宾地下营救", ["D12B"]),
    "overworld-underground/special-smuggler": ("D10", ["action", "watcher"], "走私者定时货运追踪与四路线截获机制", []),
    "overworld-underground/special-wren": ("D12B", ["action", "watcher"], "伦恩（Wren）专属地下交易、纵火与板球任务线", ["D10"]),
    "special-dance": ("D09", ["action", "watcher"], "舞蹈表演核心交互与小费收益机制", ["D02"]),
    "special-exhibition": ("D02", ["action", "watcher", "guard"], "全镇日夜裸奔与高露出度挑战机制", ["D07"]),
    "special-fishing": ("D06", ["action", "watcher", "guard"], "垂钓小游戏引擎、14 种鱼类图鉴与鱼饵配置", []),
    "special-fishing/beach": ("D06", ["action", "watcher"], "海滩钓点鱼群、篝火烹饪与海滨钓客事件", []),
    "special-fishing/coast-path": ("D06", ["action", "watcher"], "海岸小径钓点鱼群与采集机制", []),
    "special-fishing/forest-lake": ("D06", ["action", "watcher"], "森林湖泊钓点鱼群与野兽遭遇机制", []),
    "special-fishing/moor": ("D06", ["action", "watcher"], "荒原钓点鱼群与狐狸/徒步者遭遇机制", []),
    "special-fishing/pier": ("D06", ["action", "watcher"], "栈桥钓点鱼群与钓客互动机制", []),
    "special-fishing/shared": ("D06", ["action", "watcher"], "全钓点共享鱼饵系统、海鸥与捞取衣物/杂物机制", []),
    "special-masturbation": ("D02", ["action", "watcher", "guard"], "自慰交互系统、观众机制与耳史莱姆强制控制", ["D04"]),
}

# File-level overrides (more specific than parent directory)
FILE_DOMAIN_OVERRIDES: dict[str, tuple[str, list[str], str, list[str]]] = {
    "01-config/start.twee": ("D01", ["action"], "角色开局设定与初始属性/背景特质配置", []),
    "03-JavaScript/bedroom-pills.js": ("D01", ["action", "watcher", "guard"], "卧室药丸（成长/抑制/睡眠等）库存、服用与药效管理", []),
    "03-JavaScript/clamp.js": ("D01", ["action", "guard"], "核心生理与心理数值边界约束逻辑", []),
    "03-JavaScript/ironman.js": ("D01", ["watcher"], "硬核铁人模式状态检测与存档保护机制", []),
    "03-JavaScript/player.js": ("D01", ["action", "watcher"], "角色生理基础状态、贞洁与体征辅助函数", ["D03"]),
    "03-JavaScript/skin.js": ("D03", ["action", "watcher"], "肤色晒黑层与 5 种晒痕追踪机制", ["D01"]),
    "03-JavaScript/beast-settings.js": ("D02", ["action", "watcher"], "野兽/魔物人遭遇性别与类型配置", []),
    "03-JavaScript/base-clothing.js": ("D03", ["action", "watcher", "guard"], "服装穿脱、耐久与湿透核心逻辑", []),
    "03-JavaScript/clothing-shop-v2.js": ("D03", ["action"], "新版服装商店选购与衣柜直发逻辑", []),
    "03-JavaScript/eyes-related.js": ("D03", ["action", "watcher"], "瞳色、美瞳与视觉外观配置", []),
    "03-JavaScript/furniture.js": ("D03", ["action", "watcher"], "卧室家具购买、解锁与布置管理", ["D07"]),
    "03-JavaScript/sexShopMenu.js": ("D03", ["action"], "情趣商店商品目录与购买逻辑", []),
    "03-JavaScript/sexToysInventory.js": ("D03", ["action", "watcher"], "随身与卧室情趣玩具库存管理", []),
    "03-JavaScript/sextoys.js": ("D03", ["action", "watcher"], "情趣玩具定义与使用属性数据", []),
    "03-JavaScript/transformations-state.js": ("D04", ["action", "watcher", "guard"], "8 条转化（猫/狼/牛/鹰/狐/天使/堕天使/恶魔）点数与阶段状态机", []),
    "03-JavaScript/transformations-ui.js": ("D04", ["action", "watcher"], "转化特质显示与隐藏控制", []),
    "03-JavaScript/firepit.js": ("D06", ["action", "watcher"], "野外篝火生火与篝火烹饪系统", []),
    "03-JavaScript/tending.js": ("D06", ["action", "watcher", "guard"], "种植地块生长、浇水、施肥与采收逻辑", []),
    "03-JavaScript/time-macros.js": ("D12A", ["action"], "时间推进与日程宏逻辑", []),
    "03-JavaScript/time.js": ("D12A", ["action", "watcher"], "游戏日历、季节、血月与学季时间引擎", ["D08"]),
    "03-JavaScript/named-npc.js": ("D12B", ["action", "watcher"], "32 位具名 NPC 属性接口（C.npc）与关系查询", []),
    "04-Variables/feats.js": ("D01", ["action", "watcher"], "全部 261 项激活成就数据定义（逐项详见 Source 4 feats）", []),
    "04-Variables/foodstuff.js": ("D06", ["action", "watcher"], "全部食材、种子与烹饪菜谱静态目录", []),
    "04-Variables/hair-defs.js": ("D03", ["action", "watcher"], "发型长度、刘海与发色定义数据", []),
    "04-Variables/hair-styles.twee": ("D03", ["action"], "发型切换与造型设置逻辑", []),
    "04-Variables/npcList.twee": ("D12B", ["action", "watcher"], "通用与持久化 NPC 槽位数据结构", ["D02"]),
    "04-Variables/npcNamed.twee": ("D12B", ["action", "watcher"], "32 位具名 NPC 初始属性、头衔、物种与贞洁初始化", []),
    "04-Variables/pregnancyVar.twee": ("D04", ["action", "watcher"], "妊娠统计、胎儿容器与育儿变量初始化", []),
    "04-Variables/presets.twee": ("D01", ["action"], "角色外观与初始状态模板预设", ["D03"]),
    "04-Variables/shop.js": ("D03", ["action", "watcher"], "全商店营业与商品库存配置", []),
    "04-Variables/tending-config.js": ("D06", ["action", "watcher"], "全植物/种子/肥料种植成长参数配置", []),
    "04-Variables/variables-start.twee": ("D01", ["action", "watcher"], "全局核心状态变量初始化（生理/经济/主线进度）", []),
    "04-Variables/variables-start2.twee": ("D01", ["action", "watcher"], "扩展状态变量与持久化 NPC 容器初始化", ["D12B"]),
    "04-Variables/variables-static.twee": ("D01", ["watcher"], "全游戏静态常量（32 具名 NPC、8 持久化 NPC、10 类犯罪等）", ["D10", "D12B"]),
    "base-clothing/danceWidgets.twee": ("D09", ["action"], "舞台舞蹈服装效果与演出交互逻辑", ["D03"]),
    "base-system/attitudes.twee": ("D02", ["action", "watcher"], "言行态度、顺从/反抗与战斗默认姿态设定", []),
    "base-system/bdsm.twee": ("D03", ["action", "watcher", "guard"], "限制装备（口球/眼罩/项圈/镣铐/捆绑）穿戴与解绑", ["D02"]),
    "base-system/bodywriting-objects.twee": ("D03", ["action", "watcher"], "身体涂鸦与永久纹身图案目录", []),
    "base-system/bodywriting.twee": ("D03", ["action", "watcher", "guard"], "身体涂鸦/纹身施加与清洗机制", []),
    "base-system/datetime-text.twee": ("D12A", ["watcher"], "季节、节假日与日历可读文本", []),
    "base-system/deviancy.twee": ("D02", ["action", "watcher"], "异种癖（Deviancy）等级与检定阈值", []),
    "base-system/exhibitionism.twee": ("D02", ["action", "watcher", "guard"], "露出癖（Exhibitionism）等级、解锁与街头检定", []),
    "base-system/fame.twee": ("D07", ["action", "watcher"], "12 大正面/负面全局声望与传播机制", ["D10"]),
    "base-system/kitchen.twee": ("D06", ["action", "watcher"], "厨房烹饪菜谱制作与食材消耗机制", []),
    "base-system/mirror.twee": ("D03", ["action", "watcher"], "镜子外观检查、美瞳/妆容与发型整理", []),
    "base-system/named-npcs.twee": ("D12B", ["action", "watcher"], "具名 NPC 关系增减、状态判定与召唤逻辑", []),
    "base-system/parasites.twee": ("D04", ["action", "watcher", "guard"], "体表寄生虫与耳史莱姆命令/堕落度系统", []),
    "base-system/persistent-npcs.twee": ("D12B", ["action", "watcher"], "持久化半具名 NPC 存取与属性维护", ["D11"]),
    "base-system/promiscuity.twee": ("D02", ["action", "watcher"], "淫乱度（Promiscuity）等级与检定阈值", []),
    "base-system/pubic-hair.twee": ("D03", ["action", "watcher"], "阴毛修剪与生长外观管理", []),
    "base-system/questmarkers.js": ("D12A", ["watcher"], "18 项限时任务提醒与日历排程提示（逐项详见 Source 2）", ["D08", "D10"]),
    "base-system/skill-difficulties.twee": ("D02", ["action", "watcher"], "全技能检定难度与成功率判定", []),
    "base-system/tending.twee": ("D06", ["action", "watcher", "guard"], "园艺种植交互面板、浇水与采收组件", []),
    "base-system/transformations.twee": ("D04", ["action", "watcher", "guard"], "8 条转化外观与每日转化事件触发机制", []),
    "base-system/overlays/social.twee": ("D12B", ["watcher"], "社交关系总览与 9 大阵营声望展示面板", ["D07"]),
    "base-system/overlays/traits.twee": ("D02", ["action", "watcher"], "特殊特质、战斗偏好与背景特质总览", ["D01"]),
    "flavour-text-generators/body-comments.twee": ("D03", ["watcher"], "外观体型、服装与晒痕路人评价触发条件", []),
    "flavour-text-generators/seasonal-events.twee": ("D12A", ["action", "watcher"], "季节氛围与节日环境触发机制", []),
    "overworld-forest/loc-cabin/christmas.twee": ("D12A", ["action"], "伊登小屋圣诞节专属剧情触发", ["D12B"]),
    "overworld-forest/loc-cabin/halloween.twee": ("D12A", ["action"], "伊登小屋万圣节专属剧情触发", ["D12B"]),
    "overworld-forest/loc-cabin/valentines.twee": ("D12A", ["action"], "伊登小屋情人节泡澡与送礼剧情触发", ["D12B"]),
    "overworld-forest/loc-forestshop/gifts.twee": ("D12B", ["action"], "格威兰送礼与好感提升捷径", ["D03"]),
    "overworld-forest/loc-forestshop/gwylan-events.twee": ("D12B", ["action", "watcher"], "格威兰专属剧情事件与思慕进度", ["D03"]),
    "overworld-forest/loc-forestshop/gwylan-functions.js": ("D12B", ["action", "watcher"], "格威兰状态判定与隐藏支线辅助函数", ["D03"]),
    "overworld-forest/loc-forestshop/gwylan-hypnosis.twee": ("D04", ["action", "watcher"], "格威兰催眠相关互动机制", ["D12B"]),
    "overworld-forest/loc-forestshop/gwylan-requests.twee": ("D12B", ["action", "watcher"], "格威兰物品/服装/食材/贞操带委托系统", ["D03"]),
    "overworld-forest/loc-forestshop/gwylan-ritual-beast.twee": ("D12B", ["action", "watcher"], "格威兰森林净化仪式（野兽线）与计时器", ["D04"]),
    "overworld-forest/loc-forestshop/gwylan-ritual-sex.twee": ("D12B", ["action", "watcher"], "格威兰深层森林亲密净化仪式（Wildsong）", ["D04"]),
    "overworld-forest/loc-lake/mason.twee": ("D12B", ["action", "watcher"], "梅森湖畔事件与泉水支线", ["D05", "D07"]),
    "overworld-forest/loc-lake/skating.twee": ("D12A", ["action", "watcher"], "冬日结冰湖面滑冰与落冰逃脱事件", ["D05"]),
    "overworld-forest/loc-wolfpack/gifts.twee": ("D12B", ["action"], "黑狼送礼与喜爱食物互动", ["D11"]),
    "overworld-forest/loc-wolfpack/halloween.twee": ("D12A", ["action"], "狼群万圣节湖畔受伤事件触发", ["D11", "D12B"]),
    "overworld-forest/loc-wolfpack/pregnancyEvents.twee": ("D04", ["action", "watcher"], "狼洞妊娠与产崽剧情触发", ["D11"]),
    "overworld-forest/loc-wolfpack/pupsden.twee": ("D04", ["action", "watcher"], "狼群幼崽洞穴照料与互动", ["D11"]),
    "overworld-plains/loc-bird/gifts.twee": ("D12B", ["action"], "巨鹰送礼与喜爱食物互动", ["D11"]),
    "overworld-plains/loc-farm/exhibitionism.twee": ("D02", ["action"], "农场裸露劳作与高露出度事件", ["D06"]),
    "overworld-plains/loc-farm/gifts.twee": ("D12B", ["action"], "艾利克斯送礼与喜爱食物互动", ["D06"]),
    "overworld-plains/loc-moor/abduction.twee": ("D11", ["action", "guard"], "荒原被劫持至畜牧场/巨鹰塔的触发与规避", ["D05"]),
    "overworld-town/loc-beach/phallus-project.twee": ("D08", ["action", "watcher"], "海滩科学课题测量进度推进", ["D05"]),
    "overworld-town/loc-beach/tanning.twee": ("D03", ["action", "watcher"], "海滩日光浴与 5 层晒痕达成控制", ["D05"]),
    "overworld-town/loc-bus/thug.twee": ("D10", ["action", "guard"], "贝利打手公交截击触发与怒火控制", ["D07"]),
    "overworld-town/loc-compound/wraith.twee": ("D04", ["action"], "麋鹿街基地象牙怨灵遭遇事件", ["D10", "D11"]),
    "overworld-town/loc-danube-homes/skulduggery.twee": ("D10", ["action"], "多瑙河街豪宅撬锁潜行窃盗", ["D08"]),
    "overworld-town/loc-danube-homes/work.twee": ("D09", ["action"], "多瑙河街豪宅家教/庭院兼职打工", ["D08"]),
    "overworld-town/loc-docks/skulduggery.twee": ("D10", ["action", "watcher"], "码头夜间偷盗金条任务线", ["D09"]),
    "overworld-town/loc-domus-homes/demon.twee": ("D04", ["action"], "多姆斯街恶魔猎食与行善成就事件", ["D09"]),
    "overworld-town/loc-domus-homes/skulduggery.twee": ("D10", ["action"], "多姆斯街住宅夜间潜行窃盗", ["D09"]),
    "overworld-town/loc-flats/skulduggery.twee": ("D10", ["action"], "巴布街公寓入室盗窃与安保逃脱", ["D07"]),
    "overworld-town/loc-flats/work.twee": ("D09", ["action"], "巴布街公寓家政兼职打工", ["D07"]),
    "overworld-town/loc-home/christmas.twee": ("D12A", ["action", "watcher"], "孤儿院圣诞节买礼/包礼/派发全流程", ["D07", "D12B"]),
    "overworld-town/loc-home/mirror.twee": ("D03", ["action"], "卧室镜子与造型快捷入口", ["D07"]),
    "overworld-town/loc-home/pills.twee": ("D01", ["action", "watcher"], "卧室药丸购买、吞服与效果状态管理", ["D07"]),
    "overworld-town/loc-home/ward.twee": ("D05", ["action", "watcher"], "流血病房（Bleeding Ward）画作探索剧情", ["D07"]),
    "overworld-town/loc-hospital/abduction.twee": ("D11", ["action", "guard"], "医院转送疯人院触发与防转送护栏", ["D01"]),
    "overworld-town/loc-hospital/famequest.twee": ("D10", ["action"], "Mickey 名声任务：窃取医院门禁卡", ["D01"]),
    "overworld-town/loc-hospital/parasite-removal.twee": ("D04", ["action", "guard"], "医院寄生虫与耳史莱姆清除手术", ["D01"]),
    "overworld-town/loc-park/robin.twee": ("D12B", ["action", "watcher"], "罗宾公园柠檬水/热可可摆摊与雪球大战", ["D07", "D12A"]),
    "overworld-town/loc-park/science-project.twee": ("D08", ["action", "watcher"], "公园白色地衣科学课题采样", ["D07"]),
    "overworld-town/loc-photography/famequest.twee": ("D10", ["action"], "Mickey 名声任务：潜入尼基工作室取回照片", ["D09"]),
    "overworld-town/loc-school/classes/earslime-events.twee": ("D04", ["action", "guard"], "课堂耳史莱姆指令触发与应对", ["D08"]),
    "overworld-town/loc-shop/stolenClothes.twee": ("D10", ["action"], "盗窃服装销赃与失窃服装恢复", ["D03"]),
    "overworld-town/loc-shop/supermarket.twee": ("D06", ["action", "watcher"], "超市食材与烹饪原料采购", ["D03"]),
    "overworld-town/loc-street/bondage-events.twee": ("D03", ["action", "guard"], "街头束缚态专属遭遇与解绑捷径", ["D07"]),
    "overworld-town/loc-street/bondage-widgets.twee": ("D03", ["action"], "街头束缚装态判定组件", ["D07"]),
    "overworld-town/loc-street/bondage.twee": ("D03", ["action"], "街头束缚行动与脱身逻辑", ["D07"]),
    "overworld-town/loc-street/exposed-widgets.twee": ("D02", ["action", "guard"], "街头露出度检定与遮蔽判定", ["D07"]),
    "overworld-town/loc-street/exposed.twee": ("D02", ["action"], "街头裸奔与紧急躲藏事件", ["D07"]),
    "overworld-town/loc-temple/bailey.twee": ("D10", ["action", "guard"], "圣殿贝利讨债冲突事件", ["D08"]),
    "overworld-town/special-avery/dungeon.twee": ("D11", ["action", "watcher"], "艾弗里豪宅地下室囚禁与反制绑定剧情", ["D12B"]),
    "overworld-town/special-avery/valentines.twee": ("D12A", ["action"], "艾弗里情人节顶级餐厅约会事件", ["D12B"]),
    "overworld-town/special-kylar/abduction.twee": ("D11", ["action", "guard"], "凯拉尔绑架囚禁起始与逃脱路线", ["D12B"]),
    "overworld-town/special-kylar/abduction_events.twee": ("D11", ["action"], "凯拉尔地下室囚禁分支事件", ["D12B"]),
    "overworld-town/special-kylar/christmas.twee": ("D12A", ["action"], "凯拉尔圣诞节专属事件", ["D12B"]),
    "overworld-town/special-kylar/halloween.twee": ("D12A", ["action"], "凯拉尔万圣节公园约会事件", ["D12B"]),
    "overworld-town/special-robin/halloween.twee": ("D12A", ["action"], "罗宾万圣节不给糖就捣蛋事件", ["D12B"]),
    "overworld-town/special-whitney/halloween.twee": ("D12A", ["action"], "惠特尼万圣节多姆斯街事件", ["D12B"]),
    "special-masturbation/slime-control.js": ("D04", ["action", "guard"], "耳史莱姆自慰强制控制与脱控逻辑", ["D02"]),
}


def _classify_game_dir(rel_path: str, file_count: int) -> dict[str, Any]:
    asset_id = f"s1:dir:{rel_path}"
    extra = {"path": rel_path, "fileCount": file_count}
    if rel_path in EXCLUDED_EXACT_DIRS:
        cat, reason = EXCLUDED_EXACT_DIRS[rel_path]
        return _excluded_entry(asset_id=asset_id, source="game_files", sub_source="directory", category=cat, reason=reason, extra=extra)
    for prefix, cat, reason in EXCLUDED_DIR_PREFIXES:
        if rel_path == prefix or rel_path.startswith(prefix + "/"):
            return _excluded_entry(asset_id=asset_id, source="game_files", sub_source="directory", category=cat, reason=reason, extra=extra)
    if rel_path in DIR_DOMAIN_MAP:
        dom, kinds, summary, sec = DIR_DOMAIN_MAP[rel_path]
        return _mapped_entry(asset_id=asset_id, source="game_files", sub_source="directory", domain_id=dom, kinds=kinds, summary=summary, secondary_domains=sec, extra=extra)
    raise ValueError(f"Unclassified game directory: {rel_path}")


def _classify_game_file(rel_path: str) -> dict[str, Any]:
    asset_id = f"s1:file:{rel_path}"
    ext = Path(rel_path).suffix or "(none)"
    extra = {"path": rel_path, "extension": ext}
    if rel_path in EXCLUDED_EXACT_FILES:
        cat, reason = EXCLUDED_EXACT_FILES[rel_path]
        return _excluded_entry(asset_id=asset_id, source="game_files", sub_source="file", category=cat, reason=reason, extra=extra)
    for prefix, cat, reason in EXCLUDED_DIR_PREFIXES:
        if rel_path.startswith(prefix + "/"):
            return _excluded_entry(asset_id=asset_id, source="game_files", sub_source="file", category=cat, reason=reason, extra=extra)
    if rel_path in FILE_DOMAIN_OVERRIDES:
        dom, kinds, summary, sec = FILE_DOMAIN_OVERRIDES[rel_path]
        return _mapped_entry(asset_id=asset_id, source="game_files", sub_source="file", domain_id=dom, kinds=kinds, summary=summary, secondary_domains=sec, extra=extra)
    # Fall back to most specific owning directory
    parent = Path(rel_path).parent.as_posix()
    while parent and parent != ".":
        if parent in DIR_DOMAIN_MAP:
            dom, kinds, summary, sec = DIR_DOMAIN_MAP[parent]
            file_summary = f"{summary} — 源码文件 {rel_path}"
            return _mapped_entry(asset_id=asset_id, source="game_files", sub_source="file", domain_id=dom, kinds=kinds, summary=file_summary, secondary_domains=sec, extra=extra)
        parent = Path(parent).parent.as_posix()
    raise ValueError(f"Unclassified game file: {rel_path}")


def scan_source1_game_files(dol_root: Path) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    game_dir = dol_root / "game"
    if not game_dir.is_dir():
        raise FileNotFoundError(f"Missing DoL game/ directory under {dol_root}")
    directories: list[dict[str, Any]] = []
    files: list[dict[str, Any]] = []
    for root, dnames, fnames in os.walk(game_dir):
        dnames.sort()
        fnames.sort()
        rel_root = Path(root).relative_to(game_dir)
        if str(rel_root) != ".":
            directories.append(_classify_game_dir(rel_root.as_posix(), len(fnames)))
        for fn in fnames:
            rel_file = (rel_root / fn).as_posix() if str(rel_root) != "." else fn
            files.append(_classify_game_file(rel_file))
    directories.sort(key=lambda x: x["path"])
    files.sort(key=lambda x: x["path"])
    return directories, files


# =============================================================================
# Source 2: journal.twee & questmarkers.js
# =============================================================================

CORE_JOURNAL_SECTIONS = {
    "Time-Sensitive",
    "Reminders",
    "Inventory",
    "Gardens",
    "Collectibles",
}

JOURNAL_SECTION_MAP: dict[str, tuple[str, list[str], str, list[str]]] = {
    "Hopeless Cycle": ("D05", ["action", "watcher"], "《无望循环》画作血月倒计时、牢房事件与挑战进度监控", ["D11"]),
    "Time-Sensitive": ("D01", ["watcher", "guard"], "限时日志主区块：贝利房租/没收/打手、伊登返屋期限、约会、社区劳动、走私、圣殿考试与借书到期", ["D07", "D08", "D10", "D12B"]),
    "Reminders": ("D07", ["watcher"], "待办提醒主区块：圣殿长矛、码头/妓院/咖啡馆/情趣店/农场基建、Mickey 13 项名声任务、耳史莱姆指令与博物馆待鉴定项", ["D04", "D05", "D06", "D08", "D09", "D10", "D12B"]),
    "Fishing": ("D06", ["action", "watcher"], "渔具店每日鲜鱼悬赏任务监控与交付进度", []),
    "Holidays": ("D12A", ["action", "watcher"], "情人节、万圣节、圣诞节三大节日安排与角色互动提醒", ["D12B"]),
    "Avery's Demands": ("D12B", ["action", "watcher", "guard"], "艾弗里豪宅每日晚餐菜谱、着装仪态、清洁度、周日派对与棕狐秘密任务监控", ["D06", "D11"]),
    "Investigate the forest altar.": ("D12B", ["action", "watcher"], "凯拉尔森林祭坛调查链（图书馆进度、圣殿残页、庄园录像带）", ["D08", "D11"]),
    "Science Fair": ("D08", ["action", "watcher"], "科学竞赛倒计时与三大课题（地衣/蘑菇/海滩测量）胜率监控", ["D05"]),
    "Maths Competition": ("D08", ["action", "watcher"], "数学竞赛倒计时、解题胜率、灵感与兴奋剂进度监控", []),
    "English Play": ("D08", ["action", "watcher"], "英语舞台剧倒计时、角色排练（凯拉尔/悉尼）与准备度监控", ["D12B"]),
    "Inventory": ("D01", ["action", "watcher"], "随身物品总览（古董/赃物/催情药/潜伏者/偷来内裤/鲨鱼牙/肥料/农产品）", ["D05", "D06", "D10", "D11"]),
    "Gardens": ("D06", ["action", "watcher", "guard"], "五大种植园（孤儿院/农场/狼洞/伊登/疯人院）地块缺水与成熟采收监控", ["D07", "D11"]),
    "Collectibles": ("D05", ["action", "watcher"], "全收集图鉴区块：67 古董与双画作、全种子图鉴、全烹饪菜谱、全 14 种垂钓图鉴", ["D06"]),
}

QUESTMARKER_MAP: dict[str, tuple[str, list[str], str, list[str]]] = {
    "school day": ("D08", ["watcher", "guard"], "上学日课程提醒（8:00-14:00）与逃课防违纪守护", []),
    "tomorrow": ("D08", ["watcher"], "次日上学日程提醒", []),
    "no school": ("D08", ["watcher"], "次日无课自由日程提醒（默认兜底项）", []),
    "avery date": ("D12B", ["action", "watcher"], "周六晚 20:00 艾弗里约会定时提醒与前置直达", []),
    "avery valentines date": ("D12B", ["action", "watcher"], "2 月 14 日艾弗里情人节专属约会提醒", ["D12A"]),
    "community service": ("D10", ["action", "watcher", "guard"], "警局每日社区劳动（6:00-20:00）定时提醒与清零捷径", []),
    "harper appointment": ("D01", ["action", "watcher"], "周五哈珀医生医院预约定时提醒", ["D12B"]),
    "brothel show": ("D09", ["action", "watcher"], "周五妓院舞台演出定时提醒", []),
    "escort job": ("D09", ["action", "watcher"], "妓院预约伴游任务准点提醒与管理", []),
    "wren heist": ("D10", ["action", "watcher"], "晚 19:00-21:00 多瑙河街伦恩劫案集合提醒", ["D12B"]),
    "smugglers": ("D10", ["action", "watcher"], "晚 21:00-24:00 走私者秘密货运截获窗口提醒", []),
    "remy attacc": ("D06", ["action", "watcher", "guard"], "晚 21:00-24:00 雷米袭击农场预警与防御准备", ["D10"]),
    "adult shop help": ("D03", ["action", "watcher"], "周五 16:00-19:00 麋鹿街情趣店翻新协助悉尼提醒", ["D12B"]),
    "science fair": ("D08", ["action", "watcher"], "科学竞赛当日（9:00-18:00）克里夫街参展提醒", []),
    "science fair tomorrow": ("D08", ["watcher"], "科学竞赛次日预告提醒", []),
    "maths competition": ("D08", ["action", "watcher"], "数学竞赛当日（9:00-18:00）克里夫街参赛提醒", []),
    "maths competition tomorrow": ("D08", ["watcher"], "数学竞赛次日预告提醒", []),
    "english play": ("D08", ["action", "watcher"], "英语舞台剧当日（17:00-21:00）演出提醒", []),
    "english play tomorrow": ("D08", ["watcher"], "英语舞台剧次日预告提醒", []),
}


def scan_source2_journal_and_quests(dol_root: Path) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    journal_path = dol_root / "game/base-system/overlays/journal.twee"
    quest_path = dol_root / "game/base-system/questmarkers.js"
    journal_src = journal_path.read_text(encoding="utf-8")
    quest_src = quest_path.read_text(encoding="utf-8")

    # Extract all <h1> sections inside <<widget "journal">> ... <</widget>>
    m_widget = re.search(r'<<widget "journal">>(.*?)<</widget>>', journal_src, re.S)
    if not m_widget:
        raise ValueError("Could not locate <<widget \"journal\">> in journal.twee")
    widget_start_line = journal_src[: m_widget.start(1)].count("\n") + 1
    widget_body = m_widget.group(1)

    journal_sections: list[dict[str, Any]] = []
    for m in re.finditer(r"<h1[^>]*>(.*?)</h1>", widget_body, re.S):
        title = re.sub(r"<[^>]+>", "", m.group(1)).strip()
        line_no = widget_start_line + widget_body[: m.start()].count("\n")
        if title not in JOURNAL_SECTION_MAP:
            raise ValueError(f"Unclassified journal section: {title!r}")
        dom, kinds, summary, sec = JOURNAL_SECTION_MAP[title]
        group = "core" if title in CORE_JOURNAL_SECTIONS else "situational"
        journal_sections.append(
            _mapped_entry(
                asset_id=f"s2:journal:{_slugify(title)}",
                source="journal_and_quests",
                sub_source="journal_section",
                domain_id=dom,
                kinds=kinds,
                summary=summary,
                secondary_domains=sec,
                extra={
                    "title": title,
                    "sectionGroup": group,
                    "sourceLine": line_no,
                },
            )
        )

    # Extract all objects from `const events = [ ... ];` in questmarkers.js
    m_ev = re.search(r"\bconst\s+events\s*=\s*\[", quest_src)
    if not m_ev:
        raise ValueError("Could not locate `const events = [` in questmarkers.js")
    arr_start = m_ev.end() - 1
    arr_end = _find_matching_delim(quest_src, arr_start, "[", "]")
    raw_items = _split_top_level_elements(quest_src[arr_start + 1 : arr_end])

    quest_reminders: list[dict[str, Any]] = []
    for chunk in raw_items:
        clean = _strip_js_comments(chunk).strip()
        if not clean.startswith("{"):
            continue
        m_name = re.search(r'\bname\s*:\s*("([^"]+)"|\'([^\']+)\')', clean)
        if not m_name:
            raise ValueError(f"Quest marker missing name: {clean[:80]}")
        name = m_name.group(2) if m_name.group(2) is not None else m_name.group(3)
        if name not in QUESTMARKER_MAP:
            raise ValueError(f"Unclassified questmarker event: {name!r}")
        m_prio = re.search(r"\bpriority\s*:\s*(\d+)", clean)
        m_sh = re.search(r"\bstarthour\s*:\s*(\d+)", clean)
        m_eh = re.search(r"\bendhour\s*:\s*(\d+)", clean)
        priority = int(m_prio.group(1)) if m_prio else 1
        start_hour = int(m_sh.group(1)) if m_sh else None
        end_hour = int(m_eh.group(1)) if m_eh else None
        is_fallback = priority == 0
        dom, kinds, summary, sec = QUESTMARKER_MAP[name]
        quest_reminders.append(
            _mapped_entry(
                asset_id=f"s2:quest:{_slugify(name)}",
                source="journal_and_quests",
                sub_source="quest_reminder",
                domain_id=dom,
                kinds=kinds,
                summary=summary,
                secondary_domains=sec,
                extra={
                    "name": name,
                    "priority": priority,
                    "startHour": start_hour,
                    "endHour": end_hour,
                    "isFallback": is_fallback,
                },
            )
        )

    return journal_sections, quest_reminders


# =============================================================================
# Source 3: debug-menu.js (356 links) & cheats.twee (incl. 9 regional reputations)
# =============================================================================

EXCLUDED_DEBUG_LABELS: dict[str, tuple[str, str]] = {
    "Test": ("dev_debug_plumbing", "Official developer sandbox test passage shortcut."),
    "Foodstuff Prop Debug": ("rendering_plumbing", "Developer foodstuff canvas prop visual debug view."),
    "Caught Fish Prop Debug": ("rendering_plumbing", "Developer caught-fish canvas prop visual debug view."),
    "CanvasModel Example": ("rendering_plumbing", "Developer CanvasModel sprite layer test passage."),
    "Replay current passage with new RNG": ("dev_debug_plumbing", "Developer engine PRNG seed re-roll test button."),
    "RNG reroll x1": ("dev_debug_plumbing", "Developer engine PRNG step advance helper."),
    "RNG reroll x3": ("dev_debug_plumbing", "Developer engine PRNG step advance helper."),
    "RNG reroll x5": ("dev_debug_plumbing", "Developer engine PRNG step advance helper."),
    "Testing Room": ("dev_debug_plumbing", "Official developer Testing Room passage."),
    "Toggle Weather Band Bounds": ("rendering_plumbing", "Developer weather canvas debug overlay bounds toggle."),
    "Sky Testing": ("rendering_plumbing", "Developer sky canvas visual test passage."),
    "Basic NPC Compression Test": ("dev_debug_plumbing", "Developer NPC save-compression benchmark utility."),
    "Enable Debug Lines": ("dev_debug_plumbing", "Developer passage debug outline flag toggle."),
    "Disable Debug Lines": ("dev_debug_plumbing", "Developer passage debug outline flag toggle."),
    "statDisplay test": ("dev_debug_plumbing", "Developer statDisplay widget unit test passage."),
    "Test NPC Insertion": ("dev_debug_plumbing", "Developer NPC insertion assertion test passage."),
    "Time Test": ("dev_debug_plumbing", "Developer timeDistortion engine test passage."),
}


def _clean_debug_label(raw: str) -> str:
    s = raw.strip()
    m = re.match(r"^\(\s*\)\s*=>\s*(`[^`]*`|\"[^\"]*\"|'[^']*')$", s)
    if m:
        s = _unquote_js_literal(m.group(1))
    else:
        s = _unquote_js_literal(s)
    return re.sub(r"\s+", " ", s).strip()


def _classify_debug_entry(tab: str, index: int, label: str, target: str, widgets_text: str) -> dict[str, Any]:
    slug = _slugify(label)[:48]
    asset_id = f"s3:debug:{tab}:{index}:{slug}"
    extra = {
        "menuTab": tab,
        "index": index,
        "label": label,
        "targetPassage": target,
        "widgetsSummary": widgets_text[:180],
    }

    if label in EXCLUDED_DEBUG_LABELS:
        cat, reason = EXCLUDED_DEBUG_LABELS[label]
        return _excluded_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", category=cat, reason=reason, extra=extra)
    if re.fullmatch(r"RNG \d+", label):
        return _excluded_entry(
            asset_id=asset_id,
            source="debug_and_cheats",
            sub_source="debug_menu",
            category="dev_debug_plumbing",
            reason="Developer engine fixed PRNG value test button ($rng debug override).",
            extra=extra,
        )

    # Classify strictly on label + targetPassage so side-effect macros (<<pass ...>>, <<imprison_*>>) never misroute!
    lbl = label.lower()
    tgt = "" if target == "<stayOnPassage>" else target.lower()
    head = f"{lbl} {tgt}".strip()

    # Exact / high-specificity rules
    if lbl in ("unlock all pills", "earn all feats", "home", "hospital", "ambulance rescue wakeup", "goo me", "goo me small", "timer down", "virginity show test"):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D01", kinds=["action", "watcher"], summary=f"调试入口「{label}」：核心生理状态、体液、卧室药丸、急救或基础功能捷径", extra=extra)
    if lbl in ("all fame up", "fame sex up"):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D07", kinds=["action", "watcher"], summary=f"调试入口「{label}」：全局声望数值调整", secondary_domains=["D10"], extra=extra)
    if lbl in ("all skills", "all skills super", "super debug character"):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D02", kinds=["action", "watcher"], summary=f"调试入口「{label}」：全技能与调试角色属性快速拉满", secondary_domains=["D01", "D08"], extra=extra)
    if lbl in ("undertemp off", "spring", "summer", "autumn", "winter", "halloween", "full winter", "christmas", "blood moon", "month is october", "month") or lbl.startswith("pass "):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D12A", kinds=["action", "watcher"], summary=f"调试入口「{label}」：时间推进、季节温度、血月或节日直达", extra=extra)
    if lbl.startswith("fish:") or any(k in head for k in ["fishing", "bait shop", "learn all recipes", "foodstuff", "unlock all seeds", "stall rent", "farmlands"]):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D06", kinds=["action", "watcher"], summary=f"调试入口「{label}」：种植、烹饪食材、垂钓图鉴或农牧摆摊机制捷径", extra=extra)
    if any(k in head for k in ["bleeding ward", "hopeless cycle", "museum", "beach cave", "deep forest"]) or lbl == "sea":
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D05", kinds=["action"], summary=f"调试入口「{label}」：博物馆画作、遗迹或冷门地图探索捷径", extra=extra)
    if lbl in ("horse", "pig", "boar", "dog", "fox", "bear", "creature", "wolf", "dolphin", "lizard") or "beast" in lbl:
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D02", kinds=["action", "watcher"], summary=f"调试入口「{label}」：野兽/魔物遭遇与物种切换控制", extra=extra)
    if "pillory" in head or re.search(r"\b(?:crime|estate|rent|thug)\b", head) or any(k in head for k in ["bailey selling", "bailey test", "street police"]):
        sec = ["D12B"] if any(k in head for k in ["robin", "whitney", "leighton", "bailey"]) else []
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D10", kinds=["action", "watcher", "guard"], summary=f"调试入口「{label}」：犯罪通缉、示众枷锁、贝利房租/打手或黑道庄园机制", secondary_domains=sec, extra=extra)
    if any(k in head for k in ["pregnan", "fertilise", "parasite", "impregnate", "mother trait", "wraith", "possessed", "hypnotist", "plantperson", "demon encounter", "cat up", "cat build", "cat off", "wolf off", "wolf up", "wolf build", "fox sake", "fox yourself", "fox build", "cow build", "angel build", "demon build", "schism"]):
        sec = ["D11"] if any(k in head for k in ["wraith", "schism"]) else (["D12B"] if any(k in head for k in ["robin", "whitney"]) else [])
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D04", kinds=["action", "watcher", "guard"], summary=f"调试入口「{label}」：转化、妊娠育儿、寄生虫或超自然机制捷径", secondary_domains=sec, extra=extra)
    if any(k in head for k in ["asylum", "prison", "livestock", "remy's farm", "underground brothel", "underground farm", "captured by eden", "eden start", "great hawk", "wolf pack", "imprison me with robin", "kylar basement"]):
        sec = ["D12B"] if any(k in head for k in ["robin", "eden", "kylar", "hawk", "wolf"]) else []
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D11", kinds=["action", "watcher"], summary=f"调试入口「{label}」：囚禁循环、抓捕入口或异境事件捷径", secondary_domains=sec, extra=extra)
    if any(k in head for k in ["school", "leighton", "science class", "history class", "pussy inspection", "penis inspection", "breast inspection", "delinquency", "detention", "temple", "raul and janet", "olive book", "hole in wall", "bully timer"]):
        sec = ["D12B"] if "leighton" in head else []
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D08", kinds=["action", "watcher"], summary=f"调试入口「{label}」：校园课程/检查/图书事件或圣殿机制捷径", secondary_domains=sec, extra=extra)
    if any(k in head for k in ["brothel", "strip club", "work as a dancer", "pub whore", "briar pay"]):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D09", kinds=["action", "watcher"], summary=f"调试入口「{label}」：职业打工与娱乐场所机制捷径", extra=extra)
    if any(k in head for k in ["avery", "robin", "whitney", "kylar", "black wolf", "unlock all love interests", "harper appointment"]):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D12B", kinds=["action", "watcher"], summary=f"调试入口「{label}」：具名 NPC 关系、情绪或专属事件前置", extra=extra)
    if any(k in head for k in ["wardrobe", "strip", "wear ", "clothing", "clothes", "forest shop", "sex shop", "sextoys", "strapon", "chastity", "collar", "bind", "unbind", "hair", "fringe", "breasts", "butt", "penis", "balls", "towel", "swimsuit", "swimming outfit", "drench", "soak"]):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D03", kinds=["action", "watcher", "guard"], summary=f"调试入口「{label}」：服装耐久/湿透、外观体型、商店、情趣玩具或限制装备控制", extra=extra)
    if any(k in head for k in ["enemy", "punch", "stroke", "scream", "finish var", "rape", "consensual", "roll over", "vore", "swarm", "machine", "struggle", "stalk", "monster", "cow test", "tentacle", "eels", "fish", "snakes", "spiders", "slimes", "maggots", "worms", "choke", "dp test", "gang", "sex me", "parade", "train", "allure", "alluring", "hide", "lewd", "exhibitionism", "promiscuity", "deviancy", "seduction", "skulduggery", "swimming", "submission", "defiance", "sex statistics", "npc[0]", "npc role", "end event", "alley dog", "make creature"]):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D02", kinds=["action", "watcher", "guard"], summary=f"调试入口「{label}」：战斗/虫群/机械/吞噬/尾随/技能/性向与态度控制", extra=extra)
    if any(k in head for k in ["pain", "stress", "trauma", "arousal", "booze", "drugged", "hallucinogen", "wash", "beauty", "physique", "awareness", "purity", "money", "spray"]):
        return _mapped_entry(asset_id=asset_id, source="debug_and_cheats", sub_source="debug_menu", domain_id="D01", kinds=["action", "watcher", "guard"], summary=f"调试入口「{label}」：核心生理数值、日常恢复、金钱或喷雾控制", extra=extra)

    raise ValueError(f"Unclassified debug-menu entry: {tab}[{index}] {label!r} -> {target!r}")


def _extract_debug_menu_entries(dol_root: Path) -> list[dict[str, Any]]:
    dbg_path = dol_root / "game/03-JavaScript/debug-menu.js"
    src = dbg_path.read_text(encoding="utf-8")
    m = re.search(r"setup\.debugMenu\.eventList\s*=\s*\{", src)
    if not m:
        raise ValueError("Could not locate setup.debugMenu.eventList in debug-menu.js")
    obj_start = m.end() - 1
    obj_end = _find_matching_delim(src, obj_start, "{", "}")
    tabs = _parse_top_level_object_entries(src[obj_start + 1 : obj_end])

    entries: list[dict[str, Any]] = []
    for tab_name, arr_body in tabs:
        raw_elems = _split_top_level_elements(arr_body)
        for idx, chunk in enumerate(raw_elems):
            clean = _strip_js_comments(chunk).strip()
            if not clean.startswith("{"):
                continue
            # Check whether this object has a `link:` property (skip `text_only` dividers)
            inner_end = _find_matching_delim(clean, 0, "{", "}")
            props = dict(_parse_top_level_object_entries(clean[1:inner_end]))
            if "link" not in props:
                continue
            link_parts = _split_top_level_elements(props["link"])
            label_raw = link_parts[0] if link_parts else ""
            target_raw = link_parts[1] if len(link_parts) > 1 else ""
            label = _clean_debug_label(label_raw)
            if target_raw.strip() == "stayOnPassageFn":
                target = "<stayOnPassage>"
            else:
                target = _unquote_js_literal(target_raw)
            widgets_text = ""
            if "widgets" in props:
                w_parts = [_unquote_js_literal(w) for w in _split_top_level_elements(props["widgets"])]
                widgets_text = " ".join(w.strip() for w in w_parts if w.strip())
            entries.append(_classify_debug_entry(tab_name, idx, label, target, widgets_text))
    return entries


# Canonical official cheat sections extracted & verified against cheats.twee
CHEAT_SECTION_SPECS: list[dict[str, Any]] = [
    # Tab 1: cheats-characterStats
    {"tab": "cheats-characterStats", "section": "Player", "sub": "Miscellaneous", "marker": "Miscellaneous", "domain": "D01", "kinds": ["action", "watcher"], "summary": "金钱、监狱牙齿、无限防狼喷雾与调试信息素开关", "secondary": ["D11"]},
    {"tab": "cheats-characterStats", "section": "Player", "sub": "Body", "marker": "Body", "domain": "D03", "kinds": ["action", "watcher"], "summary": "生殖器、体型外观、身高、身材、面容风格与仪态调节", "secondary": ["D01"]},
    {"tab": "cheats-characterStats", "section": "Player", "sub": "Virginity", "marker": "Virginity", "domain": "D01", "kinds": ["action", "watcher"], "summary": "全维度贞洁（阴道/阴茎/后庭/口部/牵手/初吻/圣殿誓约）恢复与设置", "secondary": ["D08"]},
    {"tab": "cheats-characterStats", "section": "Player", "sub": "State", "marker": "State", "domain": "D01", "kinds": ["action", "watcher", "guard"], "summary": "核心状态（疼痛/情欲/疲劳/压力/创伤/控制/醉酒/药物/致幻）一键恢复与守护", "secondary": []},
    {"tab": "cheats-characterStats", "section": "Player", "sub": "Fluids & Lactating", "marker": "Fluids:", "domain": "D01", "kinds": ["action", "watcher"], "summary": "乳汁/精液容量、当前量与泌乳开关控制", "secondary": ["D04"]},
    {"tab": "cheats-characterStats", "section": "Clothes", "sub": "Integrity, Wetness & Special Unlock", "marker": "Clothes", "domain": "D03", "kinds": ["action", "watcher", "guard"], "summary": "全槽位服装耐久/湿透、自动修复、烘干与特殊服装全解锁", "secondary": []},
    {"tab": "cheats-characterStats", "section": "Clothes", "sub": "Bindings", "marker": "Bindings:", "domain": "D03", "kinds": ["action", "guard"], "summary": "口球、眼罩、双臂捆绑与脚镣穿戴/一键全解绑", "secondary": ["D02"]},
    {"tab": "cheats-characterStats", "section": "Characteristics", "sub": "Core Characteristics", "marker": "Core Characteristics", "domain": "D01", "kinds": ["action", "watcher"], "summary": "核心特性（纯洁/魅力/体格/意志/意识/淫乱/露出/异种癖/耳史莱姆堕落）", "secondary": ["D02", "D04"]},
    {"tab": "cheats-characterStats", "section": "Characteristics", "sub": "Secondary Characteristics", "marker": "Secondary Characteristics", "domain": "D02", "kinds": ["action", "watcher"], "summary": "言行态度、顺从度、受虐/施虐度与圣殿恩典调节", "secondary": ["D08"]},
    {"tab": "cheats-characterStats", "section": "Characteristics", "sub": "Core Skills", "marker": "Core Skills", "domain": "D02", "kinds": ["action", "watcher"], "summary": "诡术、舞蹈、游泳、运动、园艺与家政六大核心技能调节", "secondary": ["D06", "D09"]},
    {"tab": "cheats-characterStats", "section": "Characteristics", "sub": "School Skills", "marker": "School Skills", "domain": "D08", "kinds": ["action", "watcher"], "summary": "英语、数学、科学、历史四门校园学科技能调节", "secondary": []},
    {"tab": "cheats-characterStats", "section": "Characteristics", "sub": "Sex Skills", "marker": "Sex Skills", "domain": "D02", "kinds": ["action", "watcher"], "summary": "诱惑与全 9 项身体部位性技巧调节", "secondary": []},
    {"tab": "cheats-characterStats", "section": "Characteristics", "sub": "Traits", "marker": "Traits", "domain": "D02", "kinds": ["action", "watcher", "guard"], "summary": "全特殊特质（高潮成瘾/精液容器/玩物/异种/吞噬/母乳/好色/窒息等）开关", "secondary": ["D01"]},
    {"tab": "cheats-characterStats", "section": "Fame", "sub": "Negative Fame", "marker": "Negative Fame", "domain": "D07", "kinds": ["action", "watcher", "guard"], "summary": "7 类负面声望（性爱/卖淫/强暴/兽交/怀孕/致孕/露出）清零与设定", "secondary": ["D10"]},
    {"tab": "cheats-characterStats", "section": "Fame", "sub": "Positive Fame", "marker": "Positive Fame", "domain": "D07", "kinds": ["action", "watcher"], "summary": "5 类正面声望（战斗/善良/商业/社交/模特）调整与监控", "secondary": ["D09"]},
    {"tab": "cheats-characterStats", "section": "Fame", "sub": "Crime & Crime Events", "marker": "Crime", "domain": "D10", "kinds": ["action", "watcher", "guard"], "summary": "10 类通缉犯罪值清零与警局通缉事件管理", "secondary": []},
    # Tab 2: cheats-characterVisual
    {"tab": "cheats-characterVisual", "section": "Visual", "sub": "Hair, Eyes, Freckles & Body Sizes", "marker": "Hair Length", "domain": "D03", "kinds": ["action", "watcher"], "summary": "发长/染发/瞳色/雀斑/胸臀阴茎尺寸与部位敏感度调节", "secondary": ["D01"]},
    {"tab": "cheats-characterVisual", "section": "Parasites", "sub": "Body Parasites", "marker": "Parasites", "domain": "D04", "kinds": ["action", "watcher", "guard"], "summary": "各身体部位寄生虫快速挂载与一键清除", "secondary": []},
    {"tab": "cheats-characterVisual", "section": "Fluids", "sub": "Body Liquids", "marker": "cheatBodyLiquid", "domain": "D01", "kinds": ["action", "guard"], "summary": "体表 15 部位精液/粘液/花蜜一键清洗与状态守护", "secondary": ["D03"]},
    {"tab": "cheats-characterVisual", "section": "Transformations", "sub": "Transformation Types & Points", "marker": "Transformations", "domain": "D04", "kinds": ["action", "watcher", "guard"], "summary": "8 条转化类型切换与转化构建点数精准控制", "secondary": []},
    # Tab 3: cheats-npcs (incl. ALL 9 Regional Reputations!)
    {"tab": "cheats-npcs", "section": "NPCs", "sub": "NPC Virginity & Relationships", "marker": "Primary Relationships", "domain": "D12B", "kinds": ["action", "watcher"], "summary": "全部具名 NPC 贞洁、爱意/欲望/支配/嫉妒/纯洁堕落调节", "secondary": []},
    {"tab": "cheats-npcs", "section": "Reputation", "sub": "Regional Reputation: Farm", "marker": "Farm Status", "domain": "D06", "kinds": ["action", "watcher"], "summary": "9 大区域声望①：农场状态、开垦进度与雷米仇恨度", "secondary": ["D07"], "regional": True},
    {"tab": "cheats-npcs", "section": "Reputation", "sub": "Regional Reputation: Wolf Pack", "marker": "Wolf Pack", "domain": "D11", "kinds": ["action", "watcher"], "summary": "9 大区域声望②：狼群和谐度、凶猛度与头狼身份", "secondary": ["D07", "D12B"], "regional": True},
    {"tab": "cheats-npcs", "section": "Reputation", "sub": "Regional Reputation: School", "marker": "School", "domain": "D08", "kinds": ["action", "watcher", "guard"], "summary": "9 大区域声望③：校园人气、违纪、留堂与流言传闻", "secondary": ["D07"], "regional": True},
    {"tab": "cheats-npcs", "section": "Reputation", "sub": "Regional Reputation: Asylum", "marker": "Asylum", "domain": "D11", "kinds": ["action", "watcher"], "summary": "9 大区域声望④：疯人院乖巧/多疑评估声望", "secondary": ["D07"], "regional": True},
    {"tab": "cheats-npcs", "section": "Reputation", "sub": "Regional Reputation: Prison", "marker": "Prison", "domain": "D11", "kinds": ["action", "watcher"], "summary": "9 大区域声望⑤：监狱狱警信任、囚犯声望与牢狱氛围", "secondary": ["D07"], "regional": True},
    {"tab": "cheats-npcs", "section": "Reputation", "sub": "Regional Reputation: Docks", "marker": "Docks", "domain": "D09", "kinds": ["action", "watcher"], "summary": "9 大区域声望⑥：码头工友声望与雇佣阶位", "secondary": ["D07"], "regional": True},
    {"tab": "cheats-npcs", "section": "Reputation", "sub": "Regional Reputation: Pirates", "marker": "Pirates", "domain": "D11", "kinds": ["action", "watcher"], "summary": "9 大区域声望⑦：海盗船阶位与船员声望", "secondary": ["D07", "D12B"], "regional": True},
    {"tab": "cheats-npcs", "section": "Reputation", "sub": "Regional Reputation: Pound", "marker": "Pound", "domain": "D11", "kinds": ["action", "watcher"], "summary": "9 大区域声望⑧：流浪狗收容所犬群地位声望", "secondary": ["D07"], "regional": True},
    {"tab": "cheats-npcs", "section": "Reputation", "sub": "Regional Reputation: Orphanage", "marker": "Orphanage", "domain": "D07", "kinds": ["action", "watcher", "guard"], "summary": "9 大区域声望⑨：孤儿院希望度与反抗度", "secondary": [], "regional": True},
    # Tab 4: cheats-teleport
    {"tab": "cheats-teleport", "section": "Teleportation", "sub": "Town, Outskirts, Streets & Underground", "marker": "Teleportation", "domain": "D07", "kinds": ["action"], "summary": "全城镇设施、郊外、13 条街道与地下区域安全传送入口", "secondary": ["D05", "D11"]},
    # Tab 5: cheats-other
    {"tab": "cheats-other", "section": "Time and Weather", "sub": "Advance Time, Weather, Fog & Temperature", "marker": "Time and Weather", "domain": "D12A", "kinds": ["action", "watcher", "guard"], "summary": "精准时间推进、即时天气/雾气覆盖与室外温度调节", "secondary": []},
    {"tab": "cheats-other", "section": "Pregnancy", "sub": "Parasitic, Non-Parasitic & Impregnation", "marker": "Pregnancy", "domain": "D04", "kinds": ["action", "watcher", "guard"], "summary": "寄生虫妊娠、正常妊娠进度控制与 NPC 致孕管理", "secondary": ["D12B"]},
]


def _extract_cheat_sections(dol_root: Path) -> list[dict[str, Any]]:
    cheats_path = dol_root / "game/base-system/overlays/cheats.twee"
    src = cheats_path.read_text(encoding="utf-8")

    sections: list[dict[str, Any]] = []
    for spec in CHEAT_SECTION_SPECS:
        # Only include sections whose marker exists in the scanned cheats.twee (works for both mini fixtures and full DoL)
        if spec["marker"] not in src:
            continue
        slug = _slugify(f"{spec['section']}_{spec['sub']}")
        sections.append(
            _mapped_entry(
                asset_id=f"s3:cheat:{_slugify(spec['tab'])}:{slug}",
                source="debug_and_cheats",
                sub_source="cheat_section",
                domain_id=spec["domain"],
                kinds=list(spec["kinds"]),
                summary=spec["summary"],
                secondary_domains=list(spec["secondary"]),
                extra={
                    "cheatTab": spec["tab"],
                    "sectionTitle": spec["section"],
                    "subsectionTitle": spec["sub"],
                    "isRegionalReputation": bool(spec.get("regional", False)),
                },
            )
        )
    return sections


def scan_source3_debug_and_cheats(dol_root: Path) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    return _extract_debug_menu_entries(dol_root), _extract_cheat_sections(dol_root)


# =============================================================================
# Source 4: feats.js (261 active + 2 commented-out upstream stubs = 263)
# =============================================================================

# Explicit featId -> (domainId, secondaryDomains) overrides for 100% precision across all 261 feats
FEAT_EXACT_DOMAIN: dict[str, tuple[str, list[str]]] = {
    # General / Core / Economy / Endurance -> D01
    "Pocket Change": ("D01", []),
    "Money Maker": ("D01", []),
    "Tycoon": ("D01", []),
    "Millionaire": ("D01", []),
    "Being a Boy": ("D01", []),
    "Being a Girl": ("D01", []),
    "Being a Hermaphrodite": ("D01", []),
    "Being an Orphan": ("D01", ["D07"]),
    "Stressful Challenge": ("D01", []),
    "Long Stressful Challenge": ("D01", []),
    "Fully Covered": ("D01", ["D03"]),
    "Most Aware": ("D01", ["D04"]),
    "Most Innocent": ("D01", []),
    "Producer of Lewd Fluids": ("D01", ["D02"]),
    "Literally Buckets": ("D01", ["D02"]),
    "Feeling Full": ("D01", ["D02"]),
    "Max Those Shots": ("D01", []),
    "A New Life": ("D01", []),
    "Negotiator": ("D01", ["D09"]),
    "My Collection of Feats": ("D01", []),
    "My Timeless Collection of Feats": ("D01", []),
    # Skills / Traits / Combat / Attitudes / Exhibitionism -> D02
    "No More Control": ("D02", []),
    "Thief": ("D02", ["D10"]),
    "May I have this Dance?": ("D02", ["D09"]),
    "Aquanaut": ("D02", ["D05"]),
    "Seductress": ("D02", []),
    "Green Fingered": ("D02", ["D06"]),
    "Majordomo": ("D02", ["D09"]),
    "Swift": ("D02", []),
    "Alluring": ("D02", ["D03"]),
    "Sex Specialist": ("D02", []),
    "Perfect Sub": ("D02", []),
    "Defying the Odds": ("D02", []),
    "Twisted Desire": ("D02", []),
    "Served Hot": ("D02", []),
    "Sadomasochist": ("D02", []),
    "A Special Trait": ("D02", []),
    "A Special Trait Collector": ("D02", []),
    "A Lewd Adventure": ("D02", ["D07"]),
    "Rear Passenger": ("D02", ["D06"]),
    "A Knot to Remember": ("D02", ["D06"]),
    # Appearance / Tan / Tattoo / Special Clothes / Adult Shop -> D03
    "Billboard": ("D03", ["D07"]),
    "A Living Canvas": ("D03", []),
    "50 Shades of Tan": ("D03", ["D05"]),
    "Opened Pandoras Box": ("D03", ["D12B"]),
    "Opened Pandoras Cocks": ("D03", ["D12B"]),
    "Curious Attire": ("D03", ["D12B"]),
    "Wicked Wardrobe": ("D03", ["D12B"]),
    # Transformations / Pregnancy / Ear Slime / Supernatural -> D04
    "Neko": ("D04", []),
    "Wolf": ("D04", ["D11"]),
    "Cattle": ("D04", ["D11"]),
    "Harpy": ("D04", ["D11"]),
    "Fox": ("D04", []),
    "Angel": ("D04", ["D08"]),
    "Fallen Angel": ("D04", ["D08"]),
    "Demon": ("D04", []),
    "The Path to Redemption": ("D04", ["D08"]),
    "The Value of Pain": ("D04", ["D07"]),
    "Bewitching Echoes": ("D04", ["D09"]),
    "Ear Slime Lover": ("D04", []),
    "Ear Slime Amalgam": ("D04", []),
    "Catch the Wind": ("D04", ["D11"]),
    "Broodmother Host": ("D04", []),
    "Top Broodmother Host": ("D04", []),
    "Broodmother Zoologist": ("D04", []),
    "Miracle of Life": ("D04", []),
    "First Fatherhood": ("D04", []),
    "Hail Mary": ("D04", []),
    "Bicycle Mother": ("D04", []),
    "Life Comes in Threes": ("D04", []),
    "Life begins when you least expect": ("D04", []),
    "Diversity of Life": ("D04", []),
    "Pregnant Pause": ("D04", ["D07", "D12B"]),
    # Ruins / Treasures / Antiques / Paintings / Rare Exploration -> D05
    "It Belongs in a Museum": ("D05", []),
    "Locked In Gold": ("D05", ["D03"]),
    "Warmest Winter": ("D05", ["D12B"]),
    "Trials of Faith": ("D05", ["D11"]),
    "The Endless Deep": ("D05", []),
    "Wet and Ruined": ("D05", []),
    "Pain Rider": ("D05", ["D12B"]),
    "Submerged": ("D05", ["D12B"]),
    "Spelunking": ("D05", []),
    "X Marks the Spot": ("D05", []),
    "Buried Treasure": ("D05", []),
    "Abnormal Mollusc": ("D05", []),
    "Not Like the Movies": ("D05", []),
    "High Reflection": ("D05", ["D04"]),
    "Schism": ("D05", ["D04", "D11"]),
    "Dark Delvings": ("D05", []),
    "Cornered Rogue": ("D05", []),
    "Free Booze": ("D05", []),
    "Oh Bother": ("D05", ["D06"]),
    "In Red Light": ("D05", ["D06", "D12A"]),
    # Tending / Cooking / Fishing / Farming / Market -> D06
    "Farmhand": ("D06", ["D12B"]),
    "Farmer": ("D06", ["D12B"]),
    "Cultivator": ("D06", ["D12B"]),
    "The Rival Farm": ("D06", []),
    "The Rival Estate": ("D06", []),
    "Heroic Victory": ("D06", ["D10"]),
    "Chef de Tournant": ("D06", []),
    "Chef de Partie": ("D06", []),
    "Sous Chef": ("D06", []),
    "Hawker": ("D06", ["D07"]),
    "Vendor": ("D06", ["D07"]),
    "Merchant": ("D06", ["D07"]),
    "Animal Tender": ("D06", ["D12B"]),
    "Seedy": ("D06", []),
    "Breedy": ("D06", []),
    "Wet Rod": ("D06", []),
    "Master Baiter": ("D06", []),
    "Nice Bass": ("D06", []),
    "Pride of the Farm": ("D06", []),
    "Dawn to Dusk": ("D06", []),
    "Farm Protector": ("D06", ["D10"]),
    "Dealing": ("D06", ["D10"]),
    "To Watch the Fields": ("D06", []),
    "Reliable Employer": ("D06", []),
    # Town Infrastructure / Orphanage / Flats / Fame / Community -> D07
    "Shining Reputation": ("D07", []),
    "Bridging the Past": ("D07", []),
    "Safe Trail": ("D07", []),
    "Field Work": ("D07", ["D05"]),
    "Concrete Woodland": ("D07", []),
    "School Green": ("D07", ["D08"]),
    "Hookah Master": ("D07", []),
    "A Thunderous Response": ("D07", []),
    # School / Temple / Danube Cult -> D08
    "Distinction": ("D08", []),
    "Distinctive": ("D08", []),
    "Distinguished": ("D08", []),
    "Science Fair Winner": ("D08", []),
    "Thesis Offence": ("D08", []),
    "Maths Competition Winner": ("D08", []),
    "Rich Hearts": ("D08", []),
    "Perfect Record": ("D08", []),
    "Social Butterfly": ("D08", ["D07"]),
    "Anti-Social Moth": ("D08", ["D07"]),
    "Teachers Pet": ("D08", ["D07"]),
    "Teachers Nightmare": ("D08", ["D07"]),
    "A Crime Most Foul": ("D08", ["D03"]),
    "Wrong Size": ("D08", []),
    "Sancta Vexatio": ("D08", []),
    "Breaking the Stone": ("D08", ["D09"]),
    "Defy the Night": ("D08", []),
    "Withering Truth": ("D08", []),
    "Nothing Copied": ("D08", []),
    # Jobs / Careers / Entertainment -> D09
    "Head Chief": ("D09", ["D06"]),
    "Pub Crawl Victors": ("D09", []),
    "Idle Hands": ("D09", ["D10"]),
    "Stolen Technology": ("D09", ["D05"]),
    "Life of the Party": ("D09", ["D12B"]),
    "Belle of the Ball": ("D09", []),
    "Stomping Down The Street": ("D09", ["D12B"]),
    "Hear Me Roar": ("D09", ["D12B"]),
    "Brothel Provider": ("D09", ["D12B"]),
    # Crime / Pillory / Underworld / Mickey / Smugglers / Bailey Thugs / Estate -> D10
    "Five in a Row": ("D10", ["D12B"]),
    "Laughingstock": ("D10", []),
    "You're the Laughingstock": ("D10", []),
    "Illicit Science": ("D10", []),
    "Mouth Sealed Shut": ("D10", []),
    "Neck Deep": ("D10", []),
    "Sour Dealing": ("D10", []),
    "Leverage": ("D10", []),
    "Employee Benefits": ("D10", ["D09"]),
    "Slippery": ("D10", ["D06"]),
    "Trading Dignity": ("D10", ["D06"]),
    "Into the Sunset": ("D10", ["D06"]),
    "Bent Copper": ("D10", []),
    "Social Contract": ("D10", []),
    "Slip Through the Backdoor": ("D10", ["D07", "D12B"]),
    "Thugged It Out": ("D10", ["D07", "D12B"]),
    "Sins of the Past": ("D10", ["D07", "D12B"]),
    "Panic Room": ("D10", ["D07"]),
    "Player of the Match": ("D10", ["D12B"]),
    # Captivity Loops / Alien Realms / Endgame -> D11
    "Terror's Equal": ("D11", ["D12B"]),
    "Birds of a Feather": ("D11", ["D12B"]),
    "Head of the Pack": ("D11", ["D07", "D12B"]),
    "Top of the Food Chain": ("D11", ["D07", "D12B"]),
    "Runaway Cattle": ("D11", []),
    "Equine Rescue": ("D11", []),
    "Institutionalised": ("D11", ["D07"]),
    "Breaker": ("D11", []),
    "Time and Pressure": ("D11", []),
    "More than a Number": ("D11", ["D12B"]),
    "Friends in the Sky": ("D11", []),
    "Not Meant to be Caged": ("D11", []),
    "Pound Alpha": ("D11", ["D07"]),
    "Pound Runt": ("D11", ["D07"]),
    "Pounded Pound": ("D11", ["D07", "D12B"]),
    "Pound Liberator": ("D11", []),
    "Lurker Beyond": ("D11", ["D02"]),
    "Down Below": ("D11", []),
    "The Time is Now": ("D11", []),
    "Rock Bottom": ("D11", ["D05"]),
    "Lost World": ("D11", ["D05"]),
    "Prehistoric Landscape": ("D11", ["D05"]),
    "Face of a Guardian": ("D11", ["D05"]),
    "Wild Monarch": ("D11", ["D05"]),
    "Naturalised": ("D11", ["D05"]),
    "Gilded Spear": ("D11", ["D05", "D08"]),
    "Lost Heirloom": ("D11", ["D05", "D12B"]),
    "Record Keeper": ("D11", []),
    "Bramble Tamer": ("D11", ["D06"]),
    "Eyes in the Night": ("D11", []),
    "Mirror Madness": ("D11", []),
    "Longing": ("D11", ["D12B"]),
    "Foxbane": ("D11", ["D12B"]),
    # Seasons / Blood Moon / Holidays / Ice Skating -> D12A
    "Be My Valentine": ("D12A", ["D12B"]),
    "Most Exclusive": ("D12A", ["D12B"]),
    "Flurry": ("D12A", ["D12B"]),
    "Under the Ice": ("D12A", ["D05"]),
    "A Festive Home": ("D12A", ["D07"]),
    "Pumpkin Master": ("D12A", []),
    # Named NPC Routes / Relationships / Virginities / Gifts -> D12B
    "Robin the Lover": ("D12B", []),
    "Hungry Orphan": ("D12B", ["D06"]),
    "Robin's Song": ("D12B", ["D03"]),
    "Whitney the Tsundere": ("D12B", []),
    "The Bully's Tithe": ("D12B", ["D06"]),
    "Delinquent Antics": ("D12B", ["D08"]),
    "Giddy Up": ("D12B", ["D08"]),
    "Whitney's Secret": ("D12B", []),
    "Kylar the Obsessed": ("D12B", []),
    "Not for Rats": ("D12B", ["D06"]),
    "Pagan Rite": ("D12B", ["D08"]),
    "Eden the Lonely": ("D12B", ["D11"]),
    "Sweet and Tender": ("D12B", ["D06"]),
    "Avery the Moneybags": ("D12B", []),
    "Kept": ("D12B", []),
    "What Goes Around": ("D12B", ["D11"]),
    "Pride Cometh": ("D12B", ["D11"]),
    "Haute Cuisine": ("D12B", ["D06"]),
    "Ballroom Show-off": ("D12B", []),
    "Backroom Deals": ("D12B", []),
    "Leighton the Shady": ("D12B", ["D08"]),
    "Leighton's Nightmare": ("D12B", ["D08"]),
    "Alex the Robust": ("D12B", ["D06"]),
    "Home Cooking": ("D12B", ["D06"]),
    "I Spy": ("D12B", ["D06"]),
    "Alex's Partner": ("D12B", ["D06"]),
    "Great Hawk the Terror": ("D12B", ["D11"]),
    "Return the Favour": ("D12B", ["D06", "D11"]),
    "Feather Trick": ("D12B", ["D11"]),
    "Wren the Sly": ("D12B", ["D10"]),
    "Playing with Fire": ("D12B", ["D10"]),
    "Firestarter": ("D12B", ["D10"]),
    "Great Wolf the Alpha": ("D12B", ["D11"]),
    "Encroaching Civilisation": ("D12B", ["D06", "D11"]),
    "Sydney the Pure Hearted": ("D12B", ["D08"]),
    "Communion": ("D12B", ["D06", "D08"]),
    "Harper the Hypnotist": ("D12B", ["D01"]),
    "Harper's Bane": ("D12B", ["D01"]),
    "Morgan the Lost": ("D12B", ["D05"]),
    "Gwylan the Bewitching": ("D12B", ["D03"]),
    "Coven Comforts": ("D12B", ["D03", "D06"]),
    "First Verse": ("D12B", ["D04"]),
    "Wildsong": ("D12B", ["D04"]),
    "Love Triangles": ("D12B", []),
    "Love Trapezoids": ("D12B", []),
    "Under the Table": ("D12B", ["D10"]),
    "Mason's Secret": ("D12B", ["D08"]),
    "Mason's Shame": ("D12B", ["D08"]),
    "First Kiss": ("D12B", []),
    "Bailey's Trouble Maker": ("D12B", ["D07"]),
}


def _extract_feat_fields(body: str) -> dict[str, Any]:
    def _str_field(name: str) -> str | None:
        m = re.search(rf'\b{name}\s*:\s*("((?:[^"\\]|\\.)*)"|\'((?:[^\'\\]|\\.)*)\')', body)
        if not m:
            return None
        val = m.group(2) if m.group(2) is not None else m.group(3)
        return val.replace('\\"', '"').replace("\\'", "'")

    m_diff = re.search(r"\bdifficulty\s*:\s*(\d+)", body)
    m_flt = re.search(r"\bfilter\s*:\s*\[([^\]]*)\]", body)
    filters = re.findall(r'"([^"]+)"|\'([^\']+)\'', m_flt.group(1)) if m_flt else []
    flat_filters = [a or b for a, b in filters]
    return {
        "title": _str_field("title") or "",
        "desc": _str_field("desc") or "",
        "hint": _str_field("hint"),
        "series": _str_field("series") or "",
        "difficulty": int(m_diff.group(1)) if m_diff else 1,
        "filter": flat_filters,
    }


def scan_source4_feats(dol_root: Path) -> list[dict[str, Any]]:
    feats_path = dol_root / "game/04-Variables/feats.js"
    src = feats_path.read_text(encoding="utf-8")
    m = re.search(r"setup\.feats\s*=\s*\{", src)
    if not m:
        raise ValueError("Could not locate setup.feats in feats.js")
    obj_start = m.end() - 1
    obj_end = _find_matching_delim(src, obj_start, "{", "}")
    inner = src[obj_start + 1 : obj_end]

    items: list[dict[str, Any]] = []

    # 1. Active feats
    for feat_key, body in _parse_top_level_object_entries(inner):
        fields = _extract_feat_fields(body)
        if feat_key not in FEAT_EXACT_DOMAIN:
            raise ValueError(f"Unclassified feat in feats.js: {feat_key!r}")
        dom, sec = FEAT_EXACT_DOMAIN[feat_key]
        kinds = ["action", "watcher"]
        if dom in ("D01", "D04", "D11"):
            kinds = ["action", "watcher", "guard"]
        items.append(
            _mapped_entry(
                asset_id=f"s4:feat:{_slugify(feat_key)}",
                source="feats",
                sub_source="feat",
                domain_id=dom,
                kinds=kinds,
                summary=f"成就「{fields['title'] or feat_key}」关联玩法机制：{fields['desc']}",
                secondary_domains=sec,
                extra={
                    "featId": feat_key,
                    "title": fields["title"] or feat_key,
                    "desc": fields["desc"],
                    "hint": fields["hint"],
                    "series": fields["series"],
                    "difficulty": fields["difficulty"],
                    "filter": fields["filter"],
                    "active": True,
                },
            )
        )

    # 2. Upstream commented-out feat stubs inside setup.feats (e.g. Broken Dam, Seed Spreader)
    for cm in re.finditer(r"/\*(.*?)\*/", inner, re.S):
        comment_body = cm.group(1)
        if "title:" not in comment_body or "desc:" not in comment_body:
            continue
        for km in re.finditer(r'(?:"([^"]+)"|\'([^\']+)\')\s*:\s*\{', comment_body):
            stub_key = km.group(1) or km.group(2)
            # Extract until closing `}` (prose comments inside /* ... */ may contain apostrophes)
            end_brace = comment_body.find("}", km.end())
            stub_body = comment_body[km.end() : end_brace] if end_brace != -1 else comment_body[km.end() :]
            fields = _extract_feat_fields(stub_body)
            if not fields["title"]:
                continue
            items.append(
                _excluded_entry(
                    asset_id=f"s4:feat:{_slugify(stub_key)}",
                    source="feats",
                    sub_source="feat",
                    category="empty_stub",
                    reason=f"Upstream DoL {DOL_VERSION} commented-out unimplemented feat stub in game/04-Variables/feats.js.",
                    extra={
                        "featId": stub_key,
                        "title": fields["title"],
                        "desc": fields["desc"],
                        "hint": fields["hint"],
                        "series": fields["series"],
                        "difficulty": fields["difficulty"],
                        "filter": fields["filter"],
                        "active": False,
                    },
                )
            )

    return items


# =============================================================================
# Source 5: 40 Characters (32 Named + 8 Persistent) & Museum Antiques + Paintings
# =============================================================================

NPC_SECONDARY_DOMAINS: dict[str, list[str]] = {
    "Avery": ["D11", "D12A"],
    "Bailey": ["D07", "D10"],
    "Briar": ["D09", "D10"],
    "Charlie": ["D09", "D08"],
    "Darryl": ["D09"],
    "Doren": ["D08"],
    "Eden": ["D11", "D12A"],
    "Gwylan": ["D03", "D04"],
    "Harper": ["D01", "D11"],
    "Jordan": ["D08"],
    "Kylar": ["D08", "D11", "D12A"],
    "Landry": ["D10"],
    "Leighton": ["D08"],
    "Mason": ["D08", "D05", "D07"],
    "Morgan": ["D05"],
    "River": ["D08"],
    "Robin": ["D07", "D11", "D12A"],
    "Sam": ["D09", "D06"],
    "Sirris": ["D08", "D03"],
    "Whitney": ["D08", "D12A"],
    "Winter": ["D05", "D08"],
    "Black Wolf": ["D11", "D04"],
    "Niki": ["D09", "D10"],
    "Quinn": ["D07", "D10"],
    "Remy": ["D06", "D10", "D11"],
    "Alex": ["D06"],
    "Great Hawk": ["D11", "D04"],
    "Wren": ["D10", "D11"],
    "Sydney": ["D08", "D03"],
    "Ivory Wraith": ["D04", "D05", "D11"],
    "Zephyr": ["D11", "D05"],
    "Night Monster": ["D04"],
    # 8 Persistent Semi-Named NPCs
    "anxious_guard": ["D11"],
    "hacker": ["D10", "D07"],
    "manager": ["D09"],
    "methodical_guard": ["D11"],
    "relaxed_guard": ["D11"],
    "scarred_inmate": ["D11"],
    "tattooed_inmate": ["D11"],
    "veteran_guard": ["D11"],
}

PERSISTENT_DISPLAY_META: dict[str, tuple[str, str]] = {
    "anxious_guard": ("Anxious Guard", "prison guard"),
    "hacker": ("Mickey (Hacker)", "hacker"),
    "manager": ("Office Manager", "office manager"),
    "methodical_guard": ("Methodical Guard", "prison guard"),
    "relaxed_guard": ("Relaxed Guard", "prison guard"),
    "scarred_inmate": ("Scarred Inmate", "prison inmate"),
    "tattooed_inmate": ("Tattooed Inmate", "prison inmate"),
    "veteran_guard": ("Veteran Guard", "prison guard"),
}

ANTIQUE_SECONDARY_DOMAINS: dict[str, list[str]] = {
    "antiquegoldchastitybelt": ["D03"],
    "antiqueivorynecklace": ["D03", "D11"],
    "antiqueminesign": ["D11"],
    "antiquelantern": ["D11"],
    "antiqueshovelhandle": ["D11"],
    "antiquerustypickaxe": ["D11"],
    "antiquepurplediamond": ["D11"],
    "antiquegoldcompass": ["D11"],
    "antiqueobsidiandisc": ["D11"],
    "antiquewoodenmask": ["D11"],
    "antiquetrilobitefossil": ["D11"],
    "antiqueislandarrow": ["D11"],
    "antiquewhitecrystal": ["D04"],
    "antiquestonetalisman": ["D08"],
    "antiquechocolate": ["D06"],
    "antiqueteacaddy": ["D06"],
    "antiqueswordcane": ["D12B"],
    "antiquebucket": ["D06"],
    "antiquewhip": ["D03"],
    "antiquesilvermanacle": ["D03"],
}

PAINTING_SECONDARY_DOMAINS: dict[str, list[str]] = {
    "paintingward": ["D07"],
    "paintingsnake": ["D11", "D12A"],
}


def scan_source5_characters_and_antiques(
    dol_root: Path,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    vstat_src = (dol_root / "game/04-Variables/variables-static.twee").read_text(encoding="utf-8")
    nn_src = (dol_root / "game/04-Variables/npcNamed.twee").read_text(encoding="utf-8")
    ma_src = (dol_root / "game/overworld-town/loc-museum/museumAntiques.twee").read_text(encoding="utf-8")

    # 1. Named NPCs from setup.NPCNameList
    m_list = re.search(r"setup\.NPCNameList\s*=\s*\[([^\]]+)\]", vstat_src, re.S)
    if not m_list:
        raise ValueError("Could not locate setup.NPCNameList in variables-static.twee")
    named_list = re.findall(r'"([^"]+)"', m_list.group(1))

    m_li = re.search(r"setup\.loveInterestNpc\s*=\s*\[([^\]]+)\]", vstat_src, re.S)
    love_interests = set(re.findall(r'"([^"]+)"', m_li.group(1))) if m_li else set()

    # Titles & species from npcNamed.twee
    m_tit = re.search(r"<<set _tit to \[([^\]]+)\]>>", nn_src, re.S)
    m_tpe = re.search(r"<<set _tpe to \[([^\]]+)\]>>", nn_src, re.S)
    titles = re.findall(r'"([^"]+)"', m_tit.group(1)) if m_tit else []
    species_list = re.findall(r'"([^"]+)"', m_tpe.group(1)) if m_tpe else []

    # Love aliases from setup.loveAlias
    love_aliases: dict[str, str] = {}
    m_alias = re.search(r"setup\.loveAlias\s+to\s+\{", vstat_src)
    if m_alias:
        a_start = m_alias.end() - 1
        a_end = _find_matching_delim(vstat_src, a_start, "{", "}")
        for k, val in _parse_top_level_object_entries(vstat_src[a_start + 1 : a_end]):
            m_q = re.findall(r'"([^"]+)"', val)
            love_aliases[k] = "/".join(m_q) if m_q else "Love"

    # Persistent semi-named NPCs from setup.perName
    m_per = re.search(r"setup\.perName\s+to\s+\{", vstat_src)
    if not m_per:
        raise ValueError("Could not locate setup.perName in variables-static.twee")
    p_start = m_per.end() - 1
    p_end = _find_matching_delim(vstat_src, p_start, "{", "}")
    per_keys = [k for k, _ in _parse_top_level_object_entries(vstat_src[p_start + 1 : p_end])]

    characters: list[dict[str, Any]] = []
    for idx, name in enumerate(named_list):
        title = titles[idx] if idx < len(titles) else "named npc"
        species = species_list[idx] if idx < len(species_list) else "human"
        is_li = name in love_interests
        alias = love_aliases.get(name, "Love")
        sec = NPC_SECONDARY_DOMAINS.get(name, [])
        kinds = ["action", "watcher", "guard"] if is_li else ["action", "watcher"]
        characters.append(
            _mapped_entry(
                asset_id=f"s5:npc:named:{_slugify(name)}",
                source="characters_and_antiques",
                sub_source="named_npc",
                domain_id="D12B",
                kinds=kinds,
                summary=f"具名 NPC「{name}」（{title}）：关系监控、好感/信任/情绪捷径与专属支线前置",
                secondary_domains=sec,
                extra={
                    "npcKey": name,
                    "displayName": name,
                    "characterType": "named",
                    "isLoveInterest": is_li,
                    "loveAlias": alias,
                    "title": title,
                    "species": species,
                },
            )
        )

    for pkey in per_keys:
        disp, role = PERSISTENT_DISPLAY_META.get(pkey, (pkey, "persistent npc"))
        alias = love_aliases.get(pkey, "Trust")
        sec = NPC_SECONDARY_DOMAINS.get(pkey, [])
        characters.append(
            _mapped_entry(
                asset_id=f"s5:npc:persistent:{_slugify(pkey)}",
                source="characters_and_antiques",
                sub_source="persistent_npc",
                domain_id="D12B",
                kinds=["action", "watcher"],
                summary=f"持久化半具名 NPC「{disp}」（{role}）：认知/信任/好感监控与专属交互捷径",
                secondary_domains=sec,
                extra={
                    "npcKey": pkey,
                    "displayName": disp,
                    "characterType": "persistent",
                    "isLoveInterest": False,
                    "loveAlias": alias,
                    "title": role,
                    "species": "human",
                },
            )
        )

    # 2. Museum Antiques from _museumAntiqueText
    m_ant = re.search(r"<<set _museumAntiqueText to \{", ma_src)
    if not m_ant:
        raise ValueError("Could not locate _museumAntiqueText in museumAntiques.twee")
    ant_start = m_ant.end() - 1
    ant_end = _find_matching_delim(ma_src, ant_start, "{", "}")
    antiques: list[dict[str, Any]] = []
    for key, body in _parse_top_level_object_entries(ma_src[ant_start + 1 : ant_end]):
        m_name = re.search(r'\bname\s*:\s*"([^"]+)"', body)
        m_jname = re.search(r'\bjournalName\s*:\s*"([^"]+)"', body)
        m_icon = re.search(r'\bicon\s*:\s*"([^"]+)"', body)
        disp_name = m_name.group(1) if m_name else key
        j_name = m_jname.group(1) if m_jname else disp_name
        icon = m_icon.group(1) if m_icon else ""
        antiques.append(
            _mapped_entry(
                asset_id=f"s5:antique:{key}",
                source="characters_and_antiques",
                sub_source="antique",
                domain_id="D05",
                kinds=["action", "watcher"],
                summary=f"博物馆古董「{disp_name}」（{key}）：发现/收藏状态监控与获取/补齐捷径",
                secondary_domains=ANTIQUE_SECONDARY_DOMAINS.get(key, []),
                extra={
                    "itemKey": key,
                    "name": disp_name,
                    "journalName": j_name,
                    "icon": icon,
                    "collectibleType": "antique",
                },
            )
        )

    # 3. Museum Paintings from _museumPaintingText
    m_pnt = re.search(r"<<set _museumPaintingText to \{", ma_src)
    if not m_pnt:
        raise ValueError("Could not locate _museumPaintingText in museumAntiques.twee")
    pnt_start = m_pnt.end() - 1
    pnt_end = _find_matching_delim(ma_src, pnt_start, "{", "}")
    paintings: list[dict[str, Any]] = []
    for key, body in _parse_top_level_object_entries(ma_src[pnt_start + 1 : pnt_end]):
        m_name = re.search(r'\bname\s*:\s*"([^"]+)"', body)
        m_jname = re.search(r'\bjournalName\s*:\s*"([^"]+)"', body)
        m_icon = re.search(r'\binlineFull\s*:\s*"([^"]+)"', body)
        disp_name = m_name.group(1) if m_name else key
        j_name = m_jname.group(1) if m_jname else disp_name
        icon = m_icon.group(1) if m_icon else ""
        paintings.append(
            _mapped_entry(
                asset_id=f"s5:painting:{key}",
                source="characters_and_antiques",
                sub_source="painting",
                domain_id="D05",
                kinds=["action", "watcher"],
                summary=f"博物馆画作「{disp_name}」（{key}）：画作解锁、结局/进度监控与剧情入口捷径",
                secondary_domains=PAINTING_SECONDARY_DOMAINS.get(key, []),
                extra={
                    "itemKey": key,
                    "name": disp_name,
                    "journalName": j_name,
                    "icon": icon,
                    "collectibleType": "painting",
                },
            )
        )

    return characters, antiques, paintings


# =============================================================================
# Ledger Assembly & CLI
# =============================================================================


def _count_status(items: list[dict[str, Any]]) -> dict[str, int]:
    mapped = sum(1 for x in items if x["status"] == "mapped")
    excluded = sum(1 for x in items if x["status"] == "excluded")
    return {"total": len(items), "mapped": mapped, "excluded": excluded}


def _detect_git_commit(dol_root: Path) -> str:
    try:
        out = subprocess.check_output(
            ["git", "-C", str(dol_root), "rev-parse", "HEAD"],
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        if re.fullmatch(r"[0-9a-f]{40}", out):
            return out
    except Exception:
        pass
    return DEFAULT_DOL_COMMIT


def build_ledger(dol_root: Path, dol_commit: str | None = None) -> dict[str, Any]:
    """Build the full 5-source ground-truth ledger from a DoL 0.5.13.8 source tree."""
    dol_root = Path(dol_root)
    commit = dol_commit or _detect_git_commit(dol_root)

    s1_dirs, s1_files = scan_source1_game_files(dol_root)
    s2_journal, s2_quests = scan_source2_journal_and_quests(dol_root)
    s3_debug, s3_cheats = scan_source3_debug_and_cheats(dol_root)
    s4_feats = scan_source4_feats(dol_root)
    s5_chars, s5_antiques, s5_paintings = scan_source5_characters_and_antiques(dol_root)

    all_items: list[dict[str, Any]] = (
        s1_dirs
        + s1_files
        + s2_journal
        + s2_quests
        + s3_debug
        + s3_cheats
        + s4_feats
        + s5_chars
        + s5_antiques
        + s5_paintings
    )

    # Assert global assetId uniqueness before emitting
    seen_ids: set[str] = set()
    for item in all_items:
        aid = item["assetId"]
        if aid in seen_ids:
            raise ValueError(f"Duplicate assetId generated: {aid}")
        seen_ids.add(aid)

    by_domain: dict[str, dict[str, Any]] = {}
    for dom in CANONICAL_DOMAIN_IDS:
        dom_items = [x for x in all_items if x["status"] == "mapped" and x["domainId"] == dom]
        dom_by_src: dict[str, int] = {}
        for x in dom_items:
            dom_by_src[x["source"]] = dom_by_src.get(x["source"], 0) + 1
        by_domain[dom] = {
            "total": len(dom_items),
            "bySource": {k: dom_by_src[k] for k in sorted(dom_by_src)},
        }

    total_mapped = sum(1 for x in all_items if x["status"] == "mapped")
    total_excluded = sum(1 for x in all_items if x["status"] == "excluded")

    s2_j_stats = _count_status(s2_journal)
    s2_j_stats["coreCount"] = sum(1 for x in s2_journal if x.get("sectionGroup") == "core")
    s2_q_stats = _count_status(s2_quests)
    s2_q_stats["timedCount"] = sum(1 for x in s2_quests if not x.get("isFallback"))

    s3_c_stats = _count_status(s3_cheats)
    s3_c_stats["regionalReputationsCount"] = sum(1 for x in s3_cheats if x.get("isRegionalReputation"))

    s4_stats = _count_status(s4_feats)
    s4_stats["activeCount"] = sum(1 for x in s4_feats if x.get("active"))
    s4_stats["commentedOutStubCount"] = sum(1 for x in s4_feats if not x.get("active"))

    s5_c_stats = _count_status(s5_chars)
    s5_c_stats["namedCount"] = sum(1 for x in s5_chars if x.get("characterType") == "named")
    s5_c_stats["persistentCount"] = sum(1 for x in s5_chars if x.get("characterType") == "persistent")

    return {
        "schemaVersion": SCHEMA_VERSION,
        "dolVersion": DOL_VERSION,
        "dolCommit": commit,
        "generator": GENERATOR_PATH,
        "domains": DOMAINS,
        "summary": {
            "totalItems": len(all_items),
            "mappedItems": total_mapped,
            "excludedItems": total_excluded,
            "unregisteredItems": 0,
            "bySource": {
                "game_files": {
                    "directories": _count_status(s1_dirs),
                    "files": _count_status(s1_files),
                },
                "journal_and_quests": {
                    "journalSections": s2_j_stats,
                    "questReminders": s2_q_stats,
                },
                "debug_and_cheats": {
                    "debugMenuEntries": _count_status(s3_debug),
                    "cheatSections": s3_c_stats,
                },
                "feats": s4_stats,
                "characters_and_antiques": {
                    "characters": s5_c_stats,
                    "antiques": _count_status(s5_antiques),
                    "paintings": _count_status(s5_paintings),
                    "totalMuseumCollectibles": len(s5_antiques) + len(s5_paintings),
                },
            },
            "byDomain": by_domain,
        },
        "sources": {
            "game_files": {
                "sourcePath": "game/",
                "directories": s1_dirs,
                "files": s1_files,
            },
            "journal_and_quests": {
                "journalSourcePath": "game/base-system/overlays/journal.twee",
                "questSourcePath": "game/base-system/questmarkers.js",
                "journalSections": s2_journal,
                "questReminders": s2_quests,
            },
            "debug_and_cheats": {
                "debugSourcePath": "game/03-JavaScript/debug-menu.js",
                "cheatsSourcePath": "game/base-system/overlays/cheats.twee",
                "debugMenuEntries": s3_debug,
                "cheatSections": s3_cheats,
            },
            "feats": {
                "sourcePath": "game/04-Variables/feats.js",
                "items": s4_feats,
            },
            "characters_and_antiques": {
                "charactersSourcePath": "game/04-Variables/variables-static.twee",
                "antiquesSourcePath": "game/overworld-town/loc-museum/museumAntiques.twee",
                "characters": s5_chars,
                "antiques": s5_antiques,
                "paintings": s5_paintings,
            },
        },
    }


def serialize_ledger(ledger: dict[str, Any]) -> str:
    return json.dumps(ledger, ensure_ascii=False, indent=2) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build or check DoL 0.5.13.8 5-source Yanling audit ledger.")
    parser.add_argument("--dol-root", required=True, type=Path, help="Path to cloned official DoL 0.5.13.8 source tree.")
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("data/yanling/0.5.13.8/audit-5source-ledger.json"),
        help="Output JSON path.",
    )
    parser.add_argument("--dol-commit", default=None, help="Override DoL git commit SHA.")
    parser.add_argument("--check", action="store_true", help="Verify existing --output matches freshly scanned ledger without writing.")
    args = parser.parse_args(argv)

    ledger = build_ledger(args.dol_root, dol_commit=args.dol_commit)
    rendered = serialize_ledger(ledger)

    if args.check:
        if not args.output.is_file():
            print(f"MISSING: {args.output}", file=sys.stderr)
            return 1
        existing = args.output.read_text(encoding="utf-8")
        if existing != rendered:
            print(f"DRIFT: {args.output} does not match freshly scanned DoL source tree", file=sys.stderr)
            return 1
        print(f"OK: {args.output} matches DoL {DOL_VERSION} ({ledger['summary']['totalItems']} items)")
        return 0

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8", newline="\n") as fh:
        fh.write(rendered)
    s = ledger["summary"]
    print(
        f"Wrote {args.output}: total={s['totalItems']} "
        f"(mapped={s['mappedItems']}, excluded={s['excludedItems']}, unregistered={s['unregisteredItems']})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
