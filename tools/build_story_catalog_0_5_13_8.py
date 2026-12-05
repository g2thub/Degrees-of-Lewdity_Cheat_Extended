#!/usr/bin/env python3
"""Deterministic DoL 0.5.13.8 base-L1 Launch Recipe catalog extractor."""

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
from extract_chastity_override_0_5_13_8 import (
    CHASTITY_TEXT_RE,
    INLINE_EVENT_RE,
    LOC_MACRO_RE,
    LOC_SET_RE,
    NPC_MACRO_RE,
    QUOTED_ARG_RE,
    WIDGET_RE,
    parse_twee_passages,
    resolve_game_dir,
    slugify,
)

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = ROOT / "data/story/0.5.13.8/base-l1-catalog.json"
DEFAULT_CHASTITY_FILE = ROOT / "data/story/0.5.13.8/recipes/chastity-override.json"
DEFAULT_LEGACY_L2_FILE = ROOT / "data/story/0.5.13.8/recipes/legacy-l2.json"
DEFAULT_WORKLIST_FILE = ROOT / "data/story-node-worklist-0.5.10.12.json"
DEFAULT_SERIES_FILE = ROOT / "data/story-series-catalog-0.5.10.12.json"

ADDEVENT_RE = re.compile(r'<<addevent\s+"([^"]+)"')
NPC_LIST_RE = re.compile(r"setup\.NPCNameList\s+(?:to|=)\s+\[(.*?)\]", re.S)
PER_NAME_RE = re.compile(r"setup\.perName\s+(?:to|=)\s+\[(.*?)\]", re.S)
STRING_LITERAL_RE = re.compile(r'"([^"]+)"')

CONTINUATION_SUFFIX_RE = re.compile(
    r"(?:\s+\d+|\s+(?:Finish|End|Refuse|Accept|Resist|Submit|Success|Fail|Failure|"
    r"Leave|Back|Done|Complete|Victory|Loss|Defeat|Continue|Next|Rape|Molestation|"
    r"Sex|Oral|Anal|Vaginal|Penis|Hands|Feet|Mouth|Thighs|Breasts|Ask|Silent|"
    r"Agree|Disagree|Flirt|Run|Hide|Fight|Comply|Caught|Wait Loop|Retry|Reset))$",
    re.I,
)
ROOT_DISCOVERY_KEYWORD_RE = re.compile(
    r"\b(Intro|Start|Wait|Request|Appointment|Exam|Show|Lesson|Job|Work|"
    r"Halloween|Christmas|Valentines|Pumpkin|Scriptorium|Calligraphy|Manor|Thug|"
    r"Nightmare|Birth|Escape|Revolt|Ceremony|Ritual|Caged)\b"
)

DEBUG_PASSAGE_TITLES = {
    "Nightmare Test",
    "Hopeless Cycle Debug",
    "Test",
}

SKIP_TOP_DIRS = (
    "base-debug/",
    "04-Variables/",
    "special-templates/",
    "00-framework-tools/",
    "01-config/",
    "02-Helpers/",
    "flavour-text-generators/",
    "base-clothing/",
    "base-combat/",
)

SKIP_POOLS = {
    "eventAmbient",
    "Ambient Weather And Seasonal Event Widgets",
    "audiencecamera",
    "Widgets Audience",
    "fishingWaitAmbient",
    "fishingPierFisherAmbient",
    "fishingBeachFisherAmbient",
    "fishingCoastPathAmbient",
    "fishingForestLakeAmbient",
    "fishingMoorAmbient",
    "Gwylan Request Sample Complete",
    "Gwylan Request Ingredients Complete",
    "Gwylan Ocean Breeze Watch",
    "Gwylan Talk Shop",
    "livestock_overhear",
    "dockoverhear",
    "School Library",
    "Street Follow",
    "Domus Shy Sex",
    "Orphanage Loft Bay Window Watch",
    "Bird Tower Casual Flight 3",
    "Bird Hunt People Watching",
    "Bird Tower Bask",
    "Sam Park Talk 2",
    "Smuggler Pub Wren Chat",
    "Asylum Socialise",
    "Arcade Hang",
    "eventsbeachphallus",
    "livestockTiePunishment",
    "Canteen Lunch",
    "eventsenglishsafe",
    "eventsmathssafe",
    "eventssciencesafe",
    "eventshistorysafe",
    "eventshousekeepingsafe",
    "eventforestsafe",
    "eventbogsafe",
    "eventforestitem",
    "Lake Pots",
    "island_events_category_miscellaneous",
}

SKIP_POOL_EVENT_IDS = {"", "nothing", "wait", "bite", "trash", "clothing"}
INTERACTIVE_INLINE_RE = re.compile(
    r"\[\[|<<(?:link|button|combat|generate|endevent)",
    re.I,
)
ALWAYS_INCLUDE_POOLS = {
    "Fishing Pier Wait Loop",
    "Fishing Beach Wait Loop",
    "Fishing Coast Path Wait Loop",
    "Fishing Forest Lake Wait Loop",
    "Fishing Moor Wait Loop",
    "Mine Explore",
    "Mine Night Talk",
    "Mine Job Mining Event",
    "Mine Job Minecarts Event",
    "Mine Job Cleaning Events",
    "photo_high_events",
    "Temple Confess",
    "eventsschoolcourtyard",
    "eventsschoolhallways",
    "School Detention",
    "eventsmaths",
    "eventsenglish",
    "eventsscience",
    "eventshistory",
    "eventsswimming",
    "eventshousekeeping",
    "npc_pillory_abuse",
    "passouttemperature",
    "Ocean Breeze Work",
    "adultshopclerkevents",
    "Domus House Knock",
    "Danube House Knock",
    "Bird Hunt Event",
    "events_catacombs",
    "events_pirate_deck",
    "events_pirate_cabin",
    "events_pirate_bilge",
    "Lake Ruin Box",
    "Kylar Tease",
}

CANONICAL_NAMED_NPCS = [
    "Robin", "Whitney", "Kylar", "Sydney", "Avery", "Gwylan", "Eden", "Alex",
    "Black Wolf", "Great Hawk", "Bailey", "Leighton", "Doren", "River", "Sirris",
    "Winter", "Mason", "Sam", "Briar", "Charlie", "Darryl", "Niki", "Quinn",
    "Jordan", "Harper", "Landry", "Remy", "Wren", "Morgan", "Ivory Wraith",
    "Zephyr", "Night Monster",
]

CANONICAL_PERSISTENT_NPCS = [
    "hacker",
    "manager",
    "anxious_guard",
    "methodical_guard",
    "relaxed_guard",
    "veteran_guard",
    "scarred_inmate",
    "tattooed_inmate",
]

