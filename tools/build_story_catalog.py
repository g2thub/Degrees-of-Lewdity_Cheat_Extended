#!/usr/bin/env python3
"""Generate the browser Story Catalog from the canonical JSON registry."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BASE_CATALOG = ROOT / "data/story/0.5.13.8/base-l1-catalog.json"
DEFAULT_RECIPES_DIR = ROOT / "data/story/0.5.13.8/recipes"
DEFAULT_REGISTRY = ROOT / "story-events.json"
DEFAULT_OUTPUT = ROOT / "scripts/CE_StoryCatalog.js"


def _build_prefix(header_comment: str, schema_version: int) -> str:
    return (
        _PREFIX_TEMPLATE
        .replace("__HEADER_COMMENT__", header_comment)
        .replace("__SCHEMA_VERSION__", str(schema_version))
    )


_PREFIX_TEMPLATE = '''/**
 * __HEADER_COMMENT__
 * Source SHA-256: {digest}
 * Do not edit event definitions in this file.
 */
(function (root, factory) {{
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, catalogApi) {{
        let installed = false;
        const mount = () => {{
            if (installed && target.setup?.CEStoryCatalog === catalogApi) return true;
            const setup = target.setup;
            if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
            if (!Object.isExtensible(setup)) return false;
            setup.CEStoryCatalog = catalogApi;
            installed = true;
            return true;
        }};
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CEStoryCatalogRegister";
        const retry = () => {{
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        }};
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }}
}})(typeof window !== "undefined" ? window : globalThis, function () {{
    "use strict";

    const SCHEMA_VERSION = __SCHEMA_VERSION__;

    const EVENTS = Object.freeze('''

PREFIX = _build_prefix("Generated from story-events.json by tools/build_story_catalog.py.", 1)

SUFFIX = ''');

    function counts(events = EVENTS) {
        const result = { total: events.length, candidate: 0, cataloged: 0, "condition-planned": 0,
            "direct-safe": 0, "source-adapted": 0, verified: 0 };
        for (const event of events) {
            if (Object.prototype.hasOwnProperty.call(result, event.adaptationStatus)) result[event.adaptationStatus] += 1;
        }
        return Object.freeze(result);
    }

    function enabledEvents(events = EVENTS) {
        return events.filter(event => event.adaptationStatus === "verified");
    }

    function seriesProgress(events = EVENTS) {
        const groups = new Map();
        for (const event of events) {
            const current = groups.get(event.seriesId) || {
                seriesId: event.seriesId, title: event.seriesTitle, titleZhCN: event.seriesTitleZhCN,
                total: 0, verified: 0, adapted: 0,
            };
            current.total += 1;
            if (event.adaptationStatus === "verified") current.verified += 1;
            if (["source-adapted", "verified"].includes(event.adaptationStatus)) current.adapted += 1;
            groups.set(event.seriesId, current);
        }
        return [...groups.values()].map(Object.freeze);
    }

    function validate(events = EVENTS) {
        const errors = [];
        const ids = new Set();
        const statuses = new Set(["candidate", "cataloged", "condition-planned", "direct-safe", "source-adapted", "verified"]);
        for (const event of events) {
            if (!event || typeof event !== "object") { errors.push("event must be an object"); continue; }
            if (!event.eventId || ids.has(event.eventId)) errors.push(`duplicate or missing eventId: ${event.eventId || "<unknown>"}`);
            ids.add(event.eventId);
            for (const field of ["seriesId", "seriesTitle", "title", "gameVersion", "entryPassage", "storyStart", "riskLevel", "adaptationStatus", "adapterKey"]) {
                if (typeof event[field] !== "string" || !event[field].trim()) errors.push(`${event.eventId || "<unknown>"} requires ${field}`);
            }
            if (!["R0", "R1", "R2", "R3"].includes(event.riskLevel)) errors.push(`${event.eventId} has invalid riskLevel`);
            if (!statuses.has(event.adaptationStatus)) errors.push(`${event.eventId} has invalid adaptationStatus`);
            if (!Array.isArray(event.requirements)) errors.push(`${event.eventId} requires requirements[]`);
        }
        return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
    }

    return { SCHEMA_VERSION, EVENTS, counts, enabledEvents, seriesProgress, validate };
});
'''

PREFIX_V2 = _build_prefix("Generated Schema v2 Launch Recipe catalog by tools/build_story_catalog.py.", 2)

SUFFIX_V2 = ''');

    const INTERACTION_FORM_TITLES = Object.freeze({
        "named-npc": "具名 NPC",
        "random-encounter": "随机与异种遭遇",
        "storyline": "故事线",
        "occupation-activity": "职业活动",
        "physiology-supernatural": "生理心理与超自然",
        "time-weather-festival": "时间天气与节日",
        "captivity-ending": "囚禁与结局",
    });

    function resolveRecipeSchema() {
        if (typeof require === "function") {
            try {
                return require("./CE_StoryRecipeSchema.js");
            } catch {
                // Standalone generated output (for example in temp dirs) uses inline fallback.
            }
        }
        if (typeof window !== "undefined" && window.setup?.CEStoryRecipeSchema) {
            return window.setup.CEStoryRecipeSchema;
        }
        return null;
    }

    function hasChastityTag(event) {
        return Array.isArray(event?.tags) && (event.tags.includes("chastity") || event.tags.includes("贞操带"));
    }

    function counts(events = EVENTS) {
        const result = {
            total: events.length,
            L1: 0,
            L2: 0,
            sandbox: 0,
            live: 0,
            chastity: 0,
            candidate: 0,
            cataloged: 0,
            "condition-planned": 0,
            "direct-safe": 0,
            "source-adapted": 0,
            verified: 0,
        };
        for (const event of events) {
            if (event.playabilityTier === "L1") result.L1 += 1;
            else if (event.playabilityTier === "L2") result.L2 += 1;
            if (event.defaultMode === "sandbox") result.sandbox += 1;
            else if (event.defaultMode === "live") result.live += 1;
            if (hasChastityTag(event)) result.chastity += 1;
            if (Object.prototype.hasOwnProperty.call(result, event.adaptationStatus)) {
                result[event.adaptationStatus] += 1;
            }
        }
        return Object.freeze(result);
    }

    function enabledEvents(events = EVENTS) {
        return events.filter(event =>
            event.playabilityTier === "L1" || event.playabilityTier === "L2" || event.adaptationStatus === "verified"
        );
    }

    function tierCounts(events = EVENTS) {
        let L1 = 0;
        let L2 = 0;
        for (const event of events) {
            if (event.playabilityTier === "L1") L1 += 1;
            else if (event.playabilityTier === "L2") L2 += 1;
        }
        return Object.freeze({ L1, L2, total: events.length });
    }

    function interactionFormProgress(events = EVENTS) {
        const groups = new Map();
        for (const event of events) {
            const key = event.interactionForm;
            const current = groups.get(key) || {
                interactionForm: key,
                titleZhCN: INTERACTION_FORM_TITLES[key] || key,
                total: 0,
                L1: 0,
                L2: 0,
                sandbox: 0,
                live: 0,
                chastity: 0,
            };
            current.total += 1;
            if (event.playabilityTier === "L1") current.L1 += 1;
            else if (event.playabilityTier === "L2") current.L2 += 1;
            if (event.defaultMode === "sandbox") current.sandbox += 1;
            else if (event.defaultMode === "live") current.live += 1;
            if (hasChastityTag(event)) current.chastity += 1;
            groups.set(key, current);
        }
        return [...groups.values()].map(Object.freeze);
    }

    function groupProgress(events = EVENTS) {
        const groups = new Map();
        for (const event of events) {
            const groupId = event.groupId || event.seriesId;
            const current = groups.get(groupId) || {
                groupId,
                groupTitle: event.groupTitle || event.seriesTitle || groupId,
                groupTitleZhCN: event.groupTitleZhCN || event.seriesTitleZhCN || groupId,
                interactionForm: event.interactionForm,
                total: 0,
                L1: 0,
                L2: 0,
                sandbox: 0,
                live: 0,
                chastity: 0,
            };
            current.total += 1;
            if (event.playabilityTier === "L1") current.L1 += 1;
            else if (event.playabilityTier === "L2") current.L2 += 1;
            if (event.defaultMode === "sandbox") current.sandbox += 1;
            else if (event.defaultMode === "live") current.live += 1;
            if (hasChastityTag(event)) current.chastity += 1;
            groups.set(groupId, current);
        }
        return [...groups.values()].map(Object.freeze);
    }

    function seriesProgress(events = EVENTS) {
        const groups = new Map();
        for (const event of events) {
            const seriesId = event.seriesId || event.groupId;
            const current = groups.get(seriesId) || {
                seriesId,
                title: event.seriesTitle || event.groupTitle || seriesId,
                titleZhCN: event.seriesTitleZhCN || event.groupTitleZhCN || seriesId,
                total: 0,
                verified: 0,
                adapted: 0,
                L1: 0,
                L2: 0,
            };
            current.total += 1;
            if (event.adaptationStatus === "verified") current.verified += 1;
            if (["source-adapted", "verified"].includes(event.adaptationStatus)) current.adapted += 1;
            if (event.playabilityTier === "L1") current.L1 += 1;
            else if (event.playabilityTier === "L2") current.L2 += 1;
            groups.set(seriesId, current);
        }
        return [...groups.values()].map(Object.freeze);
    }

    function byInteractionForm(interactionForm, events = EVENTS) {
        return events.filter(event => event.interactionForm === interactionForm);
    }

    function byTag(tag, events = EVENTS) {
        return events.filter(event => Array.isArray(event.tags) && event.tags.includes(tag));
    }

    function validate(events = EVENTS) {
        const schemaApi = resolveRecipeSchema();
        if (schemaApi && typeof schemaApi.validateCatalog === "function") {
            return schemaApi.validateCatalog(events);
        }
        const errors = [];
        const ids = new Set();
        const forms = new Set(Object.keys(INTERACTION_FORM_TITLES));
        const tiers = new Set(["L1", "L2"]);
        const verificationModes = new Set(["simulated-host", "browser-smoke"]);
        const modes = new Set(["sandbox", "live"]);
        const triggerKinds = new Set(["passage", "pool-pin", "widget", "chain"]);
        for (const event of events) {
            if (!event || typeof event !== "object" || Array.isArray(event)) {
                errors.push("recipe must be a plain object");
                continue;
            }
            const id = typeof event.eventId === "string" && event.eventId.trim() ? event.eventId : "";
            if (!id || ids.has(id)) errors.push(`duplicate or missing eventId: ${event.eventId || "<unknown>"}`);
            if (id) ids.add(id);
            if (!forms.has(event.interactionForm)) errors.push(`${id || "<unknown>"} has invalid interactionForm`);
            if (typeof event.groupId !== "string" || !event.groupId.trim()) errors.push(`${id || "<unknown>"} requires groupId`);
            if (!Array.isArray(event.tags)) errors.push(`${id || "<unknown>"} requires tags[]`);
            if (!tiers.has(event.playabilityTier)) errors.push(`${id || "<unknown>"} has invalid playabilityTier`);
            if (event.verificationMode !== undefined && !verificationModes.has(event.verificationMode)) {
                errors.push(`${id || "<unknown>"} has invalid verificationMode`);
            }
            if (!modes.has(event.defaultMode)) errors.push(`${id || "<unknown>"} has invalid defaultMode`);
            if (!["R0", "R1", "R2", "R3"].includes(event.riskLevel)) errors.push(`${id || "<unknown>"} has invalid riskLevel`);
            if (!event.trigger || typeof event.trigger !== "object" || !triggerKinds.has(event.trigger.kind)) {
                errors.push(`${id || "<unknown>"} has invalid trigger`);
            }
            if (!event.setup || typeof event.setup !== "object" || Array.isArray(event.setup)) {
                errors.push(`${id || "<unknown>"} requires setup object`);
            }
            if (typeof event.allowCommit !== "boolean") errors.push(`${id || "<unknown>"} requires boolean allowCommit`);
            else if ((event.riskLevel === "R3" || event.interactionForm === "captivity-ending") && event.allowCommit === true) {
                errors.push(`${id || "<unknown>"} forbids allowCommit=true`);
            }
        }
        return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
    }

    return {
        SCHEMA_VERSION,
        EVENTS,
        INTERACTION_FORM_TITLES,
        counts,
        enabledEvents,
        tierCounts,
        interactionFormProgress,
        groupProgress,
        seriesProgress,
        byInteractionForm,
        byTag,
        validate,
    };
});
'''

INTERACTION_FORM_ORDER = {
    "named-npc": 1,
    "random-encounter": 2,
    "storyline": 3,
    "occupation-activity": 4,
    "physiology-supernatural": 5,
    "time-weather-festival": 6,
    "captivity-ending": 7,
}
INTERACTION_FORMS = set(INTERACTION_FORM_ORDER)
PLAYABILITY_TIERS = {"L1", "L2"}
VERIFICATION_MODES = {"simulated-host", "browser-smoke"}
LAUNCH_MODES = {"sandbox", "live"}
TRIGGER_TYPES = {"passage", "pool-pin", "widget", "chain"}
RISK_LEVELS = {"R0", "R1", "R2", "R3"}

LEGACY_L2_ADAPTERS = {
    "dol-0.5.10.12:dance-studio:dancing-lesson": {
        "adapterKey": "CEStoryB1DancingLesson",
        "entryPassage": "Dance Studio",
        "storyStart": "Dancing Lesson",
    },
    "dol-0.5.10.12:dance-studio:heel-lesson": {
        "adapterKey": "CEStoryD1HeelLesson",
        "entryPassage": "Dance Studio",
        "storyStart": "Heel Lesson",
    },
    "dol-0.5.10.12:dance-studio:yoga-class": {
        "adapterKey": "CEStoryB2YogaClass",
        "entryPassage": "Dance Studio",
        "storyStart": "Yoga Classes Change Room",
    },
    "dol-0.5.10.12:soup-kitchen:maths-help": {
        "adapterKey": "CEStoryC1SoupKitchenMaths",
        "entryPassage": "Soup Kitchen",
        "storyStart": "Soup Kitchen Maths",
    },
    "dol-0.5.10.12:market:stall-rent": {
        "adapterKey": "CEStoryD2StallRent",
        "entryPassage": "Connudatus Street",
        "storyStart": "Stall Rent",
    },
    "dol-0.5.10.12:school-project:maths": {
        "adapterKey": "CEStoryW2MathsProject",
        "entryPassage": "School Library",
        "storyStart": "Maths Project",
    },
    "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-intro": {
        "adapterKey": "CEStoryMineAdapter",
        "entryPassage": "Mine Intro",
        "storyStart": "Mine Intro",
    },
    "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines": {
        "adapterKey": "CEStoryMineAdapter",
        "entryPassage": "Mine",
        "storyStart": "Mine",
    },
    "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-escape": {
        "adapterKey": "CEStoryMineAdapter",
        "entryPassage": "Mine Escape",
        "storyStart": "Mine Escape",
    },
}
LEGACY_L2_ADAPTER_KEYS = {item["adapterKey"] for item in LEGACY_L2_ADAPTERS.values()}

V1_SERIES_PREFIX_FORMS = (
    ("seasonal-", "time-weather-festival"),
    ("asylum-", "captivity-ending"),
    ("prison-", "captivity-ending"),
    ("hopeless-cycle", "captivity-ending"),
    ("monster-tower", "captivity-ending"),
    ("pirate-punishments", "captivity-ending"),
    ("pirate-return-escape", "captivity-ending"),
    ("islander-contact-captivity", "captivity-ending"),
    ("underground-", "captivity-ending"),
    ("exhibition-", "physiology-supernatural"),
    ("masturbation-", "physiology-supernatural"),
    ("nightmare-", "physiology-supernatural"),
    ("pregnancy-", "physiology-supernatural"),
    ("tentacle-world-", "physiology-supernatural"),
    ("adult-shop-", "occupation-activity"),
    ("brothel-", "occupation-activity"),
    ("cafe-", "occupation-activity"),
    ("clothing-shop-", "occupation-activity"),
    ("dance-studio-", "occupation-activity"),
    ("docks-", "occupation-activity"),
    ("farm-house-", "occupation-activity"),
    ("farmers-centre-", "occupation-activity"),
    ("livestock-jobs-", "occupation-activity"),
    ("market-stall-", "occupation-activity"),
    ("photography-", "occupation-activity"),
    ("pound-", "occupation-activity"),
    ("riding-", "occupation-activity"),
    ("strip-club-", "occupation-activity"),
    ("school-", "storyline"),
    ("smuggler-", "storyline"),
    ("rent-home-", "storyline"),
    ("orphanage-", "storyline"),
    ("hospital-", "storyline"),
    ("museum-", "storyline"),
    ("police-", "storyline"),
    ("island-arrival-", "storyline"),
    ("island-construction-", "storyline"),
    ("pirate-arrival-", "storyline"),
    ("forest-shop-", "storyline"),
)


def _non_empty_str(value: object) -> bool:
    return isinstance(value, str) and bool(value.strip())


def validate_v2_events(events: list[dict]) -> list[str]:
    errors: list[str] = []
    seen_ids: set[str] = set()
    for event in events:
        if not isinstance(event, dict):
            errors.append("recipe must be an object")
            continue
        event_id = event.get("eventId")
        label = event_id if _non_empty_str(event_id) else "<unknown>"
        if not _non_empty_str(event_id):
            errors.append(f"{label} requires eventId")
        elif event_id in seen_ids:
            errors.append(f"duplicate eventId: {event_id}")
        else:
            seen_ids.add(event_id)
        if not (_non_empty_str(event.get("title")) or _non_empty_str(event.get("titleZhCN"))):
            errors.append(f"{label} requires title or titleZhCN")
        if event.get("interactionForm") not in INTERACTION_FORMS:
            errors.append(f"{label} has invalid interactionForm: {event.get('interactionForm')!r}")
        if not _non_empty_str(event.get("groupId")):
            errors.append(f"{label} requires groupId")
        tags = event.get("tags")
        if not isinstance(tags, list) or any(not _non_empty_str(tag) for tag in tags):
            errors.append(f"{label} requires tags[] of non-empty strings")
        if event.get("playabilityTier") not in PLAYABILITY_TIERS:
            errors.append(f"{label} has invalid playabilityTier: {event.get('playabilityTier')!r}")
        if event.get("verificationMode") is not None and event.get("verificationMode") not in VERIFICATION_MODES:
            errors.append(f"{label} has invalid verificationMode: {event.get('verificationMode')!r}")
        if event.get("defaultMode") not in LAUNCH_MODES:
            errors.append(f"{label} has invalid defaultMode: {event.get('defaultMode')!r}")
        if event.get("riskLevel") not in RISK_LEVELS:
            errors.append(f"{label} has invalid riskLevel: {event.get('riskLevel')!r}")
        if not isinstance(event.get("allowCommit"), bool):
            errors.append(f"{label} requires boolean allowCommit")
        elif (event.get("riskLevel") == "R3" or event.get("interactionForm") == "captivity-ending") and event.get("allowCommit") is True:
            errors.append(f"{label} forbids allowCommit=true for {event.get('riskLevel')}/{event.get('interactionForm')}")
        trigger = event.get("trigger")
        if not isinstance(trigger, dict) or trigger.get("kind") not in TRIGGER_TYPES:
            errors.append(f"{label} has invalid trigger")
        else:
            kind = trigger["kind"]
            if kind == "passage" and not any(_non_empty_str(trigger.get(k)) for k in ("passage", "target", "storyStart", "entryPassage")):
                errors.append(f"{label} passage trigger requires passage or target")
            elif kind == "pool-pin":
                if not any(_non_empty_str(trigger.get(k)) for k in ("pool", "poolName", "poolPassage", "poolWidget", "entryPassage")):
                    errors.append(f"{label} pool-pin trigger requires pool")
                if not any(_non_empty_str(trigger.get(k)) for k in ("pinId", "poolEventId", "event", "target", "eventId")):
                    errors.append(f"{label} pool-pin trigger requires poolEventId or event")
            elif kind == "widget" and not any(_non_empty_str(trigger.get(k)) for k in ("widget", "target", "widgetName")):
                errors.append(f"{label} widget trigger requires widget")
            elif kind == "chain":
                has_target = any(_non_empty_str(trigger.get(k)) for k in ("adapterKey", "target", "storyStart", "entryPassage")) or _non_empty_str(event.get("adapterKey"))
                has_steps = isinstance(trigger.get("steps"), list) and len(trigger["steps"]) > 0
                if not has_target and not has_steps:
                    errors.append(f"{label} chain trigger requires adapterKey, target, or steps")
        setup = event.get("setup")
        if not isinstance(setup, dict):
            errors.append(f"{label} requires setup object")
        else:
            if "npcs" in setup and not isinstance(setup["npcs"], (list, dict)):
                errors.append(f"{label} setup.npcs must be an array or object")
            if "variables" in setup and not isinstance(setup["variables"], dict):
                errors.append(f"{label} setup.variables must be an object")
            if "chastity" in setup and not isinstance(setup["chastity"], (bool, dict)):
                errors.append(f"{label} setup.chastity must be a boolean or object")
        if isinstance(trigger, dict) and trigger.get("kind") == "pool-pin":
            pool_name = _first_non_empty((
                trigger.get("pool"),
                trigger.get("poolName"),
                trigger.get("poolPassage"),
                trigger.get("poolWidget"),
            ))
            if pool_name in ("eventAmbient", "Ambient Weather And Seasonal Event Widgets"):
                has_chastity_tag = isinstance(tags, list) and any(
                    isinstance(tag, str) and (tag.strip() == "贞操带" or tag.strip().lower() == "chastity")
                    for tag in tags
                )
                chastity_spec = setup.get("chastity") if isinstance(setup, dict) else None
                has_chastity_req = chastity_spec is True or (
                    isinstance(chastity_spec, dict) and chastity_spec.get("required") is True
                )
                if not (has_chastity_tag or has_chastity_req or event.get("chastityOverride") is True):
                    errors.append(f"{label} is a forbidden non-chastity eventAmbient filler")
    return errors


def _first_non_empty(candidates: tuple[object, ...]) -> str:
    for value in candidates:
        if _non_empty_str(value):
            return str(value)
    return ""


def _infer_interaction_form(entry: dict) -> str:
    if "interactionForm" in entry:
        return entry["interactionForm"]
    series_id = str(entry.get("seriesId") or "")
    if series_id.startswith("dol-") and ":" in series_id:
        series_slug = series_id.split(":", 1)[1]
    else:
        series_slug = series_id
    for prefix, form in V1_SERIES_PREFIX_FORMS:
        if series_slug.startswith(prefix):
            return form
    if entry.get("seriesCategory") == "Character and Relationship Series":
        return "named-npc"
    return "random-encounter"


def _normalize_tags(raw_tags: object) -> object:
    if raw_tags is None:
        return []
    if not isinstance(raw_tags, list):
        return raw_tags
    if any(not isinstance(tag, str) for tag in raw_tags):
        return list(raw_tags)
    seen: set[str] = set()
    result: list[str] = []
    for tag in raw_tags:
        trimmed = tag.strip()
        if not trimmed:
            return list(raw_tags)
        if trimmed not in seen:
            seen.add(trimmed)
            result.append(trimmed)
    return result


def normalize_v2_recipe(entry: dict) -> dict:
    if not isinstance(entry, dict):
        raise ValueError("recipe entry must be an object")
    event_id = entry.get("eventId")
    legacy = LEGACY_L2_ADAPTERS.get(event_id) if _non_empty_str(event_id) else None
    adapter_key = _first_non_empty((entry.get("adapterKey"), legacy["adapterKey"] if legacy else "", "CEStoryDirectEntry"))
    is_legacy_l2 = bool(legacy) or adapter_key in LEGACY_L2_ADAPTER_KEYS

    interaction_form = _infer_interaction_form(entry)
    group_id = entry["groupId"] if "groupId" in entry else _first_non_empty((entry.get("seriesId"),))
    group_title = entry["groupTitle"] if "groupTitle" in entry else _first_non_empty((entry.get("seriesTitle"), group_id))
    group_title_zh = entry["groupTitleZhCN"] if "groupTitleZhCN" in entry else _first_non_empty((entry.get("seriesTitleZhCN"), group_title, group_id))
    tier = entry["playabilityTier"] if "playabilityTier" in entry else ("L2" if is_legacy_l2 else "L1")
    default_mode = entry["defaultMode"] if "defaultMode" in entry else (
        "sandbox" if entry.get("riskLevel") in ("R2", "R3") or interaction_form == "captivity-ending" else "live"
    )
    is_commit_forbidden = entry.get("riskLevel") == "R3" or interaction_form == "captivity-ending"
    allow_commit = False if is_commit_forbidden else (entry["allowCommit"] if "allowCommit" in entry else False)

    if "trigger" in entry:
        trigger = dict(entry["trigger"]) if isinstance(entry["trigger"], dict) else entry["trigger"]
        if isinstance(trigger, dict) and not _non_empty_str(trigger.get("kind")) and _non_empty_str(trigger.get("type")):
            trigger["kind"] = trigger.pop("type")
    else:
        entry_passage = _first_non_empty((entry.get("entryPassage"), legacy["entryPassage"] if legacy else "", entry.get("storyStart")))
        story_start = _first_non_empty((entry.get("storyStart"), legacy["storyStart"] if legacy else "", entry_passage))
        if is_legacy_l2:
            trigger = {
                "kind": "chain",
                "adapterKey": adapter_key,
                "entryPassage": entry_passage,
                "storyStart": story_start,
                "target": story_start or entry_passage,
            }
        else:
            trigger = {
                "kind": "passage",
                "passage": story_start or entry_passage,
                "entryPassage": entry_passage,
                "storyStart": story_start,
                "target": story_start or entry_passage,
            }

    normalized = json.loads(json.dumps(entry, ensure_ascii=False))
    normalized["schemaVersion"] = 2
    if adapter_key and not normalized.get("adapterKey"):
        normalized["adapterKey"] = adapter_key
    normalized["interactionForm"] = interaction_form
    normalized["groupId"] = group_id
    if group_title:
        normalized["groupTitle"] = group_title
    if group_title_zh:
        normalized["groupTitleZhCN"] = group_title_zh
    normalized["tags"] = _normalize_tags(entry.get("tags"))
    normalized["playabilityTier"] = tier
    if "verificationMode" in entry and entry["verificationMode"] is not None:
        normalized["verificationMode"] = entry["verificationMode"]
    elif tier == "L2":
        normalized["verificationMode"] = "simulated-host"
    normalized["defaultMode"] = default_mode
    normalized["trigger"] = trigger
    normalized["setup"] = json.loads(json.dumps(entry.get("setup", {}), ensure_ascii=False)) if isinstance(entry.get("setup", {}), dict) else entry.get("setup")
    normalized["allowCommit"] = allow_commit
    if not isinstance(normalized.get("requirements"), list):
        normalized["requirements"] = []
    return normalized


def _extract_overlay_entries(parsed: object, path: Path) -> list[dict]:
    if isinstance(parsed, list):
        return parsed
    if isinstance(parsed, dict):
        entries: list[dict] = []
        matched = False
        overrides = parsed.get("overrides")
        if overrides is not None:
            if not isinstance(overrides, dict):
                raise ValueError(f"overrides must be an object in {path}")
            matched = True
            for event_id in sorted(overrides):
                patch = overrides[event_id]
                if not isinstance(patch, dict):
                    raise ValueError(f"override for {event_id} must be an object in {path}")
                item = dict(patch)
                item.setdefault("eventId", event_id)
                entries.append(item)
        if "events" in parsed:
            if not isinstance(parsed["events"], list):
                raise ValueError(f"events must be an array in {path}")
            matched = True
            entries.extend(parsed["events"])
        if "recipes" in parsed:
            if not isinstance(parsed["recipes"], list):
                raise ValueError(f"recipes must be an array in {path}")
            matched = True
            entries.extend(parsed["recipes"])
        if not matched and "eventId" in parsed:
            matched = True
            entries.append(parsed)
        if matched:
            return entries
    raise ValueError(f"unsupported recipe overlay format in {path}")


def _recipe_sort_key(path: Path, recipes_dir: Path) -> tuple[int, str]:
    rel = path.relative_to(recipes_dir).as_posix()
    priority = 0 if rel in ("chastity-override.json", "legacy-l2.json") else 1
    return (priority, rel)


def load_recipe_overlays(recipes_dir: Path) -> tuple[list[dict], bytes]:
    if not recipes_dir.is_dir():
        raise ValueError(f"recipes directory not found: {recipes_dir}")
    files = sorted((p for p in recipes_dir.rglob("*.json") if p.is_file()), key=lambda p: _recipe_sort_key(p, recipes_dir))
    entries: list[dict] = []
    digest_chunks: list[bytes] = []
    for path in files:
        rel = path.relative_to(recipes_dir).as_posix()
        raw = path.read_bytes()
        digest_chunks.append(rel.encode("utf-8") + b"\0" + raw + b"\0")
        entries.extend(_extract_overlay_entries(json.loads(raw), path))
    return entries, b"".join(digest_chunks)


def _deep_merge_dict(base: dict, patch: dict) -> dict:
    merged = dict(base)
    for key, value in patch.items():
        if isinstance(value, dict) and isinstance(merged.get(key), dict):
            merged[key] = _deep_merge_dict(merged[key], value)
        else:
            merged[key] = value
    return merged


def _merge_overlay_entry(base: dict, overlay: dict) -> dict:
    merged = dict(base)
    for key, value in overlay.items():
        if key == "addTags" and isinstance(value, list):
            existing = list(merged.get("tags") or []) if isinstance(merged.get("tags"), list) else []
            merged["tags"] = [*existing, *value]
        elif key == "setup" and isinstance(value, dict) and isinstance(merged.get("setup"), dict):
            merged["setup"] = _deep_merge_dict(merged["setup"], value)
        elif key == "trigger" and isinstance(value, dict) and isinstance(merged.get("trigger"), dict):
            base_kind = merged["trigger"].get("kind")
            next_kind = value.get("kind") or value.get("type")
            merged["trigger"] = _deep_merge_dict(merged["trigger"], value) if (not next_kind or next_kind == base_kind) else dict(value)
        else:
            merged[key] = value
    return merged


def _composed_sort_key(event: dict) -> tuple[int, str, str]:
    return (
        INTERACTION_FORM_ORDER.get(str(event.get("interactionForm") or ""), 99),
        str(event.get("groupId") or ""),
        str(event.get("eventId") or ""),
    )


def compose_catalog(
    base_registry: dict,
    recipes_dir: Path,
    *,
    _overlays: list[dict] | None = None,
) -> dict:
    if not isinstance(base_registry, dict) or not isinstance(base_registry.get("events"), list):
        raise ValueError("base registry must have an events array")
    overlay_entries = _overlays if _overlays is not None else load_recipe_overlays(recipes_dir)[0]
    by_id: dict[str, dict] = {}
    for entry in base_registry["events"]:
        normalized = normalize_v2_recipe(entry)
        event_id = normalized.get("eventId")
        if not _non_empty_str(event_id):
            raise ValueError("base entry missing eventId")
        if event_id in by_id:
            raise ValueError(f"duplicate base eventId: {event_id}")
        by_id[event_id] = normalized
    for overlay in overlay_entries:
        if not isinstance(overlay, dict) or not _non_empty_str(overlay.get("eventId")):
            raise ValueError("overlay entry must be an object with eventId")
        event_id = overlay["eventId"]
        merged = _merge_overlay_entry(by_id[event_id], overlay) if event_id in by_id else overlay
        by_id[event_id] = normalize_v2_recipe(merged)
    events = sorted(by_id.values(), key=_composed_sort_key)
    errors = validate_v2_events(events)
    if errors:
        raise ValueError("invalid composed schema v2 catalog: " + "; ".join(errors[:5]))
    composed = {
        "schemaVersion": 2,
        "gameVersion": base_registry.get("gameVersion", "0.5.13.8"),
        "events": events,
    }
    return composed


def serialize_registry(registry: dict) -> bytes:
    return (json.dumps(registry, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def load_registry(path: Path) -> tuple[dict, bytes]:
    payload = path.read_bytes()
    registry = json.loads(payload)
    schema_version = registry.get("schemaVersion")
    if schema_version not in (1, 2) or not isinstance(registry.get("events"), list):
        raise ValueError("registry must have schemaVersion=1 or 2 and an events array")
    if schema_version == 2:
        errors = validate_v2_events(registry["events"])
        if errors:
            raise ValueError("invalid schema v2 registry: " + "; ".join(errors[:5]))
    return registry, payload


_CATALOG_EVENTS_RE = re.compile(
    r"const EVENTS = Object\.freeze\(JSON\.parse\('((?:\\.|[^'\\\r\n])*)'\)\);"
)
_SCHEMA_VERSION_RE = re.compile(r"const SCHEMA_VERSION = ([12]);")
_SOURCE_SHA256_RE = re.compile(r"\* Source SHA-256: ([0-9a-f]{64})")


def _encode_events_js_expr(events: list[dict[str, Any]]) -> str:
    """Encode events as a compact single-quoted JSON.parse(...) JS expression."""
    compact_json = json.dumps(events, ensure_ascii=False, separators=(",", ":"))
    escaped = (
        compact_json
        .replace("\\", "\\\\")
        .replace("'", "\\'")
        .replace("\u2028", "\\\\u2028")
        .replace("\u2029", "\\\\u2029")
        .replace("<", "\\\\u003c")
    )
    return f"JSON.parse('{escaped}')"


def extract_runtime_catalog_metadata(js_text: str) -> dict[str, Any]:
    """Parse schemaVersion, sourceSha256, and compact JSON.parse events from CE_StoryCatalog.js."""
    version_match = _SCHEMA_VERSION_RE.search(js_text)
    digest_match = _SOURCE_SHA256_RE.search(js_text)
    events_match = _CATALOG_EVENTS_RE.search(js_text)
    if not version_match or not digest_match or not events_match:
        raise ValueError("runtime catalog JS is missing compact metadata or JSON.parse payload")
    raw_js_str = events_match.group(1)
    json_str = re.sub(r"\\(\\|')", lambda match: match.group(1), raw_js_str)
    events = json.loads(json_str)
    if not isinstance(events, list):
        raise ValueError("runtime catalog EVENTS payload is not a JSON array")
    return {
        "schemaVersion": int(version_match.group(1)),
        "sourceSha256": digest_match.group(1),
        "hasDeepFreeze": "deepFreeze" in js_text,
        "events": events,
    }


def render(
    registry: dict,
    source_payload: bytes | None = None,
    *,
    source_digest: str | None = None,
) -> str:
    schema_version = registry.get("schemaVersion", 1)
    if schema_version not in (1, 2):
        raise ValueError(f"unsupported schemaVersion: {schema_version!r}")
    if source_digest is not None:
        digest = source_digest
    elif source_payload is not None:
        digest = hashlib.sha256(source_payload).hexdigest()
    else:
        raise ValueError("render requires source_payload or source_digest")
    events_expr = _encode_events_js_expr(registry["events"])
    if schema_version == 2:
        return PREFIX_V2.format(digest=digest) + events_expr + SUFFIX_V2
    return PREFIX.format(digest=digest) + events_expr + SUFFIX


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--registry", type=Path, default=None)
    parser.add_argument("--recipes-dir", type=Path, default=None)
    parser.add_argument("--registry-out", type=Path, default=None)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args(argv)

    if args.registry is None and args.recipes_dir is None:
        base_path = DEFAULT_BASE_CATALOG
        recipes_dir = DEFAULT_RECIPES_DIR
        registry_out = args.registry_out or DEFAULT_REGISTRY
        registry, _ = load_registry(base_path)
        overlay_entries, _ = load_recipe_overlays(recipes_dir)
        registry = compose_catalog(registry, recipes_dir, _overlays=overlay_entries)
        composed_bytes = serialize_registry(registry)
        expected_js = render(registry, composed_bytes)
        if args.check:
            if not registry_out.is_file() or registry_out.read_bytes() != composed_bytes:
                print(f"composed registry is stale: {registry_out}")
                return 1
            if not args.output.is_file() or args.output.read_text(encoding="utf-8") != expected_js:
                print(f"generated catalog is stale: {args.output}")
                return 1
            print(f"generated catalog is current: {len(registry['events'])} events")
            return 0
        registry_out.parent.mkdir(parents=True, exist_ok=True)
        registry_out.write_bytes(composed_bytes)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(expected_js, encoding="utf-8")
        print(f"generated {registry_out} and {args.output}: {len(registry['events'])} events")
        return 0

    registry_in = args.registry or DEFAULT_REGISTRY
    registry, payload = load_registry(registry_in)
    if args.recipes_dir is not None:
        overlay_entries, overlay_digest_bytes = load_recipe_overlays(args.recipes_dir)
        registry = compose_catalog(registry, args.recipes_dir, _overlays=overlay_entries)
        if args.registry_out is not None:
            composed_bytes = serialize_registry(registry)
            expected = render(registry, composed_bytes)
            if args.check:
                if not args.registry_out.is_file() or args.registry_out.read_bytes() != composed_bytes:
                    print(f"composed registry is stale: {args.registry_out}")
                    return 1
                if not args.output.is_file() or args.output.read_text(encoding="utf-8") != expected:
                    print(f"generated catalog is stale: {args.output}")
                    return 1
                print(f"generated catalog is current: {len(registry['events'])} events")
                return 0
            args.registry_out.parent.mkdir(parents=True, exist_ok=True)
            args.registry_out.write_bytes(composed_bytes)
            args.output.parent.mkdir(parents=True, exist_ok=True)
            args.output.write_text(expected, encoding="utf-8")
            print(f"generated {args.registry_out} and {args.output}: {len(registry['events'])} events")
            return 0
        payload = payload + b"\0" + overlay_digest_bytes

    expected = render(registry, payload)
    if args.check:
        if not args.output.is_file() or args.output.read_text(encoding="utf-8") != expected:
            print(f"generated catalog is stale: {args.output}")
            return 1
        print(f"generated catalog is current: {len(registry['events'])} events")
        return 0
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(expected, encoding="utf-8")
    print(f"generated {args.output}: {len(registry['events'])} events")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
