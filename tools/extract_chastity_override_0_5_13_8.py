#!/usr/bin/env python3
"""Extract DoL 0.5.13.8 Chastity Override recipes and passage lists into Schema v2 JSON."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

TOOLS_DIR = Path(__file__).resolve().parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

from build_story_catalog import validate_v2_events

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = ROOT / "data/story/0.5.13.8/recipes/chastity-override.json"

PASSAGE_HEADER_RE = re.compile(r"^::\s*(.+?)\s*(?:\[(.*?)\])?\s*$")
WIDGET_RE = re.compile(r'<<widget\s+"([^"]+)"')
INLINE_EVENT_RE = re.compile(r"<<addinlineevent(?:\s+([^>\n]+))?>>(.*?)<</addinlineevent>>", re.S)
QUOTED_ARG_RE = re.compile(r'^"([^"]*)"')
CHASTITY_TEXT_RE = re.compile(r"playerChastity\(|chastity", re.I)
WORN_GENITALS_RE = re.compile(r"(?:\$worn|V\.worn)\.genitals")
LOC_SET_RE = re.compile(r'<<set\s+\$location\s+to\s+"([^"]+)"')
LOC_MACRO_RE = re.compile(r'<<location\s+"([^"]+)"')
NPC_MACRO_RE = re.compile(r"<<npc\s+([A-Za-z]+)")

KNOWN_NPC_GROUPS: dict[str, tuple[str, str, str]] = {
    "Gwylan": ("named-npc", "npc:gwylan", "Gwylan"),
    "Mason": ("named-npc", "npc:mason", "Mason"),
    "Avery": ("named-npc", "npc:avery", "Avery"),
    "Sydney": ("named-npc", "npc:sydney", "Sydney"),
    "Whitney": ("named-npc", "npc:whitney", "Whitney"),
    "Bully": ("named-npc", "npc:whitney", "Whitney"),
}

DEDICATED_ZH_TITLES: dict[str, str] = {
    "Gwylan Chastity Removal": "Gwylan 摘除贞操带",
    "Gwylan Chastity Removal 2": "Gwylan 撬开神殿贞操带",
    "Gwylan Chastity Removal Gold": "Gwylan 溶解黄金贞操带（准备）",
    "Gwylan Chastity Removal Gold 2": "Gwylan 溶解黄金贞操带（换装）",
    "Gwylan Chastity Removal Gold 3": "Gwylan 溶解黄金贞操带（防护）",
    "Gwylan Chastity Removal Gold 4": "Gwylan 溶解黄金贞操带（酸蚀）",
    "Gwylan Chastity Removal Gold 5": "Gwylan 溶解黄金贞操带（完成）",
    "Gwylan Chastity Removed": "Gwylan 贞操带已摘除汇报",
    "Gwylan Chastity Removal Sex Refuse": "Gwylan 摘除后拒绝亲密",
    "Gwylan Chastity Removal Sex": "Gwylan 摘除后亲密互动",
    "Gwylan Chastity Removal Sex Finish": "Gwylan 摘除后亲密结束",
    "Mason Chastity Prompt": "Mason 湖边询问贞操带",
    "Mason Chastity Decline": "Mason 婉拒摘除贞操带",
    "Mason Chastity Ask": "Mason 询问 Winter 钥匙",
    "Mason Chastity Accept": "Mason 尝试解锁贞操带",
    "Mason Chastity Escape": "Mason 摘除后收手",
    "Mason Chastity Grab": "Mason 摘除时主动拉手",
    "Lake Gold Chastity Belt": "湖底遗迹试戴黄金贞操带",
    "Sextoys Inventory Gold Chastity Belt": "成人店库存试戴黄金贞操带",
    "Brothel Show Virginity Chastity": "妓院贞洁秀硬拆贞操带",
    "Museum Golden Chastity Belt": "博物馆研究黄金贞操带",
    "Street Police Mid Chastity": "街头警察盘查贞操带（中度）",
    "Street Police Full Chastity": "街头警察盘查贞操带（重度）",
    "Street Police Extreme Chastity": "街头警察电击测试贞操带",
    "Temple Chastity": "神殿贞洁与贞操带服务",
    "Temple Male Chastity Fitting": "神殿佩戴男性贞操笼",
    "Temple Chastity Fitting": "神殿量身佩戴贞操带",
    "Temple Chastity Shield": "神殿加装肛门护盾",
    "Temple Chastity Shield Removal": "神殿移除肛门护盾",
    "Temple Chastity Removal": "神殿解除贞操带",
    "Temple Chastity Replace": "神殿更换受损贞操带",
    "Temple Forgiveness Chastity Check": "神殿宽恕仪式贞操带检查",
    "Avery Office Warming Chastity": "Avery 办公室取暖撞见贞操带",
    "Sydney Chastity Remove Intro": "Sydney 决定解除贞操带",
    "Bully Chastity": "Whitney 强行锁上贞操带",
    "Whitney Pub Chastity": "Whitney 酒吧当众掀开贞操带",
    "Whitney Pub Chastity 2": "Whitney 酒吧炫耀贞操带归属",
    "Whitney Chastity Beg": "Whitney 恳求解锁或慰藉",
    "Whitney Chastity Beg 2": "Whitney 钥匙解锁或带走",
    "Whitney Chastity Beg Relief": "Whitney 贞操慰藉互动",
    "Whitney Chastity Beg Relief Finish": "Whitney 贞操慰藉结束",
    "Whitney Chastity Replace": "Whitney 更换受损贞操带",
}

SEASONAL_ZH_TITLES: dict[str, tuple[str, str]] = {
    "winter_anywhere_2": ("Winter Deep Snow Slip", "冬日深雪滑倒（贞操带防水保护）"),
    "winter_anystreet_1": ("Winter Slush Spray", "冬日街头雪泥溅湿（贞操带保护）"),
    "snow_anyalley_3": ("Snow Alley Wind Gust", "雪天小巷寒风吹湿（贞操带保护）"),
    "snow_park_1": ("Snow Park Black Ice Slip", "雪天公园黑冰滑倒（贞操带保护）"),
    "snow_bog_3": ("Snow Bog Slippery Walkway", "雪天沼泽栈道滑落（贞操带保护）"),
    "rain_anystreet_1": ("Rain Street Vehicle Splash", "雨天街头车辆溅水（贞操带保护）"),
    "rain_anystreet_2": ("Rain Street Puddle Slip", "雨天街头积水滑倒（贞操带保护）"),
    "rain_anyalley_2": ("Rain Alley Gutter Torrent", "雨天小巷排水管灌水（贞操带保护）"),
    "rain_park_3": ("Rain Park Wet Grass Slip", "雨天公园湿草滑倒（贞操带保护）"),
    "rain_bog_4": ("Rain Bog Slippery Walkway", "雨天沼泽栈道滑落（贞操带保护）"),
    "autumn_anywhere_3": ("Autumn Branch Trip", "秋日枯枝绊倒湿叶（贞操带保护）"),
    "summer_residentialstreet_1": ("Summer Lawn Hose Spray", "夏日住宅区水管喷水（贞操带保护）"),
}

SEASONAL_SETUPS: dict[str, dict[str, Any]] = {
    "winter_anywhere_2": {
        "time": {"month": 1, "hour": 12},
        "location": {"location": "town", "outside": 1, "weather": "lightPrecipitation"},
        "variables": {"weatherObj.snow": 50},
        "chastity": {"required": True},
    },
    "winter_anystreet_1": {
        "time": {"month": 1, "hour": 12},
        "location": {"location": "town", "outside": 1, "weather": "lightPrecipitation"},
        "variables": {"weatherObj.snow": 50},
        "chastity": {"required": True, "upperChastity": True},
    },
    "snow_anyalley_3": {
        "time": {"month": 1, "hour": 12},
        "location": {"location": "alley", "outside": 1, "weather": "lightPrecipitation"},
        "variables": {"weatherObj.snow": 50},
        "chastity": {"required": True, "upperChastity": True},
    },
    "snow_park_1": {
        "time": {"month": 1, "hour": 12},
        "location": {"location": "park", "outside": 1, "weather": "lightPrecipitation"},
        "variables": {"weatherObj.snow": 50},
        "chastity": {"required": True},
    },
    "snow_bog_3": {
        "time": {"month": 1, "hour": 12},
        "location": {"location": "bog", "outside": 1, "weather": "lightPrecipitation"},
        "variables": {"weatherObj.snow": 50, "bogwater": 0},
        "chastity": {"required": True},
    },
    "rain_anystreet_1": {
        "time": {"month": 7, "hour": 12},
        "location": {"location": "town", "outside": 1, "weather": "lightPrecipitation"},
        "chastity": {"required": True, "upperChastity": True},
    },
    "rain_anystreet_2": {
        "time": {"month": 7, "hour": 12},
        "location": {"location": "town", "outside": 1, "weather": "lightPrecipitation"},
        "chastity": {"required": True},
    },
    "rain_anyalley_2": {
        "time": {"month": 7, "hour": 12},
        "location": {"location": "alley", "outside": 1, "weather": "lightPrecipitation"},
        "chastity": {"required": True, "upperChastity": True},
    },
    "rain_park_3": {
        "time": {"month": 7, "hour": 12},
        "location": {"location": "park", "outside": 1, "weather": "lightPrecipitation"},
        "chastity": {"required": True},
    },
    "rain_bog_4": {
        "time": {"month": 7, "hour": 12},
        "location": {"location": "bog", "outside": 1, "weather": "lightPrecipitation"},
        "variables": {"bogwater": 0},
        "chastity": {"required": True},
    },
    "autumn_anywhere_3": {
        "time": {"month": 10, "hour": 12},
        "location": {"location": "town", "outside": 1, "weather": "clear"},
        "chastity": {"required": True},
    },
    "summer_residentialstreet_1": {
        "time": {"month": 7, "hour": 12},
        "location": {"location": "town", "bus": "domus", "outside": 1, "weather": "clear"},
        "chastity": {"required": True, "upperChastity": True},
    },
}


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "entry"


def resolve_game_dir(dol_root: Path) -> Path:
    if (dol_root / "game").is_dir():
        return dol_root / "game"
    return dol_root


def parse_twee_passages(game_dir: Path) -> list[dict[str, Any]]:
    passages: list[dict[str, Any]] = []
    for path in sorted(game_dir.rglob("*.twee")):
        rel = path.relative_to(game_dir).as_posix()
        lines = path.read_text(encoding="utf-8").splitlines()
        current: dict[str, Any] | None = None
        for idx, line in enumerate(lines, 1):
            match = PASSAGE_HEADER_RE.match(line)
            if match:
                if current is not None:
                    current["body"] = "\n".join(current["lines"])
                    passages.append(current)
                title = match.group(1).strip()
                tags = [tag for tag in (match.group(2) or "").split() if tag]
                current = {"file": rel, "line": idx, "title": title, "tags": tags, "lines": []}
            elif current is not None:
                current["lines"].append(line)
        if current is not None:
            current["body"] = "\n".join(current["lines"])
            passages.append(current)
    return passages


def infer_chastity_requirement(text: str, title: str = "") -> dict[str, Any]:
    combined = f"{title}\n{text}"
    lower = combined.lower()
    title_lower = title.lower()

    if any(marker in title for marker in (
        "Removed", "Removal Sex", "Lake Gold Chastity Belt",
        "Sextoys Inventory Gold Chastity Belt", "Sydney Chastity Remove Intro",
    )) or title == "Temple Chastity Fitting":
        return {"required": False}

    req: dict[str, Any] = {"required": True}
    if "gold chastity" in title_lower or "golden chastity" in title_lower or "removal gold" in title_lower:
        req["variant"] = "gold chastity belt"
    elif "male chastity" in title_lower or 'playerchastity("cage")' in lower:
        req["variant"] = "chastity cage"
    elif "shield" in title_lower or 'playerchastity("hidden")' in lower or 'playerchastity("vagina")' in lower or 'playerchastity("anus")' in lower:
        req["variant"] = "chastity belt"

    if 'isnot "chastity parasite"' in lower:
        req["notParasite"] = True

    if title in ("Gwylan Chastity Removal 2", "Temple Chastity Removal", "Temple Chastity Replace", "Temple Forgiveness Chastity Check") or (
        title.startswith("Temple ") and req.get("required")
    ):
        req["origin"] = "temple"
    elif 'origin is "Whitney"' in combined or "whitney" in title_lower:
        req["origin"] = "Whitney"
    elif 'origin is "Underwater Temple"' in combined or req.get("variant") == "gold chastity belt":
        req["origin"] = "Underwater Temple"
    elif "Old Winter" in combined or "Mason" in title:
        req["origin"] = "Winter"
        req["keys"] = {"C.npc.Mason.chastityKeyCarried": 1}

    if "Shield Removal" in title:
        req["analShield"] = 1
    elif title == "Temple Chastity Shield":
        req["analShield"] = 0
    elif title == "Temple Chastity":
        req["variant"] = "chastity belt"
        req["analShield"] = 0

    if "Replace" in title or "integrity lt" in combined:
        req["integrity"] = 1000

    if 'under_upper.type.includes("chastity")' in combined:
        req["upperChastity"] = True

    return req


def infer_dedicated_classification(passage: dict[str, Any]) -> tuple[str, str, str, str]:
    title = passage["title"]
    file_path = passage["file"]

    for prefix, info in KNOWN_NPC_GROUPS.items():
        if title.startswith(prefix):
            form, group_id, group_title = info
            return form, group_id, group_title, group_title

    if "loc-temple/" in file_path:
        return "storyline", "story:temple", "Temple", "神殿"
    if "loc-museum/" in file_path:
        return "storyline", "story:museum", "Museum", "博物馆"
    if "loc-brothel/" in file_path:
        return "occupation-activity", "occupation:brothel", "Brothel", "妓院"
    if "loc-adultshop/" in file_path:
        return "occupation-activity", "occupation:adult-shop", "Adult Shop", "成人用品店"
    if "loc-street/" in file_path:
        return "random-encounter", "encounter:street-police", "Street Police", "街头警察盘查"
    if "loc-lake/" in file_path:
        return "random-encounter", "encounter:lake-ruin", "Lake Ruin", "湖底遗迹"
    return "storyline", "story:chastity-misc", "Chastity Events", "贞操带专项事件"


def infer_dedicated_setup(passage: dict[str, Any]) -> tuple[dict[str, Any], str, str]:
    title = passage["title"]
    body = passage["body"]
    chastity = infer_chastity_requirement(body, title)
    setup: dict[str, Any] = {"chastity": chastity}

    loc_matches = LOC_SET_RE.findall(body) or LOC_MACRO_RE.findall(body)
    if loc_matches:
        setup["location"] = loc_matches[0]
    elif "loc-forestshop/" in passage["file"]:
        setup["location"] = "forest_shop"
    elif "loc-temple/" in passage["file"]:
        setup["location"] = "temple"
    elif "loc-lake/" in passage["file"]:
        setup["location"] = "lake"
    elif "loc-street/" in passage["file"]:
        setup["location"] = "town"
    elif "loc-pub/" in passage["file"] or "Pub" in title:
        setup["location"] = "pub"
    elif "loc-adultshop/" in passage["file"]:
        setup["location"] = "adult_shop"
    elif "loc-brothel/" in passage["file"]:
        setup["location"] = "brothel"
    elif "special-avery/" in passage["file"]:
        setup["location"] = "office"
    elif "special-whitney/" in passage["file"]:
        setup["location"] = "park"

    if "$outside to 1" in body or "loc-street/" in passage["file"]:
        setup["outside"] = 1
    if "<<underwater>>" in body:
        setup["inwater"] = 1

    variables: dict[str, Any] = {}
    if title.startswith("Gwylan Chastity"):
        setup["npcs"] = {"Gwylan": {"init": 1}, "0": {"name": "Gwylan", "pronoun": "m", "gender": "m"}}
        variables["gwylan"] = {"request": {"event": "chastity" if "Gold" in title else None, "items": [], "command": False}, "requestLast": {}}
        variables["gwylanSeen"] = ["request_tutorial", "chastity_gold"] if "Gold" in title else ["request_tutorial"]
        if title == "Gwylan Chastity Removal Sex":
            variables["sexstart"] = 1
        elif title == "Gwylan Chastity Removal Sex Finish":
            variables["combat_player_orgasm_target"] = 0
    elif title.startswith("Mason Chastity"):
        setup["npcs"] = {"Mason": {"init": 1, "chastityKeyCarried": 1, "love": 25, "lust": 25}, "0": {"name": "Mason", "pronoun": "m", "gender": "m"}}
    elif title == "Lake Gold Chastity Belt" or title == "Sextoys Inventory Gold Chastity Belt":
        variables["gold_chastity_count"] = 1
        variables["antiquemoney"] = 2000
    elif title == "Museum Golden Chastity Belt":
        setup["npcs"] = ["Winter"]
        variables["gold_chastity_held"] = False
    elif title == "Brothel Show Virginity Chastity":
        setup["npcs"] = {"Briar": {"init": 1}, "0": {"name": "Briar", "pronoun": "m", "gender": "m"}}
        variables["phase"] = 0
    elif title.startswith("Street Police"):
        setup["npcs"] = {
            "0": {"pronoun": "m", "gender": "m"},
            "1": {"pronoun": "m", "gender": "m"},
            "2": {"pronoun": "m", "gender": "m"},
        }
    elif title.startswith("Temple "):
        setup["npcs"] = {"Jordan": {"init": 1}, "0": {"name": "Jordan", "pronoun": "m", "gender": "m"}}
        if title in ("Temple Chastity", "Temple Chastity Replace"):
            variables["money"] = 10000
    elif title == "Avery Office Warming Chastity":
        setup["npcs"] = {"Avery": {"init": 1, "rage": 25}, "0": {"name": "Avery", "pronoun": "m", "gender": "m"}}
        variables["averyragerevealed"] = 1
        variables["averyWarming"] = {"work": "paper"}
    elif title == "Sydney Chastity Remove Intro":
        setup["npcs"] = {"Sydney": {"init": 1}, "0": {"name": "Sydney", "pronoun": "m", "gender": "m"}}
    elif title.startswith("Bully Chastity") or title.startswith("Whitney "):
        setup["npcs"] = {"Whitney": {"init": 1}, "0": {"name": "Whitney", "pronoun": "m", "gender": "m"}}
        if title in ("Bully Chastity", "Whitney Chastity Beg 2"):
            variables["phase"] = 0
        if title == "Whitney Chastity Beg Relief":
            variables["sexstart"] = 1
        if "Bully" in title:
            setup["location"] = "school"
        elif "Pub" in title:
            setup["location"] = "pub"
    else:
        npcs = sorted(set(NPC_MACRO_RE.findall(body)))
        if npcs:
            setup["npcs"] = npcs

    if variables:
        setup["variables"] = variables

    if title in ("Gwylan Chastity Removal Sex", "Whitney Chastity Beg Relief", "Street Police Extreme Chastity"):
        risk_level = "R2"
    elif chastity.get("required") or "Removal" in title or "Police" in title or "Brothel" in title or "Whitney" in title or "Bully" in title:
        risk_level = "R1"
    else:
        risk_level = "R0"

    default_mode = "sandbox" if (risk_level in ("R1", "R2", "R3") or chastity.get("required")) else "live"
    return setup, risk_level, default_mode


def build_dedicated_entries(passages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    for p in passages:
        if p["file"].startswith(("base-debug/", "04-Variables/")):
            continue
        if "chastity" not in p["title"].lower() or "widget" in p["tags"]:
            continue
        title = p["title"]
        form, group_id, group_title, group_zh = infer_dedicated_classification(p)
        setup, risk_level, default_mode = infer_dedicated_setup(p)
        tags = ["贞操带", "chastity-dedicated"]
        if setup["chastity"].get("variant") == "gold chastity belt":
            tags.append("gold-chastity")
        if setup["chastity"].get("origin"):
            tags.append(f"origin:{setup['chastity']['origin']}")
        entries.append({
            "schemaVersion": 2,
            "eventId": f"dol-0.5.13.8:chastity:passage:{slugify(title)}",
            "title": title,
            "titleZhCN": DEDICATED_ZH_TITLES.get(title, title),
            "interactionForm": form,
            "groupId": group_id,
            "groupTitle": group_title,
            "groupTitleZhCN": group_zh,
            "tags": tags,
            "playabilityTier": "L1",
            "defaultMode": default_mode,
            "riskLevel": risk_level,
            "gameVersion": "0.5.13.8",
            "chastitySourceKind": "dedicated-passage",
            "sourceFile": p["file"],
            "sourceLine": p["line"],
            "trigger": {"kind": "passage", "passage": title},
            "setup": setup,
            "allowCommit": risk_level != "R3",
        })
    return entries


def build_seasonal_entries(passages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    for p in passages:
        if p["file"] != "flavour-text-generators/seasonal-events.twee":
            continue
        body = p["body"]
        for match in INLINE_EVENT_RE.finditer(body):
            args = (match.group(1) or "").strip()
            content = match.group(2)
            if not CHASTITY_TEXT_RE.search(content):
                continue
            q = QUOTED_ARG_RE.match(args)
            pool_id = q.group(1) if q else ""
            if not pool_id:
                continue
            line = p["line"] + body[:match.start()].count("\n") + 1
            en_title, zh_title = SEASONAL_ZH_TITLES.get(pool_id, (f"Seasonal Ambient: {pool_id}", f"季节氛围（贞操带）：{pool_id}"))
            setup = dict(SEASONAL_SETUPS.get(pool_id, {"chastity": {"required": True}}))
            entries.append({
                "schemaVersion": 2,
                "eventId": f"dol-0.5.13.8:chastity:seasonal:{slugify(pool_id)}",
                "title": en_title,
                "titleZhCN": zh_title,
                "interactionForm": "time-weather-festival",
                "groupId": "weather:seasonal-chastity",
                "groupTitle": "Seasonal Ambient (Chastity)",
                "groupTitleZhCN": "四季天气氛围（贞操带）",
                "tags": ["贞操带", "ambient", "seasonal"],
                "playabilityTier": "L1",
                "defaultMode": "sandbox",
                "riskLevel": "R0",
                "gameVersion": "0.5.13.8",
                "chastitySourceKind": "seasonal-ambient",
                "sourceFile": p["file"],
                "sourceLine": line,
                "trigger": {"kind": "pool-pin", "pool": "eventAmbient", "poolEventId": pool_id},
                "setup": setup,
                "allowCommit": True,
            })
    return entries


def build_non_seasonal_inline_spec(
    p: dict[str, Any],
    line: int,
    widget_name: str | None,
    pool_id: str,
    content: str,
    in_comment: bool,
    boys_branch_idx: int,
) -> dict[str, Any]:
    file_path = p["file"]
    title = p["title"]

    if file_path == "overworld-forest/loc-lake/underwater.twee":
        en_map = {
            "silver ring": ("Lake Ruin Box: Silver Ring", "湖底遗迹宝箱：银戒指（黄金贞操带计数器）"),
            "gold necklace": ("Lake Ruin Box: Gold Necklace", "湖底遗迹宝箱：金项链（黄金贞操带计数器）"),
            "gold chastity belt": ("Lake Ruin Box: Gold Chastity Belt", "湖底遗迹宝箱：发现黄金贞操带"),
        }
        en_title, zh_title = en_map.get(pool_id, (f"Lake Ruin Box: {pool_id}", pool_id))
        return {
            "eventId": f"dol-0.5.13.8:chastity:pool:lake-ruin-{slugify(pool_id)}",
            "title": en_title,
            "titleZhCN": zh_title,
            "interactionForm": "random-encounter",
            "groupId": "encounter:lake-ruin",
            "groupTitle": "Lake Ruin",
            "groupTitleZhCN": "湖底遗迹",
            "tags": ["贞操带", "gold-chastity"] if "gold" in pool_id else ["贞操带"],
            "riskLevel": "R1",
            "defaultMode": "sandbox",
            "trigger": {"kind": "pool-pin", "pool": "Lake Ruin Box", "poolEventId": pool_id},
            "setup": {
                "location": "lake_ruin",
                "inwater": 1,
                "variables": {
                    "skulduggery": 1000,
                    "skulduggerysuccess": 1,
                    "lakeRuin": {"goldChastityAttempts": 0},
                },
                "chastity": {"required": False},
            },
        }

    if file_path == "overworld-town/loc-domus-homes/nude.twee":
        return {
            "eventId": "dol-0.5.13.8:chastity:pool:domus-nude-school",
            "title": "Domus House Nude: Schoolmate Recognises You",
            "titleZhCN": "住宅区全裸敲门：同学认出你（贞操带检定）",
            "interactionForm": "random-encounter",
            "groupId": "encounter:domus-homes",
            "groupTitle": "Domus Homes",
            "groupTitleZhCN": "住宅区",
            "tags": ["贞操带"],
            "riskLevel": "R1",
            "defaultMode": "sandbox",
            "trigger": {"kind": "pool-pin", "pool": "Domus House Nude", "poolEventId": pool_id},
            "setup": {
                "time": {"weekDay": 1, "hour": 12},
                "location": {"location": "town", "bus": "domus", "outside": 1},
                "clothing": "naked",
                "variables": {
                    "player.penisExist": True,
                    "player.vaginaExist": True,
                    "schoolrep.crossdress": 2,
                },
                "chastity": {"required": True, "variant": "chastity belt"},
            },
        }

    if file_path == "overworld-town/loc-school/changing-rooms-widgets.twee" and widget_name == "eventsSchoolChangingRoomsBoys":
        branches = [
            {
                "suffix": "towel",
                "title": "Boys Changing Room: Towel Yanked (Chastity Cage)",
                "titleZhCN": "男生更衣室：毛巾被扯掉（贞操笼检定）",
                "setup": {
                    "location": "pool",
                    "clothing": "towel",
                    "variables": {
                        "poolroomstate": "own",
                        "player.penisExist": True,
                        "worn.under_lower": {"name": "naked", "type": ["naked"], "integrity": 0},
                        "daily.school.changingRoomBoyEvent": 0,
                    },
                    "temporary": {"genderChance": 100},
                    "chastity": {"required": True, "variant": "chastity cage"},
                },
                "branch": "towel-yank",
            },
            {
                "suffix": "naked",
                "title": "Boys Changing Room: Arms Grabbed Naked (Chastity Cage)",
                "titleZhCN": "男生更衣室：赤裸被架住双臂（贞操笼检定）",
                "setup": {
                    "location": "pool",
                    "clothing": "naked",
                    "variables": {
                        "poolroomstate": "own",
                        "player.penisExist": True,
                        "daily.school.changingRoomBoyEvent": 0,
                    },
                    "temporary": {"genderChance": 100},
                    "chastity": {"required": True, "variant": "chastity cage"},
                },
                "branch": "naked-arm-grab",
            },
            {
                "suffix": "bump",
                "title": "Boys Changing Room: Crotch Grind (Penis Chastity)",
                "titleZhCN": "男生更衣室：摩擦胯部检定（贞操锁定）",
                "setup": {
                    "location": "pool",
                    "clothing": "school",
                    "variables": {
                        "poolroomstate": "other",
                        "player.penisExist": True,
                        "daily.school.changingRoomBoyEvent": 0,
                    },
                    "temporary": {"genderChance": 100},
                    "chastity": {"required": True, "variant": "chastity cage"},
                },
                "branch": "crotch-grind",
            },
        ]
        spec = branches[min(boys_branch_idx, len(branches) - 1)]
        return {
            "eventId": f"dol-0.5.13.8:chastity:pool:school-changing-boys-{spec['suffix']}",
            "title": spec["title"],
            "titleZhCN": spec["titleZhCN"],
            "interactionForm": "storyline",
            "groupId": "story:school",
            "groupTitle": "School",
            "groupTitleZhCN": "学校",
            "tags": ["贞操带", "school"],
            "riskLevel": "R1",
            "defaultMode": "sandbox",
            "branchKey": spec["branch"],
            "trigger": {
                "kind": "pool-pin",
                "pool": "eventsSchoolChangingRoomsBoys",
                "poolEventId": pool_id,
                "entryPassage": "School Boy Changing Room",
            },
            "setup": spec["setup"],
        }

    if file_path == "overworld-town/loc-school/changing-rooms-widgets.twee" and widget_name == "eventsSchoolChangingRoomsGirls":
        return {
            "eventId": "dol-0.5.13.8:chastity:pool:school-changing-girls-bump",
            "title": "Girls Changing Room: Crotch Bump (Penis Chastity)",
            "titleZhCN": "女生更衣室：胯部碰撞检定（贞操带保护）",
            "interactionForm": "storyline",
            "groupId": "story:school",
            "groupTitle": "School",
            "groupTitleZhCN": "学校",
            "tags": ["贞操带", "school"],
            "riskLevel": "R1",
            "defaultMode": "sandbox",
            "trigger": {
                "kind": "pool-pin",
                "pool": "eventsSchoolChangingRoomsGirls",
                "poolEventId": pool_id,
                "entryPassage": "School Girl Changing Room",
            },
            "setup": {
                "location": "pool",
                "variables": {
                    "player.penisExist": True,
                    "daily.school.changingRoomGirlEvent": 0,
                },
                "temporary": {"genderChance": 100},
                "chastity": {"required": True, "variant": "chastity belt"},
            },
        }

    if file_path == "overworld-town/loc-school/changing-rooms.twee":
        if pool_id == "schoolChangingRoomGirlsComment":
            return {
                "eventId": "dol-0.5.13.8:chastity:pool:school-changing-girls-whitney-comment",
                "title": "Girls Changing Room: Whitney Chastity Tease",
                "titleZhCN": "女生更衣室：议论 Whitney 的贞操带钥匙",
                "interactionForm": "storyline",
                "groupId": "story:school",
                "groupTitle": "School",
                "groupTitleZhCN": "学校",
                "tags": ["贞操带", "school"],
                "riskLevel": "R1",
                "defaultMode": "sandbox",
                "trigger": {"kind": "pool-pin", "pool": "School Girl Changing Room", "poolEventId": pool_id},
                "setup": {
                    "location": "pool",
                    "variables": {
                        "schoolrep.crossdress": 3,
                        "settings.forcedCrossdressingEnabled": True,
                        "whitneyCrossdressSwimwear": 1,
                        "daily.school.changingRoomGirlComment": 0,
                    },
                    "chastity": {"required": True, "origin": "Whitney"},
                },
            }
        return {
            "eventId": "dol-0.5.13.8:chastity:pool:school-pool-entrance-whitney",
            "title": "Girls Changing Room: Whitney Goons Confrontation",
            "titleZhCN": "女生更衣室：Whitney 跟班盘问贞操带（源码已注释）",
            "interactionForm": "storyline",
            "groupId": "story:school",
            "groupTitle": "School",
            "groupTitleZhCN": "学校",
            "tags": ["贞操带", "school"],
            "riskLevel": "R1",
            "defaultMode": "sandbox",
            "sourceCommentedOut": in_comment,
            "trigger": {"kind": "pool-pin", "pool": "School Girl Changing Room", "poolEventId": pool_id},
            "setup": {
                "location": "pool",
                "variables": {
                    "player.gender_appearance": "m",
                    "settings.forcedCrossdressingEnabled": True,
                    "whitneyCrossdressSwimwear": 1,
                },
                "chastity": {"required": True, "origin": "Whitney"},
            },
        }

    if file_path == "overworld-town/loc-school/detention.twee":
        det_map = {
            "paddle receive": ("School Detention: Paddle Chastity Inspection", "学校留堂：戒尺惩戒（贞操带遮挡检定）", 50, 1000, "chastity belt"),
            "paddle audience": ("School Detention: Paddle with Audience (Chastity)", "学校留堂：当众戒尺惩戒（贞操带检定）", 65, 1000, "chastity belt"),
            "spank naked": ("School Detention: Naked Search & Chastity Probe", "学校留堂：裸身搜查并拨弄贞操装备", 65, 0, None),
            "paddle large audience": ("School Detention: Large Audience Chastity Shock", "学校留堂：多人围观下的贞操装备羞辱", 75, 1000, None),
        }
        en_title, zh_title, det_val, delinq_val, variant = det_map[pool_id]
        chastity_req: dict[str, Any] = {"required": True}
        if variant:
            chastity_req["variant"] = variant
        return {
            "eventId": f"dol-0.5.13.8:chastity:pool:detention-{slugify(pool_id)}",
            "title": en_title,
            "titleZhCN": zh_title,
            "interactionForm": "storyline",
            "groupId": "story:school",
            "groupTitle": "School",
            "groupTitleZhCN": "学校",
            "tags": ["贞操带", "school"],
            "riskLevel": "R2" if "audience" in pool_id else "R1",
            "defaultMode": "sandbox",
            "trigger": {"kind": "pool-pin", "pool": "School Detention", "poolEventId": pool_id},
            "setup": {
                "location": "school",
                "npcs": {"Leighton": {"init": 1}, "0": {"name": "Leighton", "pronoun": "m", "gender": "m"}},
                "variables": {
                    "detention": det_val,
                    "delinquency": delinq_val,
                },
                "chastity": chastity_req,
            },
        }

    if file_path == "overworld-town/loc-school/widgets.twee":
        return {
            "eventId": "dol-0.5.13.8:chastity:pool:english-glue",
            "title": "English Class: Glued Seat Skirt/Trouser Tear (Chastity)",
            "titleZhCN": "英语课：胶水黏椅撕裂下装（贞操带护体）",
            "interactionForm": "storyline",
            "groupId": "story:school",
            "groupTitle": "School",
            "groupTitleZhCN": "学校",
            "tags": ["贞操带", "school"],
            "riskLevel": "R1",
            "defaultMode": "sandbox",
            "trigger": {
                "kind": "pool-pin",
                "pool": "eventsenglish",
                "poolEventId": pool_id,
                "entryPassage": "English Lesson",
            },
            "setup": {
                "location": "school",
                "npcs": ["Doren"],
                "variables": {
                    "halloween": 0,
                    "cool": 20,
                    "worn.under_lower": {"name": "naked", "type": ["naked"], "integrity": 0},
                },
                "chastity": {"required": True, "variant": "chastity belt"},
            },
        }

    if file_path == "overworld-town/loc-temple/confess.twee":
        return {
            "eventId": "dol-0.5.13.8:chastity:pool:confession-sydney-romance",
            "title": "Temple Confess: Sydney Chastity Vow Temptation",
            "titleZhCN": "神殿告解室：Sydney 倾诉贞操带与誓言动摇",
            "interactionForm": "named-npc",
            "groupId": "npc:sydney",
            "groupTitle": "Sydney",
            "groupTitleZhCN": "Sydney",
            "tags": ["贞操带", "temple"],
            "riskLevel": "R0",
            "defaultMode": "live",
            "trigger": {"kind": "pool-pin", "pool": "Temple Confess", "poolEventId": pool_id},
            "setup": {
                "time": {"weekDay": 1, "hour": 12},
                "location": "temple",
                "npcs": {"Sydney": {"init": 1}},
                "variables": {
                    "sydney_templeWork": "pray",
                    "confessionsTaken": 5,
                    "sydneyromance": 1,
                    "sydney.sexTotal": 1,
                    "daily.sydneyConfession": False,
                    "daily.sydney.punish": 0,
                    "templePromised": "",
                },
                "chastity": {"required": False},
            },
        }

    chastity = infer_chastity_requirement(content, f"{title} {pool_id}")
    return {
        "eventId": f"dol-0.5.13.8:chastity:pool:{slugify(pool_id)}-{line}",
        "title": f"{title}: {pool_id}",
        "titleZhCN": f"{title}：{pool_id}",
        "interactionForm": "random-encounter",
        "groupId": "encounter:chastity-pool",
        "groupTitle": "Chastity Pool Events",
        "groupTitleZhCN": "随机池贞操带事件",
        "tags": ["贞操带"],
        "riskLevel": "R1",
        "defaultMode": "sandbox",
        "trigger": {
            "kind": "pool-pin",
            "pool": widget_name or title,
            "poolEventId": pool_id,
        },
        "setup": {"chastity": chastity},
    }


def build_non_seasonal_inline_entries(passages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    boys_branch_idx = 0
    for p in passages:
        rel = p["file"]
        if rel in ("flavour-text-generators/seasonal-events.twee", "base-combat/audience.twee"):
            continue
        body = p["body"]
        for match in INLINE_EVENT_RE.finditer(body):
            args = (match.group(1) or "").strip()
            content = match.group(2)
            has_chastity = bool(CHASTITY_TEXT_RE.search(content))
            has_genitals = bool(WORN_GENITALS_RE.search(content))
            if not has_chastity and not (rel == "overworld-town/loc-school/changing-rooms.twee" and has_genitals):
                continue
            q = QUOTED_ARG_RE.match(args)
            pool_id = q.group(1) if q else ""
            if not pool_id:
                continue
            before = body[:match.start()]
            line = p["line"] + before.count("\n") + 1
            wm = list(WIDGET_RE.finditer(before))
            widget_name = wm[-1].group(1) if wm else None
            in_comment = before.rfind("/*") > before.rfind("*/")

            spec = build_non_seasonal_inline_spec(p, line, widget_name, pool_id, content, in_comment, boys_branch_idx)
            if widget_name == "eventsSchoolChangingRoomsBoys":
                boys_branch_idx += 1

            entry = {
                "schemaVersion": 2,
                "eventId": spec["eventId"],
                "title": spec["title"],
                "titleZhCN": spec["titleZhCN"],
                "interactionForm": spec["interactionForm"],
                "groupId": spec["groupId"],
                "groupTitle": spec["groupTitle"],
                "groupTitleZhCN": spec["groupTitleZhCN"],
                "tags": spec["tags"],
                "playabilityTier": "L1",
                "defaultMode": spec["defaultMode"],
                "riskLevel": spec["riskLevel"],
                "gameVersion": "0.5.13.8",
                "chastitySourceKind": "inline-pool",
                "sourceFile": rel,
                "sourceLine": line,
                "trigger": spec["trigger"],
                "setup": spec["setup"],
                "allowCommit": spec["riskLevel"] != "R3",
            }
            if "branchKey" in spec:
                entry["branchKey"] = spec["branchKey"]
            if spec.get("sourceCommentedOut"):
                entry["sourceCommentedOut"] = True
            entries.append(entry)
    return entries


def extract_audience_unnamed_metadata(passages: list[dict[str, Any]]) -> dict[str, Any]:
    chastity_blocks: list[dict[str, Any]] = []
    worn_genitals_total = 0
    for p in passages:
        if p["file"] != "base-combat/audience.twee":
            continue
        body = p["body"]
        for match in INLINE_EVENT_RE.finditer(body):
            args = (match.group(1) or "").strip()
            content = match.group(2)
            has_chastity = bool(CHASTITY_TEXT_RE.search(content))
            has_genitals = bool(WORN_GENITALS_RE.search(content))
            if not (has_chastity or has_genitals):
                continue
            worn_genitals_total += 1
            if not has_chastity:
                continue
            before = body[:match.start()]
            line = p["line"] + before.count("\n") + 1
            wm = list(WIDGET_RE.finditer(before))
            widget_name = wm[-1].group(1) if wm else "audiencecamera"
            chastity_blocks.append({
                "line": line,
                "widget": widget_name,
                "args": args,
                "hasPlayerChastity": "playerChastity(" in content,
                "hasWornGenitals": has_genitals,
            })
    return {
        "file": "base-combat/audience.twee",
        "widget": "audiencecamera",
        "reason": 'All 21 chastity-mentioning (and 5 worn.genitals-only) inline combat audience camera blocks use empty name "", so T.eventpool.find(e => e.name === V.eventPoolOverride) cannot deterministically pin an individual block.',
        "chastityCount": len(chastity_blocks),
        "wornGenitalsTotalCount": worn_genitals_total,
        "blocks": chastity_blocks,
    }


def extract_chastity_override(dol_root: Path) -> dict[str, Any]:
    game_dir = resolve_game_dir(dol_root)
    if not game_dir.is_dir():
        raise FileNotFoundError(f"DoL game directory not found: {game_dir}")

    passages = parse_twee_passages(game_dir)
    dedicated = build_dedicated_entries(passages)
    seasonal = build_seasonal_entries(passages)
    inline_non_seasonal = build_non_seasonal_inline_entries(passages)
    events = [*dedicated, *seasonal, *inline_non_seasonal]

    errors = validate_v2_events(events)
    if errors:
        raise ValueError("extracted chastity-override events failed Schema v2 validation: " + "; ".join(errors[:5]))

    player_chastity_passages = sorted({p["title"] for p in passages if "playerChastity(" in p["body"]})
    chastity_mention_passages = sorted({
        p["title"]
        for p in passages
        if re.search(r"chastity", p["body"], re.I)
        and not p["file"].startswith(("base-debug/", "04-Variables/"))
    })
    audience_meta = extract_audience_unnamed_metadata(passages)

    return {
        "schemaVersion": 2,
        "gameVersion": "0.5.13.8",
        "counts": {
            "dedicatedPassages": len(dedicated),
            "seasonalAmbient": len(seasonal),
            "nonSeasonalInline": len(inline_non_seasonal),
            "totalStandalone": len(events),
            "playerChastityPassages": len(player_chastity_passages),
            "chastityMentionPassages": len(chastity_mention_passages),
            "audienceUnnamedChastityBlocks": audience_meta["chastityCount"],
            "audienceUnnamedGenitalsBlocks": audience_meta["wornGenitalsTotalCount"],
        },
        "audienceUnnamedBlocks": audience_meta,
        "playerChastityPassages": player_chastity_passages,
        "chastityMentionPassages": chastity_mention_passages,
        "events": events,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dol-root", type=Path, required=True, help="Path to read-only DoL 0.5.13.8 source tree")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args(argv)

    payload = extract_chastity_override(args.dol_root)
    rendered = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"

    if args.check:
        if not args.output.is_file() or args.output.read_text(encoding="utf-8") != rendered:
            print(f"chastity override file is stale: {args.output}", file=sys.stderr)
            return 1
        print(f"chastity override file is current: {payload['counts']['totalStandalone']} standalone recipes")
        return 0

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(rendered, encoding="utf-8")
    print(f"generated {args.output}: {payload['counts']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