# (prefix_or_substr, interactionForm, groupId, groupTitle, groupTitleZhCN, defaultLocation, extraTags)
DIRECTORY_CLASSIFICATION: list[tuple[str, str, str, str, str, str, list[str]]] = [
    ("overworld-town/special-robin/", "named-npc", "npc:robin", "Robin", "Robin", "orphanage", ["robin"]),
    ("overworld-town/special-whitney/", "named-npc", "npc:whitney", "Whitney", "Whitney", "school", ["whitney"]),
    ("overworld-town/special-kylar/manor.twee", "storyline", "story:kylar-manor", "Kylar Parents Manor", "Kylar 父母庄园线", "manor", ["kylar", "manor"]),
    ("overworld-town/special-kylar/", "named-npc", "npc:kylar", "Kylar", "Kylar", "school", ["kylar"]),
    ("overworld-town/special-sydney/", "named-npc", "npc:sydney", "Sydney", "Sydney", "temple", ["sydney"]),
    ("overworld-town/special-avery/", "named-npc", "npc:avery", "Avery", "Avery", "town", ["avery"]),
    ("overworld-forest/loc-forestshop/", "named-npc", "npc:gwylan", "Gwylan", "Gwylan", "forest_shop", ["gwylan"]),
    ("overworld-town/special-eden/", "named-npc", "npc:eden", "Eden", "Eden", "town", ["eden"]),
    ("overworld-forest/loc-cabin/", "named-npc", "npc:eden", "Eden", "Eden", "cabin", ["eden"]),
    ("overworld-town/special-alex/", "named-npc", "npc:alex", "Alex", "Alex", "town", ["alex"]),
    ("overworld-plains/loc-farm/", "named-npc", "npc:alex", "Alex", "Alex", "farm", ["alex", "farm"]),
    ("overworld-forest/loc-wolfpack/", "named-npc", "npc:black-wolf", "Black Wolf", "Black Wolf", "wolf_cave", ["black-wolf"]),
    ("overworld-plains/loc-bird/", "named-npc", "npc:great-hawk", "Great Hawk", "Great Hawk", "bird_tower", ["great-hawk"]),
    ("overworld-town/special-doren/", "named-npc", "npc:doren", "Doren", "Doren", "town", ["doren"]),
    ("overworld-town/special-leighton/", "named-npc", "npc:leighton", "Leighton", "Leighton", "school", ["leighton"]),
    ("overworld-town/special-sam/", "named-npc", "npc:sam", "Sam", "Sam", "cafe", ["sam"]),
    ("overworld-underground/special-wren/", "named-npc", "npc:wren", "Wren", "Wren", "smuggler_pub", ["wren"]),
    ("overworld-town/special-nightmares/", "physiology-supernatural", "state:nightmares", "Nightmares", "主题噩梦", "bedroom", ["nightmare"]),
    ("special-fishing/", "occupation-activity", "occupation:fishing", "Fishing", "钓鱼系统", "pier", ["fishing"]),
    ("overworld-town/loc-baitshop/", "occupation-activity", "occupation:fishing", "Fishing & Bait Shop", "钓鱼与渔具店", "baitshop", ["fishing", "baitshop"]),
    ("overworld-town/loc-pier/", "occupation-activity", "occupation:fishing", "Fishing & Pier", "码头与钓鱼", "pier", ["fishing"]),
    ("overworld-town/loc-photography/", "occupation-activity", "occupation:photography", "Photography & Flyers", "摄影棚与高街传单", "studio", ["photography", "niki"]),
    ("overworld-town/loc-cafe/", "occupation-activity", "occupation:cafe", "Ocean Breeze Cafe", "海风咖啡厅", "cafe", ["cafe", "sam"]),
    ("overworld-town/loc-docks/", "occupation-activity", "occupation:docks", "Docks", "码头搬运", "docks", ["docks"]),
    ("overworld-town/loc-market/", "occupation-activity", "occupation:market", "Market Stall", "市场摆摊", "market", ["market"]),
    ("overworld-town/loc-office/", "occupation-activity", "occupation:office", "Office", "写字楼打工", "office", ["office"]),
    ("overworld-town/loc-strip club/", "occupation-activity", "occupation:strip-club", "Strip Club", "脱衣舞俱乐部", "strip_club", ["strip-club", "darryl"]),
    ("overworld-town/loc-brothel/", "occupation-activity", "occupation:brothel", "Brothel", "地下妓院", "brothel", ["brothel", "briar"]),
    ("overworld-town/loc-adultshop/", "occupation-activity", "occupation:adult-shop", "Adult Shop", "成人用品店", "adult_shop", ["adult-shop", "sirris", "sydney"]),
    ("overworld-town/loc-dance-studio/", "occupation-activity", "occupation:dance-studio", "Dance Studio", "舞蹈工作室", "dance_studio", ["dance-studio", "charlie"]),
    ("overworld-town/loc-chalets/", "occupation-activity", "occupation:chalets-spa", "Chalets & Spa", "海滨木屋与水疗中心", "chalets", ["chalets", "manager"]),
    ("overworld-town/loc-spa/", "occupation-activity", "occupation:chalets-spa", "Chalets & Spa", "海滨木屋与水疗中心", "spa", ["spa"]),
    ("overworld-town/loc-pound/", "occupation-activity", "occupation:farm-pound-riding", "Pound & Riding School", "狗场与马术学校", "pound", ["pound"]),
    ("overworld-plains/loc-riding/", "occupation-activity", "occupation:farm-pound-riding", "Pound & Riding School", "狗场与马术学校", "riding_school", ["riding"]),
    ("overworld-town/loc-farmers-centre/", "occupation-activity", "occupation:farm-pound-riding", "Farmers Centre", "农产品中心", "farmers_centre", ["farm"]),
    ("overworld-town/loc-temple/", "storyline", "story:temple", "Temple & Scriptorium", "神殿与抄经室", "temple", ["temple", "jordan"]),
    ("overworld-town/loc-school/", "storyline", "story:school", "School", "校园生活与课程", "school", ["school"]),
    ("overworld-town/loc-home/", "storyline", "story:orphanage-rent", "Orphanage & Rent", "孤儿院与房租", "orphanage", ["orphanage", "bailey"]),
    ("overworld-town/loc-town-hall/", "storyline", "story:town-hall", "Town Hall", "市政厅工程", "town_hall", ["town-hall", "quinn"]),
    ("overworld-town/loc-pub/", "storyline", "story:pub-compound", "Pub & Hacker Line", "酒吧与黑道线索", "pub", ["pub", "landry", "hacker"]),
    ("overworld-town/loc-compound/", "storyline", "story:pub-compound", "Elk Street Compound", "埃尔克街大院", "compound", ["compound", "hacker"]),
    ("overworld-town/loc-museum/", "storyline", "story:museum", "Museum", "博物馆与古董", "museum", ["museum", "winter"]),
    ("overworld-town/loc-hospital/", "storyline", "story:hospital", "Hospital", "医院", "hospital", ["hospital", "harper"]),
    ("overworld-town/loc-police/", "storyline", "story:police", "Police & Pillory", "警局与示众", "police_station", ["police"]),
    ("overworld-underground/special-smuggler/", "storyline", "story:smuggler", "Smuggler", "走私者路线", "smuggler", ["smuggler"]),
    ("overworld-plains/loc-estate/", "storyline", "story:farm-estate", "Remy's Estate", "Remy 庄园", "estate", ["remy", "estate"]),
    ("overworld-forest/loc-lake/ivory/", "named-npc", "npc:ivory-wraith", "Ivory Wraith", "Ivory Wraith", "lake_ruin", ["wraith", "ivory-wraith"]),
    ("overworld-forest/loc-lake/", "storyline", "story:lake-ruins", "Lake & Ruins", "森林湖泊与遗迹", "lake", ["lake"]),
    ("overworld-forest/loc-churchyard/", "storyline", "story:lake-ruins", "Catacombs & Churchyard", "墓园与地下墓穴", "catacombs", ["catacombs"]),
    ("overworld-underground/loc-mines/", "captivity-ending", "captivity:mines", "Reworked Mines", "重构矿井", "mines", ["mines"]),
    ("overworld-town/loc-prison/", "captivity-ending", "captivity:prison", "Prison", "城镇监狱", "prison", ["prison"]),
    ("overworld-forest/loc-asylum/", "captivity-ending", "captivity:asylum", "Asylum", "精神病院", "asylum", ["asylum", "harper"]),
    ("overworld-underground/loc-underground/", "captivity-ending", "captivity:underground", "Underground Brothel", "地下拍卖妓院", "underground", ["underground"]),
    ("overworld-plains/loc-livestock/", "captivity-ending", "captivity:livestock", "Livestock Farm", "Remy 畜牧场", "livestock", ["livestock", "remy"]),
    ("overworld-underground/loc-sewers/", "captivity-ending", "captivity:sewers", "Old Sewers", "旧下水道与 Morgan", "sewers", ["sewers", "morgan"]),
    ("overworld-town/loc-pirates/", "captivity-ending", "captivity:pirates", "Pirate Ship", "Zephyr 海盗船", "pirate_ship", ["pirates", "zephyr"]),
    ("overworld-town/loc-island/", "captivity-ending", "captivity:island", "Lost Island", "神秘孤岛", "island", ["island"]),
    ("overworld-town/loc-monster-tower/", "captivity-ending", "captivity:monster-tentacle", "Monster Tower", "怪物塔", "monster_tower", ["night-monster"]),
    ("overworld-forest/loc-tentacle-world/", "captivity-ending", "captivity:monster-tentacle", "Tentacle World", "触手世界", "tentacle_world", ["tentacle"]),
    ("base-system/pregnancy/", "physiology-supernatural", "state:pregnancy-birth", "Pregnancy & Birth", "怀孕与分娩", "hospital", ["pregnancy"]),
    ("base-system/sleep.twee", "physiology-supernatural", "state:ear-slime", "Ear Slime", "耳史莱姆", "bedroom", ["ear-slime"]),
    ("base-system/transformations.twee", "physiology-supernatural", "state:transformations", "Transformations", "身体转化", "bedroom", ["transformation"]),
    ("base-system/weather/", "physiology-supernatural", "state:temperature-passout", "Temperature Passout", "体温与昏迷", "town", ["passout"]),
    ("special-exhibition/", "physiology-supernatural", "state:exhibition-masturbation", "Exhibitionism", "暴露狂事件", "town", ["exhibition"]),
    ("special-masturbation/", "physiology-supernatural", "state:exhibition-masturbation", "Masturbation", "自慰互动", "bedroom", ["masturbation"]),
    ("overworld-town/loc-bus/thug.twee", "random-encounter", "encounter:street-thugs", "Bailey's Thugs", "Bailey 打手追捕", "bus", ["bailey-thugs", "bailey"]),
    ("overworld-town/loc-bus/", "random-encounter", "encounter:bus", "Bus", "公交车遭遇", "bus", ["bus"]),
    ("overworld-town/loc-street/", "random-encounter", "encounter:street", "Town Street", "城镇街道", "town", ["street"]),
    ("overworld-town/loc-alley/", "random-encounter", "encounter:alley", "Alleyways", "城镇小巷", "alley", ["alley"]),
    ("overworld-town/loc-park/", "random-encounter", "encounter:park", "Park", "公园遭遇", "park", ["park"]),
    ("overworld-town/loc-beach/", "random-encounter", "encounter:beach-sea", "Beach & Sea", "海滩与海域", "beach", ["beach"]),
    ("overworld-town/loc-sea/", "random-encounter", "encounter:beach-sea", "Beach & Sea", "海滩与海域", "sea", ["sea"]),
    ("overworld-forest/loc-forest/", "random-encounter", "encounter:forest", "Forest", "森林遭遇", "forest", ["forest"]),
    ("overworld-forest/loc-bog/", "random-encounter", "encounter:moor-bog", "Moor & Bog", "荒原与沼泽", "bog", ["bog"]),
    ("overworld-plains/loc-moor/", "random-encounter", "encounter:moor-bog", "Moor & Bog", "荒原与沼泽", "moor", ["moor"]),
    ("overworld-plains/loc-coast/", "random-encounter", "encounter:beach-sea", "Coast Path", "海岸小径", "coast_path", ["coast"]),
    ("overworld-plains/loc-maze/", "random-encounter", "encounter:creatures", "Farmlands Maze", "异界迷宫", "maze", ["maze"]),
    ("overworld-underground/loc-cave/", "random-encounter", "encounter:sewers-cave", "Beach Cave & Smugglers", "海滩洞穴", "cave", ["cave"]),
    ("overworld-town/loc-arcade/", "random-encounter", "encounter:arcade", "Arcade", "街机厅", "arcade", ["arcade"]),
    ("overworld-town/loc-domus-homes/", "random-encounter", "encounter:homes-skul", "Homes & Skulduggery", "敲门与潜行", "domus", ["homes"]),
    ("overworld-town/loc-danube-homes/", "random-encounter", "encounter:homes-skul", "Homes & Skulduggery", "敲门与潜行", "danube", ["homes"]),
    ("overworld-town/loc-flats/", "random-encounter", "encounter:homes-skul", "Homes & Skulduggery", "敲门与潜行", "flats", ["homes"]),
    ("overworld-plains/loc-manors/", "random-encounter", "encounter:homes-skul", "Homes & Skulduggery", "敲门与潜行", "farmland", ["manors", "skulduggery"]),
    ("overworld-town/skul-", "random-encounter", "encounter:homes-skul", "Homes & Skulduggery", "敲门与潜行", "town", ["skulduggery"]),
    ("overworld-town/loc-shop/", "occupation-activity", "occupation:shopping-centre", "Shopping Centre", "购物中心与商店街", "shopping_centre", ["shopping"]),
    ("overworld-town/loc-landfill/", "random-encounter", "encounter:landfill", "Landfill", "垃圾填埋场", "landfill", ["landfill"]),
]

