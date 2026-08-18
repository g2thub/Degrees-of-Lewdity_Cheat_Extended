/**
 * Generated from story-events.json by tools/build_story_catalog.py.
 * Source SHA-256: fc97791947abc60dc401c4ff6133a4c03298e504e9b9cf6d55ef9a0676b0a7b1
 * Do not edit event definitions in this file.
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, catalogApi) {
        if (!target.setup || !Object.isExtensible(target.setup)) return false;
        target.setup.CEStoryCatalog = catalogApi;
        return true;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const SCHEMA_VERSION = 1;

    function deepFreeze(value) {
        if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
        for (const child of Object.values(value)) deepFreeze(child);
        return Object.freeze(value);
    }

    const EVENTS = deepFreeze(
        [
            {
                "eventId": "dol-0.5.10.12:dance-studio:dancing-lesson",
                "seriesId": "dol-0.5.10.12:dance-studio:courses",
                "seriesTitle": "Dance Studio Courses",
                "seriesTitleZhCN": "舞蹈工作室课程",
                "title": "Dancing Lesson",
                "titleZhCN": "舞蹈课程",
                "gameVersion": "0.5.10.12",
                "entryPassage": "Dance Studio",
                "storyStart": "Dancing Lesson",
                "riskLevel": "R1",
                "adaptationStatus": "source-adapted",
                "adapterKey": "CEStoryB1DancingLesson",
                "requirements": [
                    {
                        "id": "stress",
                        "action": "set-below"
                    },
                    {
                        "id": "arousal-guard",
                        "action": "set-below"
                    },
                    {
                        "id": "money",
                        "action": "set-boundary"
                    },
                    {
                        "id": "exposure",
                        "action": "native-clothing-transaction"
                    },
                    {
                        "id": "opening-hours",
                        "action": "native-time-transaction"
                    }
                ]
            },
            {
                "eventId": "dol-0.5.10.12:dance-studio:heel-lesson",
                "seriesId": "dol-0.5.10.12:dance-studio:courses",
                "seriesTitle": "Dance Studio Courses",
                "seriesTitleZhCN": "舞蹈工作室课程",
                "title": "Heel Lesson",
                "titleZhCN": "高跟鞋课程",
                "gameVersion": "0.5.10.12",
                "entryPassage": "Dance Studio",
                "storyStart": "Heel Lesson",
                "riskLevel": "R1",
                "adaptationStatus": "source-adapted",
                "adapterKey": "CEStoryD1HeelLesson",
                "requirements": [
                    {
                        "id": "weekday",
                        "action": "native-weekday-transaction"
                    },
                    {
                        "id": "footwear",
                        "action": "native-clothing-transaction"
                    },
                    {
                        "id": "money",
                        "action": "set-boundary"
                    },
                    {
                        "id": "exposure",
                        "action": "native-clothing-transaction"
                    }
                ]
            },
            {
                "eventId": "dol-0.5.10.12:dance-studio:yoga-class",
                "seriesId": "dol-0.5.10.12:dance-studio:courses",
                "seriesTitle": "Dance Studio Courses",
                "seriesTitleZhCN": "舞蹈工作室课程",
                "title": "Yoga Classes Change Room",
                "titleZhCN": "瑜伽课程更衣室",
                "gameVersion": "0.5.10.12",
                "entryPassage": "Dance Studio",
                "storyStart": "Yoga Classes Change Room",
                "riskLevel": "R1",
                "adaptationStatus": "source-adapted",
                "adapterKey": "CEStoryB2YogaClass",
                "requirements": [
                    {
                        "id": "weekday",
                        "action": "native-weekday-transaction"
                    },
                    {
                        "id": "money",
                        "action": "set-boundary"
                    }
                ]
            },
            {
                "eventId": "dol-0.5.10.12:soup-kitchen:maths-help",
                "seriesId": "dol-0.5.10.12:river-soup-kitchen-and-maths-project",
                "seriesTitle": "River Soup Kitchen and Maths Project",
                "seriesTitleZhCN": "River 汤厨房与数学项目",
                "title": "Soup Kitchen Maths",
                "titleZhCN": "汤厨房数学辅导",
                "gameVersion": "0.5.10.12",
                "entryPassage": "Soup Kitchen",
                "storyStart": "Soup Kitchen Maths",
                "riskLevel": "R1",
                "adaptationStatus": "source-adapted",
                "adapterKey": "CEStoryC1SoupKitchenMaths",
                "requirements": [
                    {
                        "id": "maths-project-active",
                        "action": "preserve-task-stage"
                    },
                    {
                        "id": "not-already-helped",
                        "action": "preserve-completion-state"
                    },
                    {
                        "id": "river-exists",
                        "action": "preserve-npc-existence"
                    },
                    {
                        "id": "river-love",
                        "action": "native-relationship-transaction"
                    },
                    {
                        "id": "source-initialized",
                        "action": "preserve-source-introduction"
                    },
                    {
                        "id": "source-open",
                        "action": "preserve-source-hours"
                    }
                ]
            },
            {
                "eventId": "dol-0.5.10.12:robin:hug-cuddle",
                "seriesId": "dol-0.5.10.12:robin:core-relationship-and-orphanage",
                "seriesTitle": "Robin Hug and Cuddle",
                "seriesTitleZhCN": "Robin 拥抱与依偎",
                "title": "Robin Hug Cuddle",
                "titleZhCN": "与 Robin 拥抱依偎",
                "gameVersion": "0.5.10.12",
                "entryPassage": "Robin's Room Entrance",
                "storyStart": "Robin Hug Cuddle",
                "riskLevel": "R2",
                "adaptationStatus": "source-adapted",
                "adapterKey": "CEStoryC2RobinHugCuddle",
                "requirements": [
                    {
                        "id": "player-trauma",
                        "action": "set-boundary"
                    },
                    {
                        "id": "robin-exists",
                        "action": "preserve-npc-existence"
                    },
                    {
                        "id": "robin-initialized",
                        "action": "preserve-source-introduction"
                    },
                    {
                        "id": "robin-love",
                        "action": "native-relationship-transaction"
                    },
                    {
                        "id": "robin-trauma",
                        "action": "native-relationship-transaction"
                    },
                    {
                        "id": "robin-hurt",
                        "action": "native-relationship-transaction"
                    },
                    {
                        "id": "debt-route",
                        "action": "preserve-route-state"
                    },
                    {
                        "id": "missing-route",
                        "action": "preserve-route-state"
                    },
                    {
                        "id": "room-location",
                        "action": "preserve-npc-schedule"
                    },
                    {
                        "id": "source-priority",
                        "action": "preserve-priority-branch"
                    },
                    {
                        "id": "not-already-hugging",
                        "action": "preserve-session-state"
                    }
                ]
            },
            {
                "eventId": "dol-0.5.10.12:market:stall-rent",
                "seriesId": "dol-0.5.10.12:market-stall-work-and-rent",
                "seriesTitle": "Market stall work and rent",
                "seriesTitleZhCN": "市场摊位工作与租赁",
                "title": "Stall Rent",
                "titleZhCN": "租用市场摊位",
                "gameVersion": "0.5.10.12",
                "entryPassage": "Connudatus Street",
                "storyStart": "Stall Rent",
                "riskLevel": "R1",
                "adaptationStatus": "source-adapted",
                "adapterKey": "CEStoryD2StallRent",
                "requirements": [
                    {
                        "id": "dawn",
                        "action": "native-time-transaction"
                    },
                    {
                        "id": "not-already-rented",
                        "action": "preserve-task-stage"
                    },
                    {
                        "id": "exposure",
                        "action": "native-clothing-transaction"
                    },
                    {
                        "id": "not-gagged",
                        "action": "preserve-restraint-state"
                    },
                    {
                        "id": "arms-not-both-bound",
                        "action": "preserve-restraint-state"
                    },
                    {
                        "id": "money",
                        "action": "set-boundary"
                    },
                    {
                        "id": "sale-sample",
                        "action": "preserve-inventory"
                    },
                    {
                        "id": "source-priority-clear",
                        "action": "preserve-priority-branch"
                    }
                ]
            }
        ]
    );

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