CURATED_ENTRY_SPECS: list[dict[str, Any]] = [
    # --- 0.5.11 - 0.5.13.8 Fishing (5 spots + Bait Shop + Whitney Pier Bet) ---
    {"passage": "Fishing Pier Wait", "zh": "码头钓鱼", "form": "occupation-activity", "group": ("occupation:fishing", "Fishing", "钓鱼系统"), "loc": "pier", "setup": {"items": {"fishingRod": True}, "flags": {"fishing": True}}, "tags": ["fishing", "0.5.12"]},
    {"passage": "Fishing Beach Wait", "zh": "海滩钓鱼", "form": "occupation-activity", "group": ("occupation:fishing", "Fishing", "钓鱼系统"), "loc": "beach", "setup": {"items": {"fishingRod": True}, "flags": {"fishing": True}}, "tags": ["fishing", "0.5.12"]},
    {"passage": "Fishing Coast Path Wait", "zh": "海岸小径悬崖钓鱼", "form": "occupation-activity", "group": ("occupation:fishing", "Fishing", "钓鱼系统"), "loc": "coast_path", "setup": {"items": {"fishingRod": True}, "flags": {"fishing": {"locationsFound": ["fishingCoastPath"]}}}, "tags": ["fishing", "0.5.12"]},
    {"passage": "Fishing Forest Lake Wait", "zh": "森林湖泊钓鱼", "form": "occupation-activity", "group": ("occupation:fishing", "Fishing", "钓鱼系统"), "loc": "lake", "setup": {"items": {"fishingRod": True}, "flags": {"fishing": True}}, "tags": ["fishing", "0.5.12"]},
    {"passage": "Fishing Moor Wait", "zh": "荒原湿地钓鱼", "form": "occupation-activity", "group": ("occupation:fishing", "Fishing", "钓鱼系统"), "loc": "moor", "setup": {"items": {"fishingRod": True}, "flags": {"fishing": True}}, "tags": ["fishing", "0.5.12"]},
    {"passage": "Bait Shop", "zh": "渔具店", "form": "occupation-activity", "group": ("occupation:fishing", "Fishing", "钓鱼系统"), "loc": "baitshop", "setup": {"time": {"hour": 12}}, "tags": ["fishing", "baitshop", "0.5.12"]},
    {"passage": "Bait Shop Request", "zh": "渔具店每日鲜鱼悬赏", "form": "occupation-activity", "group": ("occupation:fishing", "Fishing", "钓鱼系统"), "loc": "baitshop", "setup": {"time": {"hour": 12}, "variables": {"daily.fishing.baitShopRequest": "willRequest"}}, "tags": ["fishing", "baitshop", "0.5.12"]},
    {"passage": "Fishing Whitney Pier Bet", "zh": "Whitney 码头钓鱼打赌", "form": "named-npc", "group": ("npc:whitney", "Whitney", "Whitney"), "loc": "pier", "npcs": ["Whitney"], "setup": {"items": {"fishingRod": True}, "flags": {"fishing": True}}, "tags": ["fishing", "whitney", "0.5.13"]},
    {"passage": "Fishing Moor Hawk Hunt", "zh": "荒原垂钓：Great Hawk 俯冲", "form": "named-npc", "group": ("npc:great-hawk", "Great Hawk", "Great Hawk"), "loc": "moor", "npcs": ["Great Hawk"], "tags": ["fishing", "great-hawk", "0.5.12"]},
    # --- 0.5.13 Reworked Mines ---
    {"passage": "Mine Job Mining Intro", "zh": "矿井劳役：采矿入班", "form": "captivity-ending", "group": ("captivity:mines", "Reworked Mines", "重构矿井"), "loc": "mines", "setup": {"flags": {"mine": True}}, "tags": ["mines", "0.5.13"]},
    {"passage": "Mine Job Mining", "zh": "矿井劳役：采矿作业", "form": "captivity-ending", "group": ("captivity:mines", "Reworked Mines", "重构矿井"), "loc": "mines", "setup": {"flags": {"mine": True}}, "tags": ["mines", "0.5.13"]},
    {"passage": "Mine Job Minecarts Intro", "zh": "矿井劳役：推矿车入班", "form": "captivity-ending", "group": ("captivity:mines", "Reworked Mines", "重构矿井"), "loc": "mines", "setup": {"flags": {"mine": True}}, "tags": ["mines", "0.5.13"]},
    {"passage": "Mine Job Minecarts", "zh": "矿井劳役：推矿车", "form": "captivity-ending", "group": ("captivity:mines", "Reworked Mines", "重构矿井"), "loc": "mines", "setup": {"flags": {"mine": True}}, "tags": ["mines", "0.5.13"]},
    {"passage": "Mine Job Cleaning Intro", "zh": "矿井劳役：清理矿区入班", "form": "captivity-ending", "group": ("captivity:mines", "Reworked Mines", "重构矿井"), "loc": "mines", "setup": {"flags": {"mine": True}}, "tags": ["mines", "0.5.13"]},
    {"passage": "Mine Job Cleaning", "zh": "矿井劳役：清理矿区", "form": "captivity-ending", "group": ("captivity:mines", "Reworked Mines", "重构矿井"), "loc": "mines", "setup": {"flags": {"mine": True}}, "tags": ["mines", "0.5.13"]},
    {"passage": "Mine Night", "zh": "矿井营火夜谈与制弹", "form": "captivity-ending", "group": ("captivity:mines", "Reworked Mines", "重构矿井"), "loc": "mines", "setup": {"flags": {"mine": True}}, "tags": ["mines", "0.5.13"]},
    {"passage": "Mine Revolt", "zh": "矿井爆破起义", "form": "captivity-ending", "group": ("captivity:mines", "Reworked Mines", "重构矿井"), "loc": "mines", "risk": "R2", "setup": {"flags": {"mine": {"bomb": {"parts": 0, "progress": 10}, "setup": {"weapons": 1, "map": 1}, "distraction": {"mining": 0, "minecarts": 0, "night": 0}}}}, "tags": ["mines", "0.5.13"]},
    {"passage": "Mine Revolt Bomb", "zh": "矿井爆破闸门胜利", "form": "captivity-ending", "group": ("captivity:mines", "Reworked Mines", "重构矿井"), "loc": "mines", "risk": "R2", "setup": {"flags": {"mine": {"bomb": {"progress": 10}, "setup": {"weapons": 1, "map": 1}}}}, "tags": ["mines", "0.5.13"]},
    {"passage": "Mine Birth", "zh": "矿井内分娩", "form": "physiology-supernatural", "group": ("state:pregnancy-birth", "Pregnancy & Birth", "怀孕与分娩"), "loc": "mines", "risk": "R2", "setup": {"flags": {"mine": True}}, "tags": ["mines", "pregnancy", "0.5.13"]},
    # --- 0.5.13 Temple Scriptorium & Calligraphy ---
    {"passage": "Temple Scriptorium", "zh": "圣殿抄经室", "form": "storyline", "group": ("story:temple", "Temple & Scriptorium", "神殿与抄经室"), "loc": "temple", "setup": {"variables": {"temple_scriptorium_known": 2}}, "tags": ["temple", "scriptorium", "0.5.13"]},
    {"passage": "Temple Scriptorium Search", "zh": "探索寻找圣殿抄经室", "form": "storyline", "group": ("story:temple", "Temple & Scriptorium", "神殿与抄经室"), "loc": "temple", "tags": ["temple", "scriptorium", "0.5.13"]},
    {"passage": "Temple Scriptorium Altar", "zh": "抄经室失落书页与录像带", "form": "storyline", "group": ("story:kylar-manor", "Kylar Parents Manor", "Kylar 父母庄园线"), "loc": "temple", "npcs": ["Kylar"], "setup": {"variables": {"kylar_altar_research": ["library"]}}, "tags": ["temple", "scriptorium", "kylar", "manor", "0.5.13"]},
    {"passage": "Temple Calligraphy Intro", "zh": "圣殿书法初学", "form": "storyline", "group": ("story:temple", "Temple & Scriptorium", "神殿与抄经室"), "loc": "temple", "tags": ["temple", "calligraphy", "0.5.13"]},
    {"passage": "Temple Calligraphy", "zh": "圣殿书法练习", "form": "storyline", "group": ("story:temple", "Temple & Scriptorium", "神殿与抄经室"), "loc": "temple", "setup": {"variables": {"temple_calligraphy": 1}}, "tags": ["temple", "calligraphy", "0.5.13"]},
    {"passage": "Temple Scribe", "zh": "圣殿抄经师进阶抄写", "form": "storyline", "group": ("story:temple", "Temple & Scriptorium", "神殿与抄经室"), "loc": "temple", "setup": {"variables": {"temple_calligraphy": 11}}, "tags": ["temple", "calligraphy", "0.5.13"]},
    # --- 0.5.13 Halloween Pumpkin Competition & Holidays ---
    {"passage": "Park Pumpkin", "zh": "万圣节公园南瓜摊位", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "park", "setup": {"variables": {"halloween": 1}}, "tags": ["halloween", "pumpkin", "0.5.13"]},
    {"passage": "Park Pumpkin Practise", "zh": "万圣节南瓜雕刻练习", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "park", "setup": {"variables": {"halloween": 1, "halloween_pumpkin": 1}}, "tags": ["halloween", "pumpkin", "0.5.13"]},
    {"passage": "Park Pumpkin Competition", "zh": "10 月 30 日万圣节南瓜大赛", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "park", "setup": {"time": {"month": 10, "monthDay": 30, "hour": 10}, "variables": {"halloween": 1}}, "tags": ["halloween", "pumpkin", "0.5.13"]},
    {"passage": "Park Pumpkin Competition Kylar", "zh": "万圣节南瓜大赛：Kylar 分支", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "park", "npcs": ["Kylar"], "setup": {"time": {"month": 10, "monthDay": 30, "hour": 10}, "variables": {"halloween": 1}}, "tags": ["halloween", "pumpkin", "kylar", "0.5.13"]},
    {"passage": "Moor Pumpkin", "zh": "荒原发现野生南瓜种子", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "moor", "tags": ["halloween", "pumpkin", "0.5.13"]},
    {"passage": "Library Pumpkin", "zh": "学校图书馆研读南瓜雕刻", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "school", "setup": {"variables": {"halloween": 1}}, "tags": ["halloween", "pumpkin", "0.5.13"]},
    {"passage": "Temple Scriptorium Pumpkin", "zh": "圣殿抄经室研读南瓜古籍", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "temple", "setup": {"variables": {"halloween": 1}}, "tags": ["halloween", "pumpkin", "0.5.13"]},
    {"passage": "Domus Pumpkins", "zh": "居民区派发雕刻南瓜", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "domus", "setup": {"variables": {"halloween": 1}}, "tags": ["halloween", "pumpkin", "0.5.13"]},
    {"passage": "Robin Trick Hall", "zh": "万圣节陪 Robin 讨糖", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "town", "npcs": ["Robin"], "tags": ["halloween", "robin"]},
    {"passage": "Whitney Trick 1", "zh": "万圣节 Whitney 恶作剧讨糖", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "town", "npcs": ["Whitney"], "tags": ["halloween", "whitney"]},
    {"passage": "Wolf Halloween", "zh": "万圣节湖畔救治伤狼", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "lake", "npcs": ["Black Wolf"], "tags": ["halloween", "black-wolf"]},
    {"passage": "Eden Halloween", "zh": "万圣节 Eden 木屋刻南瓜", "form": "time-weather-festival", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "loc": "cabin", "npcs": ["Eden"], "tags": ["halloween", "eden"]},
    {"passage": "Eden Christmas Meal", "zh": "圣诞节 Eden 木屋大餐", "form": "time-weather-festival", "group": ("festival:christmas", "Christmas", "圣诞节限定"), "loc": "cabin", "npcs": ["Eden"], "tags": ["christmas", "eden"]},
    {"passage": "Bedroom Robin Christmas Wrap", "zh": "圣诞节为 Robin 包装礼物", "form": "time-weather-festival", "group": ("festival:christmas", "Christmas", "圣诞节限定"), "loc": "bedroom", "npcs": ["Robin"], "tags": ["christmas", "robin"]},
    {"passage": "Kylar Christmas", "zh": "圣诞节 Kylar 拜访", "form": "time-weather-festival", "group": ("festival:christmas", "Christmas", "圣诞节限定"), "loc": "orphanage", "npcs": ["Kylar"], "tags": ["christmas", "kylar"]},
    {"passage": "Eden Valentines Bath", "zh": "情人节 Eden 浪漫共浴", "form": "time-weather-festival", "group": ("festival:valentines", "Valentine's Day", "情人节限定"), "loc": "cabin", "npcs": ["Eden"], "tags": ["valentines", "eden"]},
    {"passage": "Avery Valentines", "zh": "情人节 Avery 特别晚宴", "form": "time-weather-festival", "group": ("festival:valentines", "Valentine's Day", "情人节限定"), "loc": "mansion", "npcs": ["Avery"], "tags": ["valentines", "avery"]},
    {"passage": "In Red Light", "zh": "血月森林血柠檬采摘", "form": "time-weather-festival", "group": ("weather:blood-moon", "Blood Moon", "血月限定"), "loc": "forest", "tags": ["blood-moon"]},
    {"passage": "Skyscraper", "zh": "血月 Avery 摩天大楼仪式", "form": "time-weather-festival", "group": ("weather:blood-moon", "Blood Moon", "血月限定"), "loc": "town", "npcs": ["Avery"], "tags": ["blood-moon", "avery"]},
    # --- 0.5.13 Kylar Parents Manor Chain ---
    {"passage": "Manor Garden", "zh": "Kylar 庄园花园", "form": "storyline", "group": ("story:kylar-manor", "Kylar Parents Manor", "Kylar 父母庄园线"), "loc": "manor", "npcs": ["Kylar"], "tags": ["kylar", "manor", "0.5.13"]},
    {"passage": "Manor Hall", "zh": "Kylar 庄园大厅", "form": "storyline", "group": ("story:kylar-manor", "Kylar Parents Manor", "Kylar 父母庄园线"), "loc": "manor", "npcs": ["Kylar"], "tags": ["kylar", "manor", "0.5.13"]},
    {"passage": "Manor Parents Room", "zh": "Kylar 父母房间对质", "form": "storyline", "group": ("story:kylar-manor", "Kylar Parents Manor", "Kylar 父母庄园线"), "loc": "manor", "npcs": ["Kylar"], "tags": ["kylar", "manor", "0.5.13"]},
    {"passage": "Manor Kylar Room", "zh": "Kylar 庄园卧室", "form": "storyline", "group": ("story:kylar-manor", "Kylar Parents Manor", "Kylar 父母庄园线"), "loc": "manor", "npcs": ["Kylar"], "tags": ["kylar", "manor", "0.5.13"]},
    {"passage": "Manor Tape Wake", "zh": "Kylar 庄园录像带（苏醒）", "form": "storyline", "group": ("story:kylar-manor", "Kylar Parents Manor", "Kylar 父母庄园线"), "loc": "manor", "npcs": ["Kylar"], "tags": ["kylar", "manor", "0.5.13"]},
    {"passage": "Manor Tape", "zh": "播放 Kylar 父母秘密录像带", "form": "storyline", "group": ("story:kylar-manor", "Kylar Parents Manor", "Kylar 父母庄园线"), "loc": "manor", "npcs": ["Kylar"], "setup": {"variables": {"kylar_altar_research": ["library", "temple"]}}, "tags": ["kylar", "manor", "0.5.13"]},
    # --- 0.5.11 Niki High-Street Costumed Flyers ---
    {"passage": "Photo", "zh": "Niki 摄影棚", "form": "occupation-activity", "group": ("occupation:photography", "Photography & Flyers", "摄影棚与高街传单"), "loc": "studio", "npcs": ["Niki"], "tags": ["photography", "niki"]},
    {"passage": "Photo High Start", "zh": "高街怪兽装扮发传单打工", "form": "occupation-activity", "group": ("occupation:photography", "Photography & Flyers", "摄影棚与高街传单"), "loc": "high", "npcs": ["Niki"], "tags": ["photography", "niki", "0.5.11"]},
    # --- 0.5.13 Town of Thugs Bus Interceptions ---
    {"passage": "Bus Thug Inspection Leave", "zh": "公交 Bailey 打手搜查（脱身）", "form": "random-encounter", "group": ("encounter:street-thugs", "Bailey's Thugs", "Bailey 打手追捕"), "loc": "bus", "setup": {"variables": {"rentThug": {"anger": 3, "traps": []}}}, "tags": ["bailey-thugs", "bailey", "bus", "0.5.13"]},
    {"passage": "Bus Thug Shakedown Leave", "zh": "公交 Bailey 打手勒索", "form": "random-encounter", "group": ("encounter:street-thugs", "Bailey's Thugs", "Bailey 打手追捕"), "loc": "bus", "risk": "R2", "setup": {"variables": {"rentThug": {"anger": 4, "traps": []}}}, "tags": ["bailey-thugs", "bailey", "bus", "0.5.13"]},
    {"passage": "Bus Thug Extreme 2", "zh": "公交 Bailey 打手极端拦截", "form": "random-encounter", "group": ("encounter:street-thugs", "Bailey's Thugs", "Bailey 打手追捕"), "loc": "bus", "risk": "R2", "setup": {"variables": {"rentThug": {"anger": 5, "traps": []}}}, "tags": ["bailey-thugs", "bailey", "bus", "0.5.13"]},
    # --- Named NPCs (ensure all 32 have crisp direct coverage) ---
    {"passage": "Orphanage", "zh": "孤儿院大厅（Bailey 线）", "form": "named-npc", "group": ("npc:bailey", "Bailey", "Bailey"), "loc": "orphanage", "npcs": ["Bailey"], "tags": ["bailey"]},
    {"passage": "Rent Intro", "zh": "Bailey 每周讨租", "form": "named-npc", "group": ("npc:bailey", "Bailey", "Bailey"), "loc": "orphanage", "npcs": ["Bailey"], "tags": ["bailey", "rent"]},
    {"passage": "Dancing Lesson Job Intro", "zh": "Charlie 舞蹈演出外包介绍", "form": "named-npc", "group": ("npc:charlie", "Charlie", "Charlie"), "loc": "dance_studio", "npcs": ["Charlie"], "tags": ["charlie"]},
    {"passage": "Dance Job Ask", "zh": "向 Charlie 询问贵族派对演出", "form": "named-npc", "group": ("npc:charlie", "Charlie", "Charlie"), "loc": "dance_studio", "npcs": ["Charlie"], "tags": ["charlie"]},
    {"passage": "Bartending VIP Darryl", "zh": "Darryl VIP 吧台互动", "form": "named-npc", "group": ("npc:darryl", "Darryl", "Darryl"), "loc": "strip_club", "npcs": ["Darryl"], "tags": ["darryl"]},
    {"passage": "Strip Club Management", "zh": "与 Darryl 洽谈俱乐部排班", "form": "named-npc", "group": ("npc:darryl", "Darryl", "Darryl"), "loc": "strip_club", "npcs": ["Darryl"], "tags": ["darryl"]},
    {"passage": "Briar's Office", "zh": "Briar 地下妓院办公室", "form": "named-npc", "group": ("npc:briar", "Briar", "Briar"), "loc": "brothel", "npcs": ["Briar"], "tags": ["briar"]},
    {"passage": "Briar Machine Ask", "zh": "Briar 后台性爱机器维修委托", "form": "named-npc", "group": ("npc:briar", "Briar", "Briar"), "loc": "brothel", "npcs": ["Briar"], "tags": ["briar"]},
    {"passage": "Temple Jordan Intro", "zh": "Jordan 圣殿迎新指引", "form": "named-npc", "group": ("npc:jordan", "Jordan", "Jordan"), "loc": "temple", "npcs": ["Jordan"], "tags": ["jordan", "temple"]},
    {"passage": "Pub Landry", "zh": "Landry 酒吧暗线情报交易", "form": "named-npc", "group": ("npc:landry", "Landry", "Landry"), "loc": "pub", "npcs": ["Landry"], "tags": ["landry"]},
    {"passage": "Pub Fame Intro", "zh": "Landry 引荐黑客 Mickey", "form": "named-npc", "group": ("npc:landry", "Landry", "Landry"), "loc": "pub", "npcs": ["Landry", "hacker"], "tags": ["landry", "hacker"]},
    {"passage": "Sewers Morgan", "zh": "旧下水道 Morgan 照料与疯癫互动", "form": "named-npc", "group": ("npc:morgan", "Morgan", "Morgan"), "loc": "sewers", "npcs": ["Morgan"], "tags": ["morgan", "sewers"]},
    {"passage": "Town Hall", "zh": "市政厅大厅（Quinn 镇长线）", "form": "named-npc", "group": ("npc:quinn", "Quinn", "Quinn"), "loc": "town_hall", "npcs": ["Quinn"], "tags": ["quinn", "town-hall"]},
    {"passage": "Town Hall Ask", "zh": "与镇长 Quinn 洽谈公共工程", "form": "named-npc", "group": ("npc:quinn", "Quinn", "Quinn"), "loc": "town_hall", "npcs": ["Quinn"], "tags": ["quinn", "town-hall"]},
    {"passage": "Estate Entrance", "zh": "Remy 荒原庄园入口", "form": "named-npc", "group": ("npc:remy", "Remy", "Remy"), "loc": "estate", "npcs": ["Remy"], "tags": ["remy"]},
    {"passage": "Adult Shop Approach Sirris", "zh": "与 Sirris 重建成人用品店", "form": "named-npc", "group": ("npc:sirris", "Sirris", "Sirris"), "loc": "adult_shop", "npcs": ["Sirris"], "tags": ["sirris"]},
    {"passage": "Museum", "zh": "Winter 博物馆古董鉴赏", "form": "named-npc", "group": ("npc:winter", "Winter", "Winter"), "loc": "museum", "npcs": ["Winter"], "tags": ["winter", "museum"]},
    {"passage": "Lake Underwater", "zh": "湖底水下废墟（Ivory Wraith 领域）", "form": "named-npc", "group": ("npc:ivory-wraith", "Ivory Wraith", "Ivory Wraith"), "loc": "lake_ruin", "npcs": ["Ivory Wraith"], "tags": ["wraith", "ivory-wraith"]},
    {"passage": "Schism", "zh": "《Schism》Ivory Wraith 往昔闪回", "form": "named-npc", "group": ("npc:ivory-wraith", "Ivory Wraith", "Ivory Wraith"), "loc": "lake_ruin", "npcs": ["Ivory Wraith"], "risk": "R2", "tags": ["wraith", "ivory-wraith"]},
    {"passage": "Pirate Zephyr", "zh": "Zephyr 船长海盗船对话", "form": "named-npc", "group": ("npc:zephyr", "Zephyr", "Zephyr"), "loc": "pirate_ship", "npcs": ["Zephyr"], "tags": ["zephyr", "pirates"]},
    {"passage": "Monster Tower", "zh": "Night Monster 怪物塔囚禁", "form": "named-npc", "group": ("npc:night-monster", "Night Monster", "Night Monster"), "loc": "monster_tower", "npcs": ["Night Monster"], "risk": "R2", "tags": ["night-monster"]},
    {"passage": "Street Monster 2", "zh": "夜晚街道遭遇 Night Monster", "form": "named-npc", "group": ("npc:night-monster", "Night Monster", "Night Monster"), "loc": "town", "npcs": ["Night Monster"], "risk": "R2", "tags": ["night-monster"]},
    {"passage": "Bird Tower", "zh": "Great Hawk 荒原鹰塔", "form": "named-npc", "group": ("npc:great-hawk", "Great Hawk", "Great Hawk"), "loc": "bird_tower", "npcs": ["Great Hawk"], "tags": ["great-hawk"]},
    {"passage": "Wolf Cave", "zh": "Black Wolf 森林狼洞", "form": "named-npc", "group": ("npc:black-wolf", "Black Wolf", "Black Wolf"), "loc": "wolf_cave", "npcs": ["Black Wolf"], "tags": ["black-wolf"]},
    {"passage": "Mason Lake Intro", "zh": "Mason 湖边隐秘偶遇", "form": "named-npc", "group": ("npc:mason", "Mason", "Mason"), "loc": "lake", "npcs": ["Mason"], "tags": ["mason"]},
    {"passage": "Doren Intro", "zh": "Doren 课后拜访", "form": "named-npc", "group": ("npc:doren", "Doren", "Doren"), "loc": "school", "npcs": ["Doren"], "tags": ["doren"]},
    {"passage": "Leighton Club Blackmail", "zh": "Leighton 校长办公室勒索事件", "form": "named-npc", "group": ("npc:leighton", "Leighton", "Leighton"), "loc": "school", "npcs": ["Leighton"], "risk": "R2", "tags": ["leighton"]},
    {"passage": "Sam Park Talk 2", "zh": "Sam 公园散步喂鸭子", "form": "named-npc", "group": ("npc:sam", "Sam", "Sam"), "loc": "park", "npcs": ["Sam"], "tags": ["sam"]},
    {"passage": "Doctor Harper's Office", "zh": "Harper 医生周五心理诊室", "form": "named-npc", "group": ("npc:harper", "Harper", "Harper"), "loc": "hospital", "npcs": ["Harper"], "tags": ["harper"]},
    # --- 8 Persistent NPCs (setup.perName) ---
    {"passage": "Orphanage Hacker", "zh": "黑客 Mickey 初次联络（孤儿院）", "form": "named-npc", "group": ("npc:hacker", "Mickey (Hacker)", "黑客 Mickey"), "loc": "orphanage", "npcs": ["hacker"], "tags": ["hacker", "mickey", "persistent-npc"]},
    {"passage": "Chalets Intro", "zh": "职场主管 Manager（海滨木屋）", "form": "named-npc", "group": ("npc:manager", "Manager", "职场主管 Manager"), "loc": "chalets", "npcs": ["manager"], "tags": ["manager", "persistent-npc"]},
    {"passage": "Prison Intro", "zh": "监狱入狱（紧张/散漫狱警初见）", "form": "captivity-ending", "group": ("captivity:prison", "Prison", "城镇监狱"), "loc": "prison", "npcs": ["anxious_guard", "relaxed_guard", "veteran_guard"], "tags": ["prison", "anxious_guard", "relaxed_guard", "veteran_guard", "persistent-npc"]},
    {"passage": "Prison Canteen", "zh": "监狱食堂（刻板狱警与纹身/伤疤囚友）", "form": "captivity-ending", "group": ("captivity:prison", "Prison", "城镇监狱"), "loc": "prison", "npcs": ["methodical_guard", "scarred_inmate", "tattooed_inmate"], "tags": ["prison", "methodical_guard", "scarred_inmate", "tattooed_inmate", "persistent-npc"]},
    {"passage": "Prison Beach Wren", "zh": "监狱海滩放风与 Wren 交易", "form": "captivity-ending", "group": ("captivity:prison", "Prison", "城镇监狱"), "loc": "prison", "npcs": ["Wren", "anxious_guard", "methodical_guard", "relaxed_guard", "veteran_guard", "scarred_inmate"], "tags": ["prison", "wren", "persistent-npc"]},
    # --- Pregnancy, Birth, Ear Slime, Captivity & Creatures ---
    {"passage": "SleepSlimeEventObey", "zh": "耳史莱姆睡前指令：选择服从", "form": "physiology-supernatural", "group": ("state:ear-slime", "Ear Slime", "耳史莱姆"), "loc": "bedroom", "tags": ["ear-slime"]},
    {"passage": "SleepSlimeEventDefy", "zh": "耳史莱姆睡前指令：选择反抗", "form": "physiology-supernatural", "group": ("state:ear-slime", "Ear Slime", "耳史莱姆"), "loc": "bedroom", "tags": ["ear-slime"]},
    {"passage": "School Lesson Slime", "zh": "耳史莱姆课堂强制失控事件", "form": "physiology-supernatural", "group": ("state:ear-slime", "Ear Slime", "耳史莱姆"), "loc": "school", "tags": ["ear-slime", "school"]},
    {"passage": "GiveBirth", "zh": "常规分娩触发总入口", "form": "physiology-supernatural", "group": ("state:pregnancy-birth", "Pregnancy & Birth", "怀孕与分娩"), "loc": "hospital", "risk": "R2", "tags": ["pregnancy"]},
    {"passage": "Pregnancy Birth Hospital", "zh": "医院分娩", "form": "physiology-supernatural", "group": ("state:pregnancy-birth", "Pregnancy & Birth", "怀孕与分娩"), "loc": "hospital", "risk": "R2", "tags": ["pregnancy"]},
    {"passage": "Pregnancy Birth Hospital Alex", "zh": "医院分娩（Alex 陪同）", "form": "physiology-supernatural", "group": ("state:pregnancy-birth", "Pregnancy & Birth", "怀孕与分娩"), "loc": "hospital", "npcs": ["Alex"], "risk": "R2", "tags": ["pregnancy", "alex"]},
    {"passage": "Pregnancy Birth Wolf Rescue", "zh": "狼群洞穴产子", "form": "physiology-supernatural", "group": ("state:pregnancy-birth", "Pregnancy & Birth", "怀孕与分娩"), "loc": "wolf_cave", "npcs": ["Black Wolf"], "risk": "R2", "tags": ["pregnancy", "black-wolf"]},
    {"passage": "Childrens Home", "zh": "孤儿院育儿室互动", "form": "physiology-supernatural", "group": ("state:pregnancy-birth", "Pregnancy & Birth", "怀孕与分娩"), "loc": "orphanage", "tags": ["pregnancy", "children"]},
    {"passage": "Farm Cottage Nighttime Nursery", "zh": "Alex 农舍夜间育儿室", "form": "physiology-supernatural", "group": ("state:pregnancy-birth", "Pregnancy & Birth", "怀孕与分娩"), "loc": "farm", "npcs": ["Alex"], "tags": ["pregnancy", "alex"]},
    {"passage": "Wolf Cave Hurt Pup", "zh": "照顾受伤的小狼崽", "form": "named-npc", "group": ("npc:black-wolf", "Black Wolf", "Black Wolf"), "loc": "wolf_cave", "npcs": ["Black Wolf"], "tags": ["black-wolf", "0.5.11"]},
    {"passage": "Asylum Intro", "zh": "森林精神病院收治开端", "form": "captivity-ending", "group": ("captivity:asylum", "Asylum", "精神病院"), "loc": "asylum", "npcs": ["Harper"], "risk": "R2", "tags": ["asylum", "captivity"]},
    {"passage": "Underground Intro", "zh": "地下拍卖妓院囚禁开端", "form": "captivity-ending", "group": ("captivity:underground", "Underground Brothel", "地下拍卖妓院"), "loc": "underground", "risk": "R2", "tags": ["underground", "captivity"]},
    {"passage": "Livestock Intro", "zh": "Remy 畜牧场囚禁开端", "form": "captivity-ending", "group": ("captivity:livestock", "Livestock Farm", "Remy 畜牧场"), "loc": "livestock", "npcs": ["Remy"], "risk": "R2", "tags": ["livestock", "captivity"]},
    {"passage": "Sewers Intro", "zh": "旧下水道坠落开端", "form": "captivity-ending", "group": ("captivity:sewers", "Old Sewers", "旧下水道与 Morgan"), "loc": "sewers", "npcs": ["Morgan"], "risk": "R2", "tags": ["sewers", "captivity"]},
    {"passage": "Pirate Intro", "zh": "Zephyr 海盗船俘虏开端", "form": "captivity-ending", "group": ("captivity:pirates", "Pirate Ship", "Zephyr 海盗船"), "loc": "pirate_ship", "npcs": ["Zephyr"], "risk": "R2", "tags": ["pirates", "captivity"]},
    {"passage": "Island", "zh": "神秘海岛流落探索", "form": "captivity-ending", "group": ("captivity:island", "Lost Island", "神秘孤岛"), "loc": "island", "risk": "R2", "tags": ["island", "captivity"]},
    {"passage": "Tentacle World Intro", "zh": "触手世界坠入开端", "form": "captivity-ending", "group": ("captivity:monster-tentacle", "Tentacle World", "触手世界"), "loc": "tentacle_world", "risk": "R2", "tags": ["tentacle", "captivity"]},
    {"passage": "Forest Fox Nest Watch", "zh": "森林野狐巢穴观察", "form": "random-encounter", "group": ("encounter:creatures", "Creatures & Parasites", "异种与野生动物遭遇"), "loc": "forest", "tags": ["fox", "stray-fox", "creature"]},
    {"passage": "Forest Plant Sex", "zh": "森林食人花缠绕遭遇", "form": "random-encounter", "group": ("encounter:creatures", "Creatures & Parasites", "异种与野生动物遭遇"), "loc": "forest", "risk": "R2", "tags": ["plant-person", "plant", "creature"]},
    {"passage": "Lake Swarm", "zh": "湖泊虫群/水下史莱姆遭遇", "form": "random-encounter", "group": ("encounter:creatures", "Creatures & Parasites", "异种与野生动物遭遇"), "loc": "lake", "risk": "R2", "tags": ["swarm", "slime", "creature"]},
    {"passage": "Passout Danube Street Dog", "zh": "街头昏迷：流浪狗遭遇", "form": "random-encounter", "group": ("encounter:creatures", "Creatures & Parasites", "异种与野生动物遭遇"), "loc": "danube", "risk": "R2", "tags": ["stray-dog", "dog", "creature"]},
    {"passage": "Moor Lurker Cave", "zh": "荒原潜伏者洞穴", "form": "random-encounter", "group": ("encounter:creatures", "Creatures & Parasites", "异种与野生动物遭遇"), "loc": "moor", "risk": "R2", "tags": ["lurker", "creature"]},
    {"passage": "Nude Masturbation", "zh": "裸体自慰触发入口", "form": "physiology-supernatural", "group": ("state:exhibition-masturbation", "Exhibition & Masturbation", "暴露与自慰事件"), "loc": "bedroom", "risk": "R2", "tags": ["masturbation"]},
    {"passage": "Bath Masturbation", "zh": "浴室自慰触发入口", "form": "physiology-supernatural", "group": ("state:exhibition-masturbation", "Exhibition & Masturbation", "暴露与自慰事件"), "loc": "bathroom", "risk": "R2", "tags": ["masturbation"]},
]

WIDGET_ENTRY_SPECS: list[dict[str, Any]] = [
    {"widget": "angelTransform", "title": "Angel Transformation", "zh": "天使转化激活", "group": ("state:transformations", "Transformations", "身体转化"), "form": "physiology-supernatural", "setup": {"flags": {"transformations": {"angel": 6}}}, "tags": ["transformation", "angel"]},
    {"widget": "fallenTransform", "title": "Fallen Angel Transformation", "zh": "堕天使转化激活", "group": ("state:transformations", "Transformations", "身体转化"), "form": "physiology-supernatural", "setup": {"flags": {"transformations": {"fallenangel": 2}}}, "tags": ["transformation", "fallen-angel"]},
    {"widget": "demonTransform", "title": "Demon Transformation", "zh": "恶魔转化激活", "group": ("state:transformations", "Transformations", "身体转化"), "form": "physiology-supernatural", "setup": {"flags": {"transformations": {"demon": 6}}}, "tags": ["transformation", "demon"]},
    {"widget": "wolfTransform", "title": "Wolf Transformation", "zh": "狼人转化激活", "group": ("state:transformations", "Transformations", "身体转化"), "form": "physiology-supernatural", "setup": {"flags": {"transformations": {"wolf": 6}}}, "tags": ["transformation", "wolf"]},
    {"widget": "catTransform", "title": "Cat Transformation", "zh": "猫娘转化激活", "group": ("state:transformations", "Transformations", "身体转化"), "form": "physiology-supernatural", "setup": {"flags": {"transformations": {"cat": 6}}}, "tags": ["transformation", "cat"]},
    {"widget": "cowTransform", "title": "Cow Transformation", "zh": "乳牛转化激活", "group": ("state:transformations", "Transformations", "身体转化"), "form": "physiology-supernatural", "setup": {"flags": {"transformations": {"cow": 6}}}, "tags": ["transformation", "cow"]},
    {"widget": "harpyTransform", "title": "Harpy Transformation", "zh": "鹰身女妖转化激活", "group": ("state:transformations", "Transformations", "身体转化"), "form": "physiology-supernatural", "setup": {"flags": {"transformations": {"harpy": 6}}}, "tags": ["transformation", "harpy"]},
    {"widget": "foxTransform", "title": "Fox Transformation", "zh": "狐妖转化激活", "group": ("state:transformations", "Transformations", "身体转化"), "form": "physiology-supernatural", "setup": {"flags": {"transformations": {"fox": 6}}}, "tags": ["transformation", "fox"]},
    {"widget": "setSlimeSleepEvents", "title": "Ear Slime Sleep Command", "zh": "耳史莱姆睡前强制指令", "group": ("state:ear-slime", "Ear Slime", "耳史莱姆"), "form": "physiology-supernatural", "setup": {"location": "bedroom", "variables": {"earSlime": {"corruption": 50}}}, "tags": ["ear-slime"]},
    {"widget": "slimeWakeAlleyway", "title": "Ear Slime Wake: Alleyway Sleepwalk", "zh": "耳史莱姆梦游醒在小巷", "group": ("state:ear-slime", "Ear Slime", "耳史莱姆"), "form": "physiology-supernatural", "setup": {"location": "alley"}, "tags": ["ear-slime"]},
    {"widget": "slimeWakeMasturbation", "title": "Ear Slime Wake: Compulsive Masturbation", "zh": "耳史莱姆醒后强迫自慰", "group": ("state:ear-slime", "Ear Slime", "耳史莱姆"), "form": "physiology-supernatural", "setup": {"location": "bedroom"}, "tags": ["ear-slime"]},
    {"widget": "slimeWakeBodyliquid", "title": "Ear Slime Wake: Bodyliquid Task", "zh": "耳史莱姆醒后体液任务结算", "group": ("state:ear-slime", "Ear Slime", "耳史莱姆"), "form": "physiology-supernatural", "setup": {"location": "bedroom"}, "tags": ["ear-slime"]},
    {"widget": "classRoomEarSlime", "title": "Ear Slime Classroom Override", "zh": "耳史莱姆课堂翘课控制", "group": ("state:ear-slime", "Ear Slime", "耳史莱姆"), "form": "physiology-supernatural", "setup": {"location": "school"}, "tags": ["ear-slime", "school"]},
    {"widget": "passouttemperature", "title": "Temperature Extremes Passout", "zh": "极寒/酷暑昏迷池容器", "group": ("state:temperature-passout", "Temperature Passout", "体温昏迷"), "form": "physiology-supernatural", "setup": {"location": "town", "temporary": {"passout": "cold"}}, "tags": ["passout", "temperature"]},
    {"widget": "man-stalk", "title": "Street Stalker Chase Engine", "zh": "尾随与追逐遭遇容器", "group": ("encounter:creatures", "Creatures & Stalking", "尾随与野生遭遇"), "form": "random-encounter", "setup": {"location": "town"}, "tags": ["stalk"]},
    {"widget": "nightmareCheck", "title": "Nightmare Sleep Redirection", "zh": "睡前噩梦随机劫持触发器", "group": ("state:nightmares", "Nightmares", "主题噩梦"), "form": "physiology-supernatural", "setup": {"location": "bedroom", "variables": {"nightmares": 1}}, "tags": ["nightmare"]},
    {"widget": "halloweenkylar", "title": "Kylar Halloween Start", "zh": "万圣节 Kylar 树林幽会", "group": ("festival:halloween", "Halloween", "万圣节与南瓜大赛"), "form": "time-weather-festival", "setup": {"location": "forest", "npcs": ["Kylar"]}, "tags": ["halloween", "kylar"]},
]

POOL_TITLE_OVERRIDES: dict[str, tuple[str, str, list[str]]] = {
    "thugAmbush": ("Bailey Thugs: Street Ambush", "Bailey 打手街头伏击", ["bailey-thugs", "bailey"]),
    "thugRentIntro": ("Bailey Thugs: Rent Debt Confrontation", "Bailey 欠租打手首次现身", ["bailey-thugs", "bailey"]),
    "thugTrapCar": ("Bailey Thugs: Trap Car Blockade", "Bailey 打手车辆封堵陷阱", ["bailey-thugs", "bailey"]),
    "thugPersistent": ("Bailey Thugs: Persistent Pursuit", "Bailey 打手紧追不舍", ["bailey-thugs", "bailey"]),
    "thugWander": ("Bailey Thugs: Street Patrol Sighting", "Bailey 打手街头巡逻撞见", ["bailey-thugs", "bailey"]),
    "thugStalk": ("Bailey Thugs: Street Stalking", "Bailey 打手暗中尾随", ["bailey-thugs", "bailey"]),
    "thugPatrol": ("Bailey Thugs: District Patrol", "Bailey 打手片区搜捕", ["bailey-thugs", "bailey"]),
    "thugHound": ("Bailey Thugs: Hound Pursuit", "Bailey 打手恶犬追逐", ["bailey-thugs", "bailey", "stray-dog"]),
    "thugStalkDuo": ("Bailey Thugs: Duo Stalking", "Bailey 双打手尾随", ["bailey-thugs", "bailey"]),
    "thugConfront": ("Bailey Thugs: Max Anger Confrontation", "Bailey 打手满怒当面围堵", ["bailey-thugs", "bailey"]),
    "thugExhibition": ("Bailey Thugs: Exposed Humiliation", "Bailey 打手围观裸露羞辱", ["bailey-thugs", "bailey"]),
    "streetAlex1": ("Street: Alex Cafe Encounter", "街头偶遇：咖啡厅撞见 Alex", ["alex"]),
    "streetMilking": ("Street: Overfull Breast Milking", "街头：母乳胀满被好心协助挤奶", ["lactation", "0.5.13"]),
    "starfishperformer": ("Starfish Street: Sunny Performer", "星鱼街：晴天街头艺人", ["starfish-street", "0.5.13"]),
    "starfishmusician": ("Starfish Street: Street Musician", "星鱼街：街头音乐家", ["starfish-street", "0.5.13"]),
    "whitneyBet": ("Fishing Pier: Whitney Bet", "码头钓鱼：Whitney 打赌", ["fishing", "whitney", "0.5.13"]),
    "whitneyArrive": ("Fishing Pier: Whitney Arrives", "码头钓鱼：Whitney 到场", ["fishing", "whitney", "0.5.13"]),
    "whitneyCiderOffer": ("Fishing Pier: Whitney Cider Offer", "码头钓鱼：Whitney 请喝苹果酒", ["fishing", "whitney", "0.5.13"]),
    "hawkHunt": ("Fishing Moor: Great Hawk Hunt", "荒原钓鱼：Great Hawk 猎食俯冲", ["fishing", "great-hawk", "0.5.12"]),
    "lurkerStart": ("Fishing Moor: Lurker Approach", "荒原钓鱼：潜伏者靠近", ["fishing", "lurker", "creature"]),
    "lurkerAttack": ("Fishing Moor: Lurker Attack", "荒原钓鱼：潜伏者袭击", ["fishing", "lurker", "creature"]),
    "catStart": ("Fishing Moor: Wild Cat Approach", "荒原钓鱼：野猫靠近", ["fishing", "stray-cat", "creature"]),
    "catAttack": ("Fishing Moor: Wild Cat Attack", "荒原钓鱼：野猫袭击", ["fishing", "stray-cat", "creature"]),
    "foxArrive": ("Fishing Moor: Stray Fox Arrives", "荒原钓鱼：狐狸偷鱼来访", ["fishing", "stray-fox", "creature"]),
    "plantPersonStart": ("Fishing Forest Lake: Plant Person", "森林湖钓鱼：植物人出现", ["fishing", "plant-person", "creature"]),
    "plantPersonEncounter": ("Fishing Forest Lake: Plant Person Encounter", "森林湖钓鱼：植物人互动", ["fishing", "plant-person", "creature"]),
    "lakeSwarm": ("Fishing Forest Lake: Swarm", "森林湖钓鱼：虫群袭击", ["fishing", "swarm", "slime", "creature"]),
    "tentacles": ("Fishing Pier: Tentacle Ambush", "码头钓鱼：水下触手袭击", ["fishing", "tentacle", "creature"]),
    "pierSwarm": ("Fishing Pier: Swarm", "码头钓鱼：海虫群袭击", ["fishing", "swarm", "creature"]),
    "beachNightTentacles": ("Fishing Beach: Night Tentacles", "海滩夜钓：海滩触手", ["fishing", "tentacle", "creature"]),
    "beachDog": ("Fishing Beach: Stray Dog", "海滩钓鱼：流浪狗偷鱼", ["fishing", "stray-dog", "creature"]),
    "nightDog": ("Fishing Beach: Night Stray Dog", "海滩夜钓：夜犬袭扰", ["fishing", "stray-dog", "creature"]),
    "wraithIntro": ("Ivory Wraith: Street/Sewer Mimic Encounter", "Ivory Wraith 伪装现身", ["wraith", "ivory-wraith", "creature"]),
    "shackOwnerBreak": ("Fishing Pier: Bait Shop Owner Break", "码头钓鱼：渔具店老板午休交谈", ["fishing", "baitshop", "0.5.12"]),
    "fisherCliffTipOffer": ("Fishing: Cliff Spot Secret Tip", "钓鱼：老渔夫透露海岸小径密点", ["fishing", "0.5.12"]),
}

POOL_META_OVERRIDES: dict[str, tuple[str, str, str, str, str]] = {
    "eventsstreet": ("random-encounter", "encounter:street", "Town Street", "城镇街道", "Domus Street"),
    "Fishing Pier Wait Loop": ("occupation-activity", "occupation:fishing", "Fishing", "钓鱼系统", "Fishing Pier Wait"),
    "Fishing Beach Wait Loop": ("occupation-activity", "occupation:fishing", "Fishing", "钓鱼系统", "Fishing Beach Wait"),
    "Fishing Coast Path Wait Loop": ("occupation-activity", "occupation:fishing", "Fishing", "钓鱼系统", "Fishing Coast Path Wait"),
    "Fishing Forest Lake Wait Loop": ("occupation-activity", "occupation:fishing", "Fishing", "钓鱼系统", "Fishing Forest Lake Wait"),
    "Fishing Moor Wait Loop": ("occupation-activity", "occupation:fishing", "Fishing", "钓鱼系统", "Fishing Moor Wait"),
    "photo_high_events": ("occupation-activity", "occupation:photography", "Photography & Flyers", "摄影棚与高街传单", "Photo High Start"),
    "Mine Explore": ("captivity-ending", "captivity:mines", "Reworked Mines", "重构矿井", "Mine"),
    "Mine Night Talk": ("captivity-ending", "captivity:mines", "Reworked Mines", "重构矿井", "Mine Night"),
    "Mine Job Mining Event": ("captivity-ending", "captivity:mines", "Reworked Mines", "重构矿井", "Mine Job Mining"),
    "Mine Job Minecarts Event": ("captivity-ending", "captivity:mines", "Reworked Mines", "重构矿井", "Mine Job Minecarts"),
    "Mine Job Cleaning Events": ("captivity-ending", "captivity:mines", "Reworked Mines", "重构矿井", "Mine Job Cleaning"),
    "npc_pillory_abuse": ("captivity-ending", "captivity:pillory", "Town Pillory", "城镇颈手枷示众", "Pillory"),
    "passouttemperature": ("physiology-supernatural", "state:temperature-passout", "Temperature Passout", "体温昏迷", ""),
    "Temple Confess": ("storyline", "story:temple", "Temple & Scriptorium", "神殿与抄经室", "Temple"),
    "eventsschoolcourtyard": ("storyline", "story:school", "School", "校园生活与课程", "School Courtyard"),
    "eventsschoolhallways": ("storyline", "story:school", "School", "校园生活与课程", "School Hallways"),
    "School Detention": ("storyline", "story:school", "School", "校园生活与课程", "School Detention"),
    "Canteen Lunch": ("storyline", "story:school", "School", "校园生活与课程", "School Canteen"),
    "eventsmaths": ("storyline", "story:school", "School", "校园生活与课程", "Maths Lesson"),
    "eventsenglish": ("storyline", "story:school", "School", "校园生活与课程", "English Lesson"),
    "eventsscience": ("storyline", "story:school", "School", "校园生活与课程", "Science Lesson"),
    "eventshistory": ("storyline", "story:school", "School", "校园生活与课程", "History Lesson"),
    "eventsswimming": ("storyline", "story:school", "School", "校园生活与课程", "Swimming Lesson"),
    "eventshousekeeping": ("storyline", "story:school", "School", "校园生活与课程", "Housekeeping Lesson"),
    "Ocean Breeze Work": ("occupation-activity", "occupation:cafe", "Ocean Breeze Cafe", "海风咖啡厅", "Ocean Breeze"),
    "adultshopclerkevents": ("occupation-activity", "occupation:adult-shop", "Adult Shop", "成人用品店", "Adult Shop"),
    "Asylum Socialise": ("captivity-ending", "captivity:asylum", "Asylum", "精神病院", "Asylum"),
    "Bird Hunt Event": ("named-npc", "npc:great-hawk", "Great Hawk", "Great Hawk", "Bird Tower"),
    "Bird Tower Casual Flight 3": ("named-npc", "npc:great-hawk", "Great Hawk", "Great Hawk", "Bird Tower"),
    "Kylar Tease": ("named-npc", "npc:kylar", "Kylar", "Kylar", "School Courtyard"),
    "Sam Park Talk 2": ("named-npc", "npc:sam", "Sam", "Sam", "Park"),
    "Gwylan Talk Shop": ("named-npc", "npc:gwylan", "Gwylan", "Gwylan", "Forest Shop"),
    "wolfcaveevent": ("named-npc", "npc:black-wolf", "Black Wolf", "Black Wolf", "Wolf Cave"),
    "kylarwatched": ("named-npc", "npc:kylar", "Kylar", "Kylar", "Domus Street"),
    "bloodmoonTouristBeach": ("time-weather-festival", "weather:blood-moon", "Blood Moon", "血月限定", "Beach"),
}

CREATURE_KEYWORDS: list[tuple[str, str]] = [
    ("wraith", "wraith"),
    ("lurker", "lurker"),
    ("dog", "stray-dog"),
    ("hound", "stray-dog"),
    ("cat", "stray-cat"),
    ("fox", "stray-fox"),
    ("tentacle", "tentacle"),
    ("plant", "plant-person"),
    ("slime", "slime"),
    ("swarm", "swarm"),
]


def _humanize_identifier(raw: str) -> str:
    spaced = re.sub(r"([a-z])([A-Z])", r"\1 \2", raw)
    spaced = spaced.replace("_", " ").replace("-", " ")
    return " ".join(part.capitalize() if part.islower() else part for part in spaced.split()) or raw


def _read_json_if_exists(path: Path | None) -> dict[str, Any]:
    if path is None or not path.is_file():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def _extract_npc_lists(passages: list[dict[str, Any]]) -> tuple[list[str], list[str]]:
    named: list[str] = []
    persistent: list[str] = []
    for p in passages:
        if "variables-static" not in p["file"]:
            continue
        body = p["body"]
        m_npc = NPC_LIST_RE.search(body)
        if m_npc:
            named = STRING_LITERAL_RE.findall(m_npc.group(1))
        m_per = PER_NAME_RE.search(body)
        if m_per:
            persistent = STRING_LITERAL_RE.findall(m_per.group(1))
    return named or list(CANONICAL_NAMED_NPCS), persistent or list(CANONICAL_PERSISTENT_NPCS)


def _classify_file(file_path: str) -> tuple[str, str, str, str, str, list[str]]:
    for prefix, form, group_id, group_title, group_zh, loc, tags in DIRECTORY_CLASSIFICATION:
        if file_path.startswith(prefix) or file_path == prefix:
            return form, group_id, group_title, group_zh, loc, list(tags)
    return "random-encounter", "encounter:misc", "World Encounters", "世界随机遭遇", "town", []


def _infer_risk(title: str, body: str, form: str, default_risk: str = "R1") -> str:
    combined = f"{title}\n{body}".lower()
    if "ending" in combined and "hopeless cycle" in combined:
        return "R3"
    if any(k in combined for k in ("rape", "molestation", "gangrape", "abduction", "pillory", "tentacle", "revolt", "extreme")):
        return "R2"
    if form == "captivity-ending":
        return "R2"
    return default_risk


def _infer_setup(passage: dict[str, Any], default_loc: str, known_npcs: list[str], extra_npcs: list[str] | None = None, base_setup: dict[str, Any] | None = None) -> dict[str, Any]:
    setup: dict[str, Any] = json.loads(json.dumps(base_setup or {}, ensure_ascii=False))
    body = passage["body"] if passage else ""
    if "location" not in setup:
        loc_matches = LOC_SET_RE.findall(body) or LOC_MACRO_RE.findall(body)
        loc = loc_matches[0] if loc_matches else default_loc
        if loc:
            setup["location"] = loc
    npcs = list(extra_npcs or [])
    for hit in NPC_MACRO_RE.findall(body):
        if hit not in npcs:
            npcs.append(hit)
    for name in known_npcs:
        if f'"{name}"' in body and name not in npcs:
            npcs.append(name)
    if npcs and "npcs" not in setup:
        setup["npcs"] = sorted(set(npcs))
    return setup


def _attach_tags_and_chastity(
    entry: dict[str, Any],
    passage_title: str | None,
    body: str,
    chastity_passages: set[str],
    creature_text: str,
) -> None:
    tags = list(entry.get("tags") or [])
    lower_blob = creature_text.lower()
    for needle, tag in CREATURE_KEYWORDS:
        if needle in lower_blob and tag not in tags:
            tags.append(tag)
    has_chastity_ref = bool(
        (passage_title and passage_title in chastity_passages)
        or (body and CHASTITY_TEXT_RE.search(body))
    )
    if has_chastity_ref and "贞操带" not in tags:
        tags.append("贞操带")
        setup = entry.setdefault("setup", {})
        if "chastity" not in setup:
            setup["chastity"] = {"required": False}
    entry["tags"] = list(dict.fromkeys(tags))


def _allows_commit(risk: str, form: str) -> bool:
    return risk in ("R0", "R1") and form != "captivity-ending"


def _make_passage_entry(
    *,
    event_id: str,
    title: str,
    title_zh: str,
    form: str,
    group_id: str,
    group_title: str,
    group_zh: str,
    risk: str,
    default_mode: str,
    allow_commit: bool,
    passage_title: str,
    entry_passage: str | None = None,
    setup: dict[str, Any] | None = None,
    tags: list[str] | None = None,
    legacy_event_ids: list[str] | None = None,
    source_file: str = "",
) -> dict[str, Any]:
    trigger: dict[str, Any] = {"kind": "passage", "passage": passage_title}
    if entry_passage and entry_passage != passage_title:
        trigger["entryPassage"] = entry_passage
    entry: dict[str, Any] = {
        "schemaVersion": 2,
        "eventId": event_id,
        "title": title,
        "titleZhCN": title_zh or title,
        "interactionForm": form,
        "groupId": group_id,
        "groupTitle": group_title,
        "groupTitleZhCN": group_zh,
        "tags": list(tags or []),
        "playabilityTier": "L1",
        "defaultMode": default_mode,
        "riskLevel": risk,
        "gameVersion": "0.5.13.8",
        "trigger": trigger,
        "setup": setup or {},
        "allowCommit": allow_commit,
    }
    if entry_passage:
        entry["entryPassage"] = entry_passage
    entry["storyStart"] = passage_title
    if source_file:
        entry["sourceFile"] = source_file
    if legacy_event_ids:
        entry["legacyEventIds"] = list(legacy_event_ids)
    return entry


def _extract_legacy_worklist_entries(
    by_title: dict[str, dict[str, Any]],
    owned_passages: set[str],
    owned_ids: set[str],
    legacy_starts: set[str],
    seen_passages: set[str],
    existing_entries: list[dict[str, Any]],
    worklist_data: dict[str, Any],
    series_data: dict[str, Any],
    chastity_passages: set[str],
    known_npcs: list[str],
) -> list[dict[str, Any]]:
    series_map = {s["seriesKey"]: s for s in series_data.get("series", []) if isinstance(s, dict)}
    existing_by_passage = {
        e["trigger"].get("passage"): e
        for e in existing_entries
        if e.get("trigger", {}).get("passage")
    }
    entries: list[dict[str, Any]] = []
    for node in worklist_data.get("nodes", []):
        legacy_id = node.get("eventId")
        story_start = node.get("storyStart")
        if not legacy_id or not story_start:
            continue
        if legacy_id in owned_ids or story_start in owned_passages or story_start in legacy_starts:
            continue
        if story_start in seen_passages:
            target = existing_by_passage.get(story_start)
            if target is not None:
                legacy_ids = target.setdefault("legacyEventIds", [])
                if legacy_id not in legacy_ids:
                    legacy_ids.append(legacy_id)
            continue
        p = by_title.get(story_start)
        if not p or "widget" in p["tags"] or _is_debug_passage(p):
            continue
        form, group_id, group_title, group_zh, default_loc, dir_tags = _classify_file(p["file"])
        series_info = series_map.get(node.get("seriesKey") or "", {})
        risk = node.get("riskLevel") if node.get("riskLevel") in ("R0", "R1", "R2", "R3") else _infer_risk(story_start, p["body"], form)
        default_mode = "sandbox" if (risk in ("R2", "R3") or form == "captivity-ending") else "live"
        setup = _infer_setup(p, default_loc, known_npcs)
        tags = [*dir_tags]
        if series_info.get("category") == "Character and Relationship Series" and form != "named-npc":
            tags.append("npc-crossover")
        entry = _make_passage_entry(
            event_id=f"dol-0.5.13.8:passage:{slugify(story_start)}",
            title=node.get("title") or story_start,
            title_zh=node.get("title") or story_start,
            form=form,
            group_id=group_id,
            group_title=group_title,
            group_zh=group_zh,
            risk=risk,
            default_mode=default_mode,
            allow_commit=_allows_commit(risk, form),
            passage_title=story_start,
            entry_passage=node.get("naturalSource") if node.get("naturalSource") in by_title and node.get("naturalSource") not in owned_passages else None,
            setup=setup,
            tags=tags,
            legacy_event_ids=[legacy_id],
            source_file=p["file"],
        )
        _attach_tags_and_chastity(entry, story_start, p["body"], chastity_passages, f"{story_start} {p['file']}")
        entries.append(entry)
    return entries


def _extract_endings_and_nightmares(
    passages: list[dict[str, Any]],
    owned_passages: set[str],
    chastity_passages: set[str],
    known_npcs: list[str],
) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    for p in passages:
        if p["file"].startswith(("base-debug/", "04-Variables/")) or "widget" in p["tags"]:
            continue
        title = p["title"]
        if title in owned_passages:
            continue
        if "ending" in p["tags"]:
            setup = _infer_setup(p, "museum", known_npcs)
            entry = _make_passage_entry(
                event_id=f"dol-0.5.13.8:ending:{slugify(title)}",
                title=title,
                title_zh=f"绝望循环结局：{title.replace('Hopeless Cycle Ending ', '')}",
                form="captivity-ending",
                group_id="ending:hopeless-cycle",
                group_title="Hopeless Cycle Endings",
                group_zh="绝望循环正式结局",
                risk="R3",
                default_mode="sandbox",
                allow_commit=False,
                passage_title=title,
                setup=setup,
                tags=["ending", "hopeless-cycle"],
                source_file=p["file"],
            )
            _attach_tags_and_chastity(entry, title, p["body"], chastity_passages, title)
            entries.append(entry)
        elif p["file"].startswith("overworld-town/special-nightmares/") and title.startswith("Nightmare ") and title != "Nightmare Test":
            parts = title.split()
            if len(parts) == 2 or title == "Nightmare Corrupt Sydney":
                setup = _infer_setup(p, "bedroom", known_npcs)
                entry = _make_passage_entry(
                    event_id=f"dol-0.5.13.8:nightmare:{slugify(title)}",
                    title=title,
                    title_zh=f"主题噩梦：{title.replace('Nightmare ', '')}",
                    form="physiology-supernatural",
                    group_id="state:nightmares",
                    group_title="Nightmares",
                    group_zh="主题噩梦",
                    risk="R2",
                    default_mode="sandbox",
                    allow_commit=False,
                    passage_title=title,
                    setup=setup,
                    tags=["nightmare"],
                    source_file=p["file"],
                )
                _attach_tags_and_chastity(entry, title, p["body"], chastity_passages, title)
                entries.append(entry)
    return entries


def _extract_curated_entries(
    by_title: dict[str, dict[str, Any]],
    seen_passages: set[str],
    owned_passages: set[str],
    chastity_passages: set[str],
    known_npcs: list[str],
) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    for spec in CURATED_ENTRY_SPECS:
        title = spec["passage"]
        if title in seen_passages or title in owned_passages or title not in by_title:
            continue
        p = by_title[title]
        if "widget" in p["tags"]:
            raise ValueError(f"curated passage entry {title!r} is tagged [widget]; move it to WIDGET_ENTRY_SPECS")
        group_id, group_title, group_zh = spec["group"]
        form = spec["form"]
        risk = spec.get("risk") or _infer_risk(title, p["body"], form, "R1")
        default_mode = spec.get("mode") or ("sandbox" if (risk in ("R2", "R3") or form == "captivity-ending") else "live")
        setup = _infer_setup(p, spec["loc"], known_npcs, spec.get("npcs"), spec.get("setup"))
        entry = _make_passage_entry(
            event_id=f"dol-0.5.13.8:passage:{slugify(title)}",
            title=title,
            title_zh=spec["zh"],
            form=form,
            group_id=group_id,
            group_title=group_title,
            group_zh=group_zh,
            risk=risk,
            default_mode=default_mode,
            allow_commit=_allows_commit(risk, form),
            passage_title=title,
            setup=setup,
            tags=list(spec.get("tags") or []),
            source_file=p["file"],
        )
        _attach_tags_and_chastity(entry, title, p["body"], chastity_passages, f"{title} {p['file']}")
        entries.append(entry)
        seen_passages.add(title)
    return entries


def _is_debug_passage(passage: dict[str, Any]) -> bool:
    rel = passage["file"]
    return (
        rel.startswith(SKIP_TOP_DIRS)
        or rel == "dummy.twee"
        or rel.endswith("/debug.twee")
        or rel == "debug.twee"
        or passage["title"] in DEBUG_PASSAGE_TITLES
        or passage["title"].startswith("Fishing Debug ")
    )


def _extract_discovered_roots(
    passages: list[dict[str, Any]],
    seen_passages: set[str],
    owned_passages: set[str],
    chastity_passages: set[str],
    known_npcs: list[str],
) -> list[dict[str, Any]]:
    titles_by_dir: dict[str, set[str]] = {}
    for p in passages:
        if "widget" in p["tags"] or _is_debug_passage(p):
            continue
        dir_key = "/".join(p["file"].split("/")[:2])
        titles_by_dir.setdefault(dir_key, set()).add(p["title"])

    entries: list[dict[str, Any]] = []
    for p in passages:
        title = p["title"]
        if _is_debug_passage(p) or "widget" in p["tags"]:
            continue
        if title in seen_passages or title in owned_passages or "ending" in p["tags"]:
            continue
        if not ROOT_DISCOVERY_KEYWORD_RE.search(title) or CONTINUATION_SUFFIX_RE.search(title):
            continue
        if title.startswith(("Gwylan Talk Clothes ", "Eden Valentines ")):
            continue
        dir_key = "/".join(p["file"].split("/")[:2])
        siblings = titles_by_dir.get(dir_key, set())
        words = title.split()
        if any(" ".join(words[:k]) in siblings for k in range(len(words) - 1, 0, -1)):
            continue
        form, group_id, group_title, group_zh, default_loc, dir_tags = _classify_file(p["file"])
        risk = _infer_risk(title, p["body"], form, "R1")
        default_mode = "sandbox" if (risk in ("R2", "R3") or form == "captivity-ending") else "live"
        setup = _infer_setup(p, default_loc, known_npcs)
        entry = _make_passage_entry(
            event_id=f"dol-0.5.13.8:passage:{slugify(title)}",
            title=title,
            title_zh=title,
            form=form,
            group_id=group_id,
            group_title=group_title,
            group_zh=group_zh,
            risk=risk,
            default_mode=default_mode,
            allow_commit=_allows_commit(risk, form),
            passage_title=title,
            setup=setup,
            tags=dir_tags,
            source_file=p["file"],
        )
        _attach_tags_and_chastity(entry, title, p["body"], chastity_passages, f"{title} {p['file']}")
        entries.append(entry)
        seen_passages.add(title)
    return entries


def _extract_widget_entries(passages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    defined_widgets: set[str] = set()
    for p in passages:
        defined_widgets.update(WIDGET_RE.findall(p["body"]))
    entries: list[dict[str, Any]] = []
    for spec in WIDGET_ENTRY_SPECS:
        w = spec["widget"]
        if w not in defined_widgets:
            continue
        group_id, group_title, group_zh = spec["group"]
        entries.append({
            "schemaVersion": 2,
            "eventId": f"dol-0.5.13.8:widget:{slugify(w)}",
            "title": spec["title"],
            "titleZhCN": spec["zh"],
            "interactionForm": spec["form"],
            "groupId": group_id,
            "groupTitle": group_title,
            "groupTitleZhCN": group_zh,
            "tags": list(spec["tags"]),
            "playabilityTier": "L1",
            "defaultMode": "sandbox",
            "riskLevel": "R1",
            "gameVersion": "0.5.13.8",
            "trigger": {"kind": "widget", "widget": w},
            "setup": json.loads(json.dumps(spec["setup"], ensure_ascii=False)),
            "allowCommit": True,
        })
    return entries


def _pool_metadata(pool_name: str, file_path: str) -> tuple[str, str, str, str, str, str]:
    form, group_id, group_title, group_zh, default_loc, _ = _classify_file(file_path)
    if pool_name in POOL_META_OVERRIDES:
        o_form, o_gid, o_gtitle, o_gzh, o_entry = POOL_META_OVERRIDES[pool_name]
        return o_form, o_gid, o_gtitle, o_gzh, default_loc, o_entry
    return form, group_id, group_title, group_zh, default_loc, ""


def _build_pool_pin_entry(
    *,
    pool_name: str,
    pool_event_id: str,
    file_path: str,
    content: str,
    entry_passage: str,
    chastity_passages: set[str],
    known_npcs: list[str],
) -> dict[str, Any]:
    form, group_id, group_title, group_zh, default_loc, _ = _pool_metadata(pool_name, file_path)
    if pool_event_id.startswith("thug") and pool_name == "eventsstreet":
        group_id, group_title, group_zh = "encounter:street-thugs", "Bailey's Thugs", "Bailey 打手追捕"

    title_override = POOL_TITLE_OVERRIDES.get(pool_event_id)
    if title_override:
        title, title_zh, extra_tags = title_override
    else:
        human_id = _humanize_identifier(pool_event_id)
        title = f"{pool_name}: {human_id}"
        title_zh = f"{group_zh}：{human_id}"
        extra_tags = []

    tags = list(extra_tags)
    if pool_name.startswith("Fishing "):
        tags.append("fishing")
    if pool_name == "photo_high_events":
        tags.extend(["photography", "niki"])
    if pool_name == "npc_pillory_abuse":
        tags.append("pillory")
    if pool_name == "passouttemperature":
        tags.extend(["passout", "temperature"])

    setup: dict[str, Any] = {}
    if pool_name.startswith("Fishing "):
        setup["items"] = {"fishingRod": True}
        setup["flags"] = {"fishing": True}
    elif pool_name.startswith("Mine "):
        setup["flags"] = {"mine": True}
    elif pool_event_id.startswith("thug"):
        setup["variables"] = {"rentThug": {"anger": 3, "traps": []}}

    dummy_passage = {"body": content, "file": file_path}
    setup = _infer_setup(dummy_passage, default_loc, known_npcs, base_setup=setup)
    risk = _infer_risk(f"{pool_name} {pool_event_id}", content, form, "R1")
    default_mode = "sandbox" if (risk in ("R2", "R3") or form in ("captivity-ending", "physiology-supernatural") or pool_event_id.startswith("thug")) else "live"

    trigger: dict[str, Any] = {"kind": "pool-pin", "pool": pool_name, "poolEventId": pool_event_id}
    if entry_passage and entry_passage != pool_name:
        trigger["entryPassage"] = entry_passage

    entry = {
        "schemaVersion": 2,
        "eventId": f"dol-0.5.13.8:pool:{slugify(pool_name)}:{slugify(pool_event_id)}",
        "title": title,
        "titleZhCN": title_zh,
        "interactionForm": form,
        "groupId": group_id,
        "groupTitle": group_title,
        "groupTitleZhCN": group_zh,
        "tags": tags,
        "playabilityTier": "L1",
        "defaultMode": default_mode,
        "riskLevel": risk,
        "gameVersion": "0.5.13.8",
        "sourceFile": file_path,
        "trigger": trigger,
        "setup": setup,
        "allowCommit": _allows_commit(risk, form),
    }
    _attach_tags_and_chastity(entry, entry_passage or pool_name, content, chastity_passages, f"{pool_name} {pool_event_id} {file_path}")
    return entry


def _extract_pool_entries(
    passages: list[dict[str, Any]],
    owned_pool_pins: set[tuple[str, str]],
    chastity_passages: set[str],
    known_npcs: list[str],
) -> list[dict[str, Any]]:
    seen_pins: set[tuple[str, str]] = set(owned_pool_pins)
    entries: list[dict[str, Any]] = []

    for p in passages:
        rel = p["file"]
        if _is_debug_passage(p) or rel == "base-combat/audience.twee":
            continue
        body = p["body"]

        for match in ADDEVENT_RE.finditer(body):
            pool_event_id = match.group(1).strip().split()[0]
            before = body[:match.start()]
            wm = list(WIDGET_RE.finditer(before))
            pool_name = wm[-1].group(1) if wm else p["title"]
            if pool_name in SKIP_POOLS or pool_event_id in SKIP_POOL_EVENT_IDS:
                continue
            key = (pool_name, pool_event_id)
            if key in seen_pins:
                continue
            seen_pins.add(key)
            _, _, _, _, _, default_entry = _pool_metadata(pool_name, rel)
            entry_passage = default_entry if (default_entry and default_entry != pool_name) else ("" if wm else p["title"])
            entries.append(_build_pool_pin_entry(
                pool_name=pool_name,
                pool_event_id=pool_event_id,
                file_path=rel,
                content="",
                entry_passage=entry_passage,
                chastity_passages=chastity_passages,
                known_npcs=known_npcs,
            ))

        for match in INLINE_EVENT_RE.finditer(body):
            args = (match.group(1) or "").strip()
            content = match.group(2)
            q = QUOTED_ARG_RE.match(args)
            pool_event_id = q.group(1) if q else ""
            if pool_event_id in SKIP_POOL_EVENT_IDS:
                continue
            before = body[:match.start()]
            wm = list(WIDGET_RE.finditer(before))
            pool_name = wm[-1].group(1) if wm else p["title"]
            if pool_name in SKIP_POOLS:
                continue
            if pool_name not in ALWAYS_INCLUDE_POOLS and not INTERACTIVE_INLINE_RE.search(content):
                continue
            key = (pool_name, pool_event_id)
            if key in seen_pins:
                continue
            seen_pins.add(key)
            _, _, _, _, _, default_entry = _pool_metadata(pool_name, rel)
            entry_passage = default_entry if (default_entry and default_entry != pool_name) else ("" if wm else p["title"])
            entries.append(_build_pool_pin_entry(
                pool_name=pool_name,
                pool_event_id=pool_event_id,
                file_path=rel,
                content=content,
                entry_passage=entry_passage,
                chastity_passages=chastity_passages,
                known_npcs=known_npcs,
            ))
    return entries


def extract_base_l1_catalog(
    dol_root: Path,
    *,
    chastity_file: Path | None = DEFAULT_CHASTITY_FILE,
    legacy_l2_file: Path | None = DEFAULT_LEGACY_L2_FILE,
    worklist_file: Path | None = DEFAULT_WORKLIST_FILE,
    series_file: Path | None = DEFAULT_SERIES_FILE,
) -> dict[str, Any]:
    game_dir = resolve_game_dir(dol_root)
    if not game_dir.is_dir():
        raise FileNotFoundError(f"DoL game directory not found: {game_dir}")

    passages = parse_twee_passages(game_dir)
    by_title = {p["title"]: p for p in passages}
    named_npcs, persistent_npcs = _extract_npc_lists(passages)
    known_npcs = [*named_npcs, *persistent_npcs]

    chastity_data = _read_json_if_exists(chastity_file)
    chastity_events = chastity_data.get("events", [])
    owned_passages = {e["trigger"]["passage"] for e in chastity_events if e.get("trigger", {}).get("kind") == "passage"}
    owned_pool_pins = {
        (e["trigger"]["pool"], e["trigger"]["poolEventId"])
        for e in chastity_events
        if e.get("trigger", {}).get("kind") == "pool-pin"
    }
    chastity_passages = set(chastity_data.get("playerChastityPassages", [])) | set(
        chastity_data.get("chastityMentionPassages", [])
    )

    legacy_data = _read_json_if_exists(legacy_l2_file)
    legacy_events = legacy_data.get("events", [])
    owned_ids = {e["eventId"] for e in legacy_events}
    legacy_starts = {
        value
        for e in legacy_events
        for value in (e.get("storyStart"), e.get("entryPassage"), e.get("trigger", {}).get("storyStart"))
        if isinstance(value, str) and value
    }

    worklist_data = _read_json_if_exists(worklist_file)
    series_data = _read_json_if_exists(series_file)

    all_entries: list[dict[str, Any]] = []
    seen_passages: set[str] = set(owned_passages) | set(legacy_starts)

    # Layer 1: Endings + Nightmares
    endings_nightmares = _extract_endings_and_nightmares(passages, owned_passages, chastity_passages, known_npcs)
    for item in endings_nightmares:
        seen_passages.add(item["trigger"]["passage"])
    all_entries.extend(endings_nightmares)

    # Layer 2: Curated 0.5.11 - 0.5.13.8 + 32 Named NPCs + 8 Persistent NPCs + Captivity + Pregnancy
    all_entries.extend(_extract_curated_entries(by_title, seen_passages, owned_passages, chastity_passages, known_npcs))

    # Layer 3: Audited 0.5.10.12 worklist entries still in 0.5.13.8
    legacy_l1 = _extract_legacy_worklist_entries(
        by_title,
        owned_passages,
        owned_ids,
        legacy_starts,
        seen_passages,
        all_entries,
        worklist_data,
        series_data,
        chastity_passages,
        known_npcs,
    )
    for item in legacy_l1:
        seen_passages.add(item["trigger"]["passage"])
    all_entries.extend(legacy_l1)

    # Layer 4: Source-discovered root entries
    all_entries.extend(_extract_discovered_roots(passages, seen_passages, owned_passages, chastity_passages, known_npcs))

    # Layer 5: Explicit widget entries
    all_entries.extend(_extract_widget_entries(passages))

    # Layer 6: High-signal pool-pin entries
    all_entries.extend(_extract_pool_entries(passages, owned_pool_pins, chastity_passages, known_npcs))

    # Deduplicate by eventId deterministically (earlier higher-priority layers win)
    by_id: dict[str, dict[str, Any]] = {}
    for item in all_entries:
        eid = item["eventId"]
        if eid not in owned_ids and eid not in by_id:
            by_id[eid] = item

    events = sorted(by_id.values(), key=lambda e: (e["interactionForm"], e["groupId"], e["eventId"]))
    errors = validate_v2_events(events)
    if errors:
        raise ValueError("extracted base-l1-catalog failed Schema v2 validation: " + "; ".join(errors[:5]))

    return {
        "schemaVersion": 2,
        "gameVersion": "0.5.13.8",
        "counts": {
            "total": len(events),
            "passage": sum(1 for e in events if e["trigger"]["kind"] == "passage"),
            "poolPin": sum(1 for e in events if e["trigger"]["kind"] == "pool-pin"),
            "widget": sum(1 for e in events if e["trigger"]["kind"] == "widget"),
        },
        "events": events,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extract-from", type=Path, required=True, help="Path to read-only DoL 0.5.13.8 source tree")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--chastity-file", type=Path, default=DEFAULT_CHASTITY_FILE)
    parser.add_argument("--legacy-file", type=Path, default=DEFAULT_LEGACY_L2_FILE)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args(argv)

    payload = extract_base_l1_catalog(
        args.extract_from,
        chastity_file=args.chastity_file,
        legacy_l2_file=args.legacy_file,
    )
    rendered = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    if args.check:
        if not args.output.is_file() or args.output.read_text(encoding="utf-8") != rendered:
            print(f"base-l1-catalog is stale: {args.output}", file=sys.stderr)
            return 1
        print(f"base-l1-catalog is current: {payload['counts']['total']} events")
        return 0
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(rendered, encoding="utf-8")
    print(f"generated {args.output}: {payload['counts']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
