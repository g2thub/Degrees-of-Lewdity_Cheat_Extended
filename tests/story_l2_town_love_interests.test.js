'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const RECIPE_FILE = path.join(ROOT, 'data', 'story', '0.5.13.8', 'recipes', 'l2-town-love-interests.json');
const CHASTITY_RECIPE_FILE = path.join(ROOT, 'data', 'story', '0.5.13.8', 'recipes', 'chastity-override.json');
const STORY_EVENTS_FILE = path.join(ROOT, 'story-events.json');

const FORBIDDEN_COLLISION_IDS = new Set([
    'dol-0.5.13.8:passage:fishing-whitney-pier-bet',
    'dol-0.5.13.8:passage:whitney-home-examine-wait',
    'dol-0.5.13.8:passage:temple-scriptorium-altar',
    'dol-0.5.13.8:passage:prison-kylar',
    'dol-0.5.13.8:chastity:pool:confession-sydney-romance',
    'dol-0.5.13.8:passage:wraith-snatched-intro',
    'dol-0.5.13.8:passage:streetalex1',
]);

const ROBIN_EVENT_IDS = [
    'dol-0.5.13.8:passage:robin-s-room-entrance',
    'dol-0.5.13.8:passage:robin-hug-cuddle',
    'dol-0.5.13.8:passage:bed-robin-sex',
    'dol-0.5.13.8:passage:robin-s-lemonade',
    'dol-0.5.13.8:passage:robin-walk-cinema',
    'dol-0.5.13.8:passage:robin-amusements',
    'dol-0.5.13.8:passage:robin-cd-socialise',
    'dol-0.5.13.8:passage:robin-pillory-intro',
    'dol-0.5.13.8:passage:robin-mist-intro',
    'dol-0.5.13.8:passage:bailey-s-office',
    'dol-0.5.13.8:passage:canteen-lunch-robin',
    'dol-0.5.13.8:passage:robin-walk-school',
    'dol-0.5.13.8:crossover:robin-bailey-underground-escape',
    'dol-0.5.13.8:crossover:canteen-robin-whitney',
];

const WHITNEY_EVENT_IDS = [
    'dol-0.5.13.8:passage:school-leave-whitney',
    'dol-0.5.13.8:pool:school-leave-whitney:whitney-gate-kiss',
    'dol-0.5.13.8:pool:school-leave-whitney:whitney-gate-shopping-romance',
    'dol-0.5.13.8:passage:whitney-park',
    'dol-0.5.13.8:passage:whitney-home-knock',
    'dol-0.5.13.8:pool:whitney-home-events:whitney-flat-search',
    'dol-0.5.13.8:passage:whitney-gifts',
    'dol-0.5.13.8:passage:whitney-abduction',
    'dol-0.5.13.8:passage:whitney-maths-exam',
    'dol-0.5.13.8:passage:street-bully-orphanage-wait',
    'dol-0.5.13.8:crossover:whitney-sydney-dildo-thief',
    'dol-0.5.13.8:crossover:alex-whitney-cafe',
];

const KYLAR_EVENT_IDS = [
    'dol-0.5.13.8:passage:kylar-intro-intervene',
    'dol-0.5.13.8:passage:kylar-courtyard',
    'dol-0.5.13.8:passage:kylar-library',
    'dol-0.5.13.8:passage:kylar-park',
    'dol-0.5.13.8:passage:kylar-arcade',
    'dol-0.5.13.8:passage:kylar-basement',
    'dol-0.5.13.8:passage:kylar-abduction-intro',
    'dol-0.5.13.8:passage:kylar-halloween',
    'dol-0.5.13.8:pool:kylar-tease:kylarflirtcheek',
    'dol-0.5.13.8:pool:kylarwatched:kylarwatchstaring',
];

const SYDNEY_EVENT_IDS = [
    'dol-0.5.13.8:passage:sydney-library-intro',
    'dol-0.5.13.8:passage:sydney-romance',
    'dol-0.5.13.8:passage:sydney-temple-pure',
    'dol-0.5.13.8:passage:sydney-temple-corrupt',
    'dol-0.5.13.8:passage:sydney-temple-test',
    'dol-0.5.13.8:passage:temple-sydney',
    'dol-0.5.13.8:passage:sydney-walk',
    'dol-0.5.13.8:passage:sydney-walk-beach',
    'dol-0.5.13.8:passage:sydney-gifts',
    'dol-0.5.13.8:passage:sydney-leighton-intervene',
    'dol-0.5.13.8:passage:canteen-lunch-sydney',
    'dol-0.5.13.8:crossover:sydney-adultshop-backroom',
];

const AVERY_EVENT_IDS = [
    'dol-0.5.13.8:passage:avery-date',
    'dol-0.5.13.8:passage:avery-office-assistant',
    'dol-0.5.13.8:passage:avery-office-meeting',
    'dol-0.5.13.8:pool:avery-office-work:avery-office-lunch-break',
    'dol-0.5.13.8:passage:mansion-intro',
    'dol-0.5.13.8:passage:mansion-intro-orphanage-avery',
    'dol-0.5.13.8:passage:mansion-return-bed-work',
    'dol-0.5.13.8:passage:avery-dismissal-intro',
    'dol-0.5.13.8:passage:avery-dismissal-bar',
    'dol-0.5.13.8:passage:avery-card',
    'dol-0.5.13.8:passage:avery-helicopter',
    'dol-0.5.13.8:passage:skyscraper-foundation-avery',
];

const GWYLAN_EVENT_IDS = [
    'dol-0.5.13.8:passage:forest-shop-intro',
    'dol-0.5.13.8:passage:forest-shop',
    'dol-0.5.13.8:passage:gwylan-request',
    'dol-0.5.13.8:passage:gwylan-dog-bed-request',
    'dol-0.5.13.8:passage:gwylan-ritual-select',
    'dol-0.5.13.8:passage:gwylan-ritual-start',
    'dol-0.5.13.8:passage:gwylan-hypnosis-start',
    'dol-0.5.13.8:passage:gwylan-yearning-start',
    'dol-0.5.13.8:passage:gwylan-gifts',
    'dol-0.5.13.8:passage:gwylan-ocean-breeze',
    'dol-0.5.13.8:passage:forest-shop-entrance',
    'dol-0.5.13.8:passage:forest-shop-hunt-intro',
    'dol-0.5.13.8:crossover:gwylan-forest-wraith-rescue',
];

class FakeElement {
    constructor(tagName) {
        this.tagName = tagName.toUpperCase();
        this.id = '';
        this.className = '';
        this.textContent = '';
        this.type = '';
        this.disabled = false;
        this.onclick = null;
        this.style = {};
        this.children = [];
        this.parentNode = null;
        this.attributes = {};
    }

    setAttribute(name, value) {
        this.attributes[name] = String(value);
    }

    appendChild(child) {
        if (!child) return child;
        if (child.tagName === 'FRAGMENT') {
            for (const item of [...child.children]) this.appendChild(item);
            return child;
        }
        if (child.parentNode) child.parentNode.removeChild(child);
        child.parentNode = this;
        this.children.push(child);
        return child;
    }

    removeChild(child) {
        const idx = this.children.indexOf(child);
        if (idx !== -1) {
            this.children.splice(idx, 1);
            child.parentNode = null;
        }
        return child;
    }

    remove() {
        if (this.parentNode) this.parentNode.removeChild(this);
    }

    querySelector(selector) {
        if (selector === '.passage') return findAll(this, node => hasClass(node, 'passage'))[0] || null;
        if (selector.startsWith('#')) {
            const targetId = selector.slice(1);
            return findAll(this, node => node.id === targetId)[0] || null;
        }
        return null;
    }

    set innerHTML(value) {
        assert.equal(value, '');
        for (const child of this.children) child.parentNode = null;
        this.children = [];
    }
}

function findAll(node, predicate) {
    if (!node) return [];
    const matches = predicate(node) ? [node] : [];
    for (const child of node.children || []) {
        matches.push(...findAll(child, predicate));
    }
    return matches;
}

function hasClass(node, cls) {
    return String(node?.className || '').split(/\s+/).includes(cls);
}

const BASE_NPC_NAMES = [
    'Avery', 'Bailey', 'Briar', 'Charlie', 'Darryl', 'Doren', 'Eden', 'Gwylan',
    'Harper', 'Jordan', 'Kylar', 'Landry', 'Leighton', 'Mason', 'Morgan', 'River',
    'Robin', 'Sam', 'Sirris', 'Whitney', 'Winter', 'Black Wolf', 'Niki', 'Quinn',
    'Remy', 'Alex', 'Great Hawk', 'Wren', 'Sydney', 'Ivory Wraith', 'Zephyr', 'Night Monster',
];

function createSugarCubeMockHost(overrides = {}) {
    const passagesMap = new Map();
    for (const item of overrides.passages || ['Bedroom']) {
        if (typeof item === 'string') {
            passagesMap.set(item, { title: item, text: '' });
        } else {
            passagesMap.set(item.title, { title: item.title, text: item.text || '' });
        }
    }

    const played = [];
    const executedEvents = [];
    const listeners = new Map();
    const oneListeners = new Map();
    const timeCalls = [];

    const body = new FakeElement('body');
    const passagesContainer = new FakeElement('div');
    passagesContainer.id = 'passages';
    const activePassageEl = new FakeElement('div');
    activePassageEl.className = 'passage';
    passagesContainer.appendChild(activePassageEl);
    body.appendChild(passagesContainer);

    const document = {
        body,
        createElement: tag => new FakeElement(tag),
        createDocumentFragment: () => new FakeElement('FRAGMENT'),
        getElementById: id => findAll(body, node => node.id === id)[0] || null,
    };

    const variables = structuredClone(overrides.V || {
        passage: 'Bedroom',
        location: 'home',
        bus: 'home',
        weather: 'clear',
        outside: 0,
        inwater: 0,
        timeStamp: 36000,
        daystate: 'day',
        money: 123,
        grace: 0,
        temple_rank: 'prospective',
        templePromised: undefined,
        robinromance: 0,
        robindebt: 0,
        robindebtlimit: 5,
        robindebtevent: 0,
        robinmissing: 0,
        robinpaid: 0,
        whitneyromance: 0,
        kylar_state: '',
        sydneyromance: 0,
        averydate: 0,
        exposed: 0,
        player: { penisExist: false, vaginaExist: true },
        worn: {
            upper: { name: 't-shirt', variable: 'tshirt', type: ['normal'], integrity: 100, exposed: 0 },
            lower: { name: 'jeans', variable: 'jeans', type: ['normal'], integrity: 100, exposed: 0 },
            under_upper: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
            under_lower: { name: 'plain panties', variable: 'plainpanties', type: ['normal'], integrity: 100, exposed: 0 },
            handheld: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0 },
            genitals: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, origin: undefined },
            neck: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, cursed: 0 },
        },
        wardrobe: { upper: [], lower: [], under_upper: [], under_lower: [], genitals: [], handheld: [] },
        outfit: [],
        NPCNameList: [...BASE_NPC_NAMES],
        NPCName: BASE_NPC_NAMES.map(nam => ({
            nam,
            description: nam,
            love: 0,
            lust: 0,
            rage: 0,
            dom: 0,
            trust: 0,
            trauma: 0,
            init: 0,
            state: '',
            purity: 0,
            corruption: 0,
            crossdress: 0,
            cdquest: 0,
        })),
        NPCList: [],
        foodstuff: {
            pizza: { name: 'pizza', food: { handheld_gift: true } },
            apple_crumble: { name: 'apple crumble', food: { handheld_gift: true } },
            plum_pudding: { name: 'plum pudding', food: { handheld_gift: true } },
        },
        plants_known: [],
        settings: { tentaclesEnabled: false, hypnosisEnabled: false, bodyWritingLevel: 1 },
        feats: { locked: false, currentSave: {}, allSaves: {} },
    });

    const temporary = structuredClone(overrides.T || { initialTemp: 'keep' });
    const state = {
        active: { title: variables.passage || 'Bedroom' },
        get passage() { return state.active.title; },
        variables,
        temporary,
    };

    const C = { npc: {} };
    for (let i = 0; i < BASE_NPC_NAMES.length; i += 1) {
        const npcName = BASE_NPC_NAMES[i];
        Object.defineProperty(C.npc, npcName, {
            enumerable: true,
            get: () => state.variables.NPCName[i],
            set: val => { state.variables.NPCName[i] = val; },
        });
    }

    class DateTime {
        constructor(year = 2022, month = 9, day = 4, hour = 0, minute = 0, second = 0) {
            if (arguments.length === 1) {
                const ts = typeof year === 'number' ? year : year.timeStamp;
                const d = new Date(Date.UTC(2022, 8, 4, 7, 0, 0) + (ts * 1000));
                this.year = d.getUTCFullYear();
                this.month = d.getUTCMonth() + 1;
                this.day = d.getUTCDate();
                this.hour = d.getUTCHours();
                this.minute = d.getUTCMinutes();
                this.second = d.getUTCSeconds();
                this.timeStamp = ts;
            } else {
                const base = Date.UTC(2022, 8, 4, 7, 0, 0);
                const target = Date.UTC(year, month - 1, day, hour, minute, second);
                this.year = year;
                this.month = month;
                this.day = day;
                this.hour = hour;
                this.minute = minute;
                this.second = second;
                this.timeStamp = Math.floor((target - base) / 1000);
            }
        }
        get weekDay() {
            const d = new Date(Date.UTC(this.year, this.month - 1, this.day));
            return d.getUTCDay() + 1;
        }
        get dayState() {
            if (this.hour < 6) return 'night';
            if (this.hour < 9) return 'dawn';
            if (this.hour < 18) return 'day';
            if (this.hour < 21) return 'dusk';
            return 'night';
        }
    }

    let currentDate = new DateTime(variables.timeStamp || 0);
    const Time = {
        get date() { return currentDate; },
        get year() { return currentDate.year; },
        get month() { return currentDate.month; },
        get monthDay() { return currentDate.day; },
        get hour() { return currentDate.hour; },
        get minute() { return currentDate.minute; },
        get weekDay() { return currentDate.weekDay; },
        get dayState() { return currentDate.dayState; },
        set(ts = state.variables.timeStamp) {
            if (ts instanceof DateTime) {
                state.variables.timeStamp = ts.timeStamp;
                currentDate = ts;
            } else {
                state.variables.timeStamp = ts;
                currentDate = new DateTime(ts);
            }
            timeCalls.push(state.variables.timeStamp);
        },
        setDate(dt) { Time.set(dt); },
        setTime(hour, minute = 0) {
            Time.setDate(new DateTime(currentDate.year, currentDate.month, currentDate.day, hour, minute, 0));
        },
    };
    Time.set(variables.timeStamp);
    timeCalls.length = 0;

    const jQuery = () => ({
        off(event, handler) {
            if (!handler) {
                for (const key of [...listeners.keys()]) {
                    if (key === event || key.startsWith(event + '.')) listeners.delete(key);
                }
                for (const key of [...oneListeners.keys()]) {
                    if (key === event || key.startsWith(event + '.')) oneListeners.delete(key);
                }
            } else {
                listeners.set(event, (listeners.get(event) || []).filter(item => item !== handler));
                oneListeners.set(event, (oneListeners.get(event) || []).filter(item => item !== handler));
            }
            return this;
        },
        on(event, handler) {
            const list = listeners.get(event) || [];
            list.push(handler);
            listeners.set(event, list);
            return this;
        },
        one(event, handler) {
            const list = oneListeners.get(event) || [];
            list.push(handler);
            oneListeners.set(event, list);
            return this;
        },
    });

    const emit = (event, payload) => {
        const evtObj = { type: event, ...(payload && typeof payload === 'object' ? payload : {}) };
        for (const [key, handlers] of [...listeners.entries()]) {
            if (key === event || key.startsWith(event + '.')) {
                for (const handler of [...handlers]) handler(evtObj, payload);
            }
        }
        for (const [key, handlers] of [...oneListeners.entries()]) {
            if (key === event || key.startsWith(event + '.')) {
                oneListeners.delete(key);
                for (const handler of [...handlers]) handler(evtObj, payload);
            }
        }
    };

    function rollWeightedRandomFromArray(items) {
        return items.find(el => el && Number(el.weight) > 0) || null;
    }

    const macros = new Map();
    macros.set('cleareventpool', {
        name: 'cleareventpool',
        handler() { state.temporary.eventpool = []; },
    });
    macros.set('addinlineevent', {
        name: 'addinlineevent',
        handler(name, weight = 1, content = '') {
            state.temporary.eventpool.push({ name, weight, content });
        },
    });
    macros.set('addevent', {
        name: 'addevent',
        handler(widget, weight = 1) {
            state.temporary.eventpool.push({ name: widget, weight, content: `<<${widget}>>` });
        },
    });
    macros.set('runeventpool', {
        name: 'runeventpool',
        handler() {
            let pick;
            if (state.variables.eventPoolOverride !== undefined) {
                pick = state.temporary.eventpool.find(e => e.name === state.variables.eventPoolOverride);
                delete state.variables.eventPoolOverride;
            }
            if (!pick) pick = host.rollWeightedRandomFromArray(state.temporary.eventpool);
            if (!pick) throw new Error('Event pool is empty');
            executedEvents.push(pick.name);
            runWiki(this.output, pick.content);
        },
    });
    if (overrides.widgets) {
        for (const [name, fn] of Object.entries(overrides.widgets)) {
            macros.set(name, { name, handler: fn });
        }
    }

    const Macro = {
        has: name => macros.has(name),
        get: name => macros.get(name) || null,
        add(name, def) { macros.set(name, { name, ...def }); },
    };

    const Config = {
        passages: { onProcess: overrides.onProcess || null },
    };

    function runWiki(outputEl, text) {
        const macroMatches = [...String(text || '').matchAll(/<<([A-Za-z0-9_-]+)(?:\s+([^>]*))?>>/g)];
        if (macroMatches.length === 0) {
            if (outputEl && typeof outputEl.appendChild === 'function') {
                const span = document.createElement('span');
                span.textContent = String(text || '');
                outputEl.appendChild(span);
            }
            return;
        }
        for (const match of macroMatches) {
            const macroName = match[1];
            const rawArgs = (match[2] || '').trim();
            const args = rawArgs
                ? [...rawArgs.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3])
                : [];
            const macroDef = macros.get(macroName);
            if (macroDef && typeof macroDef.handler === 'function') {
                macroDef.handler.apply({ output: outputEl, args }, args);
            }
        }
    }

    function Wikifier(outputEl, text) {
        runWiki(outputEl, text);
    }
    Wikifier.wikifyEval = text => {
        const frag = document.createDocumentFragment();
        runWiki(frag, text);
        return frag;
    };

    const Story = {
        has: title => passagesMap.has(title),
        get: title => passagesMap.get(title),
    };

    const Engine = {
        play(rawTitle) {
            const passageArgs = { name: rawTitle };
            emit(':passageoverride', passageArgs);
            const title = passageArgs.name;
            played.push(title);
            state.active.title = title;
            for (const key of Object.keys(state.temporary)) delete state.temporary[key];
            const passageObj = { title, text: passagesMap.get(title)?.text || '' };
            emit(':passageinit', { passage: passageObj });
            if (typeof Config.passages.onProcess === 'function') {
                passageObj.text = Config.passages.onProcess(passageObj) ?? passageObj.text;
            }
            emit(':passagestart', { passage: passageObj });
            activePassageEl.innerHTML = '';
            if (typeof overrides.onPlay === 'function') {
                const res = overrides.onPlay(title, host, activePassageEl);
                if (res === false) return false;
            }
            if (passageObj.text) runWiki(activePassageEl, passageObj.text);
            emit(':passagedisplay', { passage: passageObj });
            return undefined;
        },
    };

    const host = {
        StartConfig: { version: '0.5.13.8' },
        confirm: overrides.confirm || (() => false),
        setup: {
            NPCNameList: [...BASE_NPC_NAMES],
            foodstuff: variables.foodstuff,
            clothes: {
                handheld: [{ name: 'naked', variable: 'naked', type: ['naked'], integrity: 0 }],
                upper: [
                    { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
                    { name: 't-shirt', variable: 'tshirt', type: ['normal'], integrity: 100, exposed: 0 },
                    { name: 'school shirt', variable: 'schoolshirt', type: ['school', 'normal'], integrity: 200, exposed: 0 },
                    { name: 'tuxedo jacket', variable: 'tuxedojacket', type: ['formal', 'normal'], integrity: 200, exposed: 0 },
                ],
                lower: [
                    { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
                    { name: 'jeans', variable: 'jeans', type: ['normal'], integrity: 100, exposed: 0 },
                    { name: 'school shorts', variable: 'schoolshorts', type: ['school', 'normal'], integrity: 200, exposed: 0 },
                    { name: 'tuxedo trousers', variable: 'tuxedotrousers', type: ['formal', 'normal'], integrity: 200, exposed: 0 },
                ],
                under_lower: [
                    { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
                    { name: 'plain panties', variable: 'plainpanties', type: ['normal'], integrity: 100, exposed: 0 },
                ],
                genitals: [{ name: 'naked', variable: 'naked', type: ['naked'], integrity: 0 }],
            },
        },
        document,
        jQuery,
        SugarCube: { Story, Engine, State: state, Macro, Wikifier, Config },
        Story,
        Engine,
        State: state,
        Macro,
        Wikifier,
        Config,
        Time,
        DateTime,
        C,
        rollWeightedRandomFromArray,
        played,
        executedEvents,
        timeCalls,
        emit,
        passagesMap,
    };
    Object.defineProperty(host, 'V', { get: () => state.variables, enumerable: true });
    Object.defineProperty(host, 'T', { get: () => state.temporary, enumerable: true });
    return host;
}

function mountStoryRuntime(host) {
    const schema = require('../scripts/CE_StoryRecipeSchema.js');
    const policy = require('../scripts/CE_StoryVersionPolicy.js');
    const catalog = require('../scripts/CE_StoryCatalog.js');
    const sandboxMod = require('../scripts/CE_StorySandbox.js');
    const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
    const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');
    const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
    const directEntryMod = require('../scripts/CE_StoryDirectEntryAdapter.js');

    host.setup.CEStoryRecipeSchema = schema;
    host.setup.CEStoryVersionPolicy = policy;
    host.setup.CEStoryCatalog = catalog;

    sandboxMod.register(host);
    poolPinMod.register(host);
    widgetMod.register(host);
    directEntryMod.register?.(host);
    host.setup.CEStoryDirectEntry = host.setup.CEStoryDirectEntry || directEntryMod;
    runnerMod.register(host);
    host.emit(':storyready');

    return {
        schema,
        catalog,
        runner: host.setup.CEStoryRecipeRunner,
        sandbox: host.setup.CEStorySandbox,
    };
}

function loadCatalogMap() {
    const catalog = require('../scripts/CE_StoryCatalog.js');
    return new Map(catalog.EVENTS.map(event => [event.eventId, event]));
}

test('Slice 1 (Catalog & Boundary): l2-town-love-interests overlay upgrades Robin arcs to L2 with zero boundary collisions', () => {
    assert.equal(fs.existsSync(RECIPE_FILE), true, 'l2-town-love-interests.json must exist');
    const rawText = fs.readFileSync(RECIPE_FILE, 'utf8');
    assert.equal(rawText.toLowerCase().includes('e2e'), false, 'recipe overlay must never contain "e2e"');

    const recipeBundle = JSON.parse(rawText);
    assert.equal(recipeBundle.schemaVersion, 2);
    assert.equal(recipeBundle.gameVersion, '0.5.13.8');

    const chastityBundle = JSON.parse(fs.readFileSync(CHASTITY_RECIPE_FILE, 'utf8'));
    const chastityIds = new Set(Object.keys(chastityBundle.overrides || {}));
    const touchedIds = [
        ...Object.keys(recipeBundle.overrides || {}),
        ...(recipeBundle.events || []).map(ev => ev.eventId),
    ];

    for (const id of touchedIds) {
        assert.equal(id.includes(':chastity:'), false, `must not touch chastity ID: ${id}`);
        assert.equal(chastityIds.has(id), false, `must not collide with chastity-override.json: ${id}`);
        assert.equal(FORBIDDEN_COLLISION_IDS.has(id), false, `must not collide with T7-T12 owned ID: ${id}`);
        assert.equal(id.includes('pumpkin'), false, `must not touch pumpkin ID: ${id}`);
        assert.equal(id.startsWith('dol-0.5.13.8:passage:manor-'), false, `must not touch Kylar Manor ID: ${id}`);
    }

    const catalogJsonText = fs.readFileSync(STORY_EVENTS_FILE, 'utf8');
    assert.equal(catalogJsonText.toLowerCase().includes('e2e'), false, 'story-events.json must never contain "e2e"');

    const schema = require('../scripts/CE_StoryRecipeSchema.js');
    const catalogMap = loadCatalogMap();
    for (const id of ROBIN_EVENT_IDS) {
        const entry = catalogMap.get(id);
        assert.ok(entry, `Robin L2 entry missing from catalog: ${id}`);
        assert.equal(entry.playabilityTier, 'L2', `${id} must be L2`);
        const validation = schema.validateRecipe(entry);
        assert.equal(validation.valid, true, `${id} failed Schema v2 validation: ${validation.errors.join('; ')}`);
    }
});

test('Slice 1 (Runtime & Sandbox): Robin arcs & Bailey/Whitney crossovers complete multi-step flows and isolate V.NPCName', () => {
    const stepLog = [];
    const host = createSugarCubeMockHost({
        passages: [
            'Bedroom',
            'Orphanage',
            "Bailey's Office",
            "Bailey's Office Robin",
            "Robin's Room Entrance",
            'Robin Hug Cuddle',
            'Bed Robin Sex',
            'Bed Robin Sex Finish',
            "Robin's Lemonade",
            'Robin Walk Cinema',
            'Robin Amusements',
            'Robin CD Socialise',
            'Robin Pillory Intro',
            'Robin Pillory Truth',
            'Robin Mist Intro',
            'Canteen Lunch Robin',
            'Robin Walk School',
            'Underground Robin Escape Stalk',
            'Canteen Robin Whitney',
            'Canteen Robin Whitney Fight',
        ],
        widgets: {
            undergroundEscapeForestRobin() {
                stepLog.push('widget:undergroundEscapeForestRobin');
                const p = host.document.createElement('p');
                p.textContent = 'You emerge in the forest with Robin.';
                this.output.appendChild(p);
            },
        },
        onPlay(title, currentHost) {
            const v = currentHost.V;
            if (title === "Bailey's Office") {
                assert.equal(currentHost.C.npc.Robin.init, 1);
                assert.equal(currentHost.C.npc.Bailey.init, 1);
                assert.equal(currentHost.C.npc.Alex.init, 1);
                assert.equal(v.robindebt, 5);
                assert.equal(v.robindebtlimit, 5);
                assert.equal(v.robindebtevent, 1);
                assert.ok(v.money >= 20000);
                stepLog.push("Bailey's Office");
            } else if (title === "Bailey's Office Robin") {
                v.money -= 5000;
                v.robindebt = 0;
                v.robinpaid = 1;
                currentHost.C.npc.Robin.love += 5;
                stepLog.push("Bailey's Office Robin");
            } else if (title === 'Robin Pillory Intro') {
                assert.equal(v.robinmissing, 'pillory');
                assert.equal(v.robinPillory?.active, true);
                stepLog.push('Robin Pillory Intro');
            } else if (title === 'Robin Pillory Truth') {
                v.robinPillory.known = 1;
                stepLog.push('Robin Pillory Truth');
            } else if (title === "Robin's Lemonade") {
                assert.equal(v.robinromance, 1);
                assert.equal(v.robinmissing, 0);
                assert.ok(currentHost.C.npc.Robin.love >= 60);
                assert.ok(v.money >= 500);
                currentHost.C.npc.Robin.love += 2;
                stepLog.push("Robin's Lemonade");
            } else if (title === 'Underground Robin Escape Stalk') {
                assert.equal(v.robinromance, 1);
                assert.equal(v.undergroundbrothel?.robin, true);
                assert.equal(v.molestationstart, 1);
                stepLog.push('Underground Robin Escape Stalk');
            } else if (title === 'Canteen Robin Whitney') {
                assert.equal(currentHost.C.npc.Robin.init, 1);
                assert.equal(currentHost.C.npc.Whitney.init, 1);
                assert.equal(currentHost.C.npc.Whitney.state, 'active');
                stepLog.push('Canteen Robin Whitney');
            } else if (title === 'Canteen Robin Whitney Fight') {
                currentHost.C.npc.Whitney.dom -= 1;
                currentHost.C.npc.Robin.love += 3;
                stepLog.push('Canteen Robin Whitney Fight');
            }
        },
    });

    const robinIdx = BASE_NPC_NAMES.indexOf('Robin');
    const baileyIdx = BASE_NPC_NAMES.indexOf('Bailey');
    const whitneyIdx = BASE_NPC_NAMES.indexOf('Whitney');
    host.V.NPCName[robinIdx].love = 12;
    host.V.NPCName[robinIdx].trauma = 2;
    host.V.NPCName[robinIdx].init = 0;
    host.V.NPCName[baileyIdx].init = 0;
    host.V.NPCName[whitneyIdx].love = 1;
    host.V.NPCName[whitneyIdx].init = 0;

    const { runner } = mountStoryRuntime(host);
    const catalogMap = loadCatalogMap();

    // 1. Bailey's Office multi-step sandbox playthrough + zero leak
    const baileyRecipe = catalogMap.get('dol-0.5.13.8:passage:bailey-s-office');
    const baileyLaunch = runner.launch(baileyRecipe, { mode: 'sandbox' });
    assert.equal(baileyLaunch.ok, true);
    assert.equal(baileyLaunch.mode, 'sandbox');
    host.Engine.play("Bailey's Office Robin");
    host.Engine.play('Orphanage');
    assert.equal(host.V.robinpaid, 1);
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.NPCName[robinIdx].love, 12);
    assert.equal(host.V.NPCName[robinIdx].init, 0);
    assert.equal(host.V.NPCName[baileyIdx].init, 0);
    assert.equal(host.V.robindebt, 0);
    assert.equal(host.V.robindebtevent, 0);
    assert.equal(host.V.robinpaid, 0);
    assert.equal(host.V.money, 123);

    // 2. Robin Pillory debt rescue arc in sandbox + zero leak
    const pilloryRecipe = catalogMap.get('dol-0.5.13.8:passage:robin-pillory-intro');
    const pilloryLaunch = runner.launch(pilloryRecipe, { mode: 'sandbox' });
    assert.equal(pilloryLaunch.ok, true);
    host.Engine.play('Robin Pillory Truth');
    assert.equal(host.V.robinPillory.known, 1);
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.robinmissing, 0);
    assert.equal(host.V.robinPillory, undefined);

    // 3. Robin + Bailey underground escape widget crossover in sandbox
    const escapeRecipe = catalogMap.get('dol-0.5.13.8:crossover:robin-bailey-underground-escape');
    const escapeLaunch = runner.launch(escapeRecipe, { mode: 'sandbox' });
    assert.equal(escapeLaunch.ok, true);
    assert.equal(escapeLaunch.targetPassage, 'Underground Robin Escape Stalk');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.robinromance, 0);
    assert.equal(host.V.undergroundbrothel, undefined);
    assert.equal(host.V.molestationstart, undefined);

    // 4. Robin + Whitney school canteen crossover in sandbox
    const canteenRecipe = catalogMap.get('dol-0.5.13.8:crossover:canteen-robin-whitney');
    const canteenLaunch = runner.launch(canteenRecipe, { mode: 'sandbox' });
    assert.equal(canteenLaunch.ok, true);
    host.Engine.play('Canteen Robin Whitney Fight');
    assert.equal(host.V.NPCName[robinIdx].love > 12, true);
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.NPCName[whitneyIdx].love, 1);
    assert.equal(host.V.NPCName[whitneyIdx].init, 0);

    // 5. Repeatable R1 event supports live launch, whereas R3 denies unconfirmed live launch
    const lemonadeRecipe = catalogMap.get('dol-0.5.13.8:passage:robin-s-lemonade');
    const lemonadeLive = runner.launch(lemonadeRecipe, { mode: 'live' });
    assert.equal(lemonadeLive.ok, true);
    assert.equal(lemonadeLive.mode, 'live');
    assert.equal(host.V.robinromance, 1);

    const blockedLive = runner.launch(baileyRecipe, { mode: 'live', confirmRisk: () => false });
    assert.equal(blockedLive.ok, false);

    // 6. Fail-closed on missing passage
    const brokenRecipe = structuredClone(baileyRecipe);
    brokenRecipe.trigger.passage = 'Nonexistent Robin Passage';
    const brokenInspect = runner.inspect(brokenRecipe, { mode: 'sandbox' });
    assert.equal(brokenInspect.ok, false);

    assert.ok(stepLog.includes("Bailey's Office Robin"));
    assert.ok(stepLog.includes('widget:undergroundEscapeForestRobin'));
    assert.ok(stepLog.includes('Canteen Robin Whitney Fight'));
});

function assertEntriesUpgradedL2(ids) {
    const schema = require('../scripts/CE_StoryRecipeSchema.js');
    const catalogMap = loadCatalogMap();
    for (const id of ids) {
        const entry = catalogMap.get(id);
        assert.ok(entry, `L2 entry missing from catalog: ${id}`);
        assert.equal(entry.playabilityTier, 'L2', `${id} must be L2`);
        const validation = schema.validateRecipe(entry);
        assert.equal(validation.valid, true, `${id} failed Schema v2 validation: ${validation.errors.join('; ')}`);
    }
    return catalogMap;
}

test('Slice 2 (Catalog): Whitney & Kylar arcs and crossovers upgrade cleanly to L2', () => {
    assertEntriesUpgradedL2(WHITNEY_EVENT_IDS);
    assertEntriesUpgradedL2(KYLAR_EVENT_IDS);
});

test('Slice 2 (Runtime & Sandbox): Whitney, Kylar, and Alex/Sydney/River crossovers run multi-step flows and isolate V.NPCName', () => {
    const stepLog = [];
    let allowGateKissPool = true;
    const host = createSugarCubeMockHost({
        passages: [
            'Bedroom',
            'Oxford Street',
            'Barb Street',
            { title: 'School Leave Whitney', text: '<<schoolLeaveWhitneyPool>>' },
            'Whitney Home Knock',
            'Whitney Park',
            'Whitney Gifts',
            'Whitney Abduction',
            'Whitney Maths Exam',
            'Maths Exam',
            'Street Bully Orphanage Wait',
            'Street Bully Orphanage Living',
            'Whitney Dildo Thief',
            'Adult Shop Dildo Thief Chase 1',
            'Street Alex Cafe',
            'Street Alex Cafe Whitney Intro',
            'Street Alex Cafe Whitney Intro Bully',
            'Kylar Intro Intervene',
            'Kylar Courtyard',
            'Kylar Library',
            'Kylar Park',
            'Kylar Arcade',
            'Kylar Basement',
            'Kylar Basement 2',
            'Kylar Abduction Intro',
            'Kylar Halloween',
            'Kylar Halloween Walk',
            'Kylar Halloween Escape',
            { title: 'Kylar Tease', text: '<<kylarTeasePool>>' },
        ],
        widgets: {
            schoolLeaveWhitneyPool() {
                host.Macro.get('cleareventpool').handler.call(this);
                host.Macro.get('addinlineevent').handler.call(this, 'whitney_gate_taunt', 5, 'Taunt');
                if (allowGateKissPool && host.V.whitneyromance === 1) {
                    host.Macro.get('addinlineevent').handler.call(this, 'whitney_gate_kiss', 1, 'Gate kiss');
                }
                host.Macro.get('addinlineevent').handler.call(this, 'whitney_gate_shopping_romance', 1, 'Gate shopping');
                host.Macro.get('runeventpool').handler.call(this);
            },
            whitney_home_events() {
                host.Macro.get('cleareventpool').handler.call(this);
                if (host.V.loft_whitney >= 6) {
                    host.Macro.get('addinlineevent').handler.call(this, 'whitney_flat_search', 1, 'Flat search');
                }
                host.Macro.get('runeventpool').handler.call(this);
            },
            kylarTeasePool() {
                host.Macro.get('cleareventpool').handler.call(this);
                host.Macro.get('addinlineevent').handler.call(this, 'kylarFlirtCheek', 1, 'Flirt cheek');
                host.Macro.get('runeventpool').handler.call(this);
            },
            kylarwatched() {
                host.Macro.get('cleareventpool').handler.call(this);
                host.Macro.get('addinlineevent').handler.call(this, 'kylarWatchStaring', 1, 'Watch staring');
                host.Macro.get('runeventpool').handler.call(this);
            },
        },
        onPlay(title, currentHost) {
            const v = currentHost.V;
            if (title === 'Whitney Home Knock') {
                assert.equal(currentHost.Time.weekDay, 7);
                assert.equal(currentHost.Time.hour >= 10 && currentHost.Time.hour <= 17, true);
                assert.equal(v.whitney_home_stage, 1);
                assert.equal(currentHost.C.npc.Whitney.state, 'active');
                stepLog.push('Whitney Home Knock');
            } else if (title === 'Whitney Maths Exam') {
                assert.equal(v.physiqueSuccess, 1);
                assert.equal(currentHost.C.npc.River.init, 1);
                v.whitneymaths = 'sent';
                v.exam_chance += 5;
                stepLog.push('Whitney Maths Exam');
            } else if (title === 'Maths Exam') {
                assert.equal(v.whitneymaths, 'sent');
                stepLog.push('Maths Exam');
            } else if (title === 'Whitney Dildo Thief') {
                assert.equal(currentHost.C.npc.Whitney.init, 1);
                assert.equal(currentHost.C.npc.Sydney.init, 1);
                assert.equal(v.adultshopstate, 'sydney');
                stepLog.push('Whitney Dildo Thief');
            } else if (title === 'Adult Shop Dildo Thief Chase 1') {
                currentHost.C.npc.Whitney.rage += 5;
                stepLog.push('Adult Shop Dildo Thief Chase 1');
            } else if (title === 'Street Alex Cafe') {
                assert.equal(currentHost.C.npc.Alex.init, 1);
                assert.equal(currentHost.C.npc.Whitney.init, 1);
                assert.equal(v.farm_stage, 7);
                stepLog.push('Street Alex Cafe');
            } else if (title === 'Street Alex Cafe Whitney Intro Bully') {
                currentHost.C.npc.Alex.dom += 1;
                currentHost.C.npc.Whitney.dom += 1;
                stepLog.push('Street Alex Cafe Whitney Intro Bully');
            } else if (title === 'Kylar Library') {
                assert.equal(v.schoolstate, 'lunch');
                assert.equal(v.kylar_state, 'active');
                assert.equal(v.kylar_camera, 0);
                assert.ok(currentHost.C.npc.Kylar.love >= 60);
                stepLog.push('Kylar Library');
            } else if (title === 'Kylar Basement') {
                v.leftarm = 'bound';
                v.rightarm = 'bound';
                stepLog.push('Kylar Basement');
            } else if (title === 'Kylar Halloween') {
                assert.equal(currentHost.Time.month, 10);
                assert.equal(currentHost.Time.monthDay, 31);
                assert.equal(currentHost.C.npc.Kylar.init, 1);
                assert.equal(currentHost.C.npc.Whitney.init, 1);
                stepLog.push('Kylar Halloween');
            } else if (title === 'Kylar Halloween Escape') {
                v.whitneySeen.push('halloweenKylarWon');
                stepLog.push('Kylar Halloween Escape');
            }
        },
    });

    const whitneyIdx = BASE_NPC_NAMES.indexOf('Whitney');
    const kylarIdx = BASE_NPC_NAMES.indexOf('Kylar');
    const alexIdx = BASE_NPC_NAMES.indexOf('Alex');
    const sydneyIdx = BASE_NPC_NAMES.indexOf('Sydney');
    host.V.NPCName[whitneyIdx].love = 3;
    host.V.NPCName[kylarIdx].love = 4;
    host.V.NPCName[kylarIdx].rage = 0;

    const { runner } = mountStoryRuntime(host);
    const catalogMap = loadCatalogMap();

    // Whitney + River maths exam crossover + sandbox isolation
    const mathsLaunch = runner.launch(catalogMap.get('dol-0.5.13.8:passage:whitney-maths-exam'), { mode: 'sandbox' });
    assert.equal(mathsLaunch.ok, true);
    host.Engine.play('Maths Exam');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.whitneymaths, undefined);
    assert.equal(host.V.NPCName[whitneyIdx].love, 3);
    assert.equal(host.V.NPCName[whitneyIdx].init, 0);

    // Whitney + Sydney Dildo Thief crossover
    const dildoLaunch = runner.launch(catalogMap.get('dol-0.5.13.8:crossover:whitney-sydney-dildo-thief'), { mode: 'sandbox' });
    assert.equal(dildoLaunch.ok, true);
    host.Engine.play('Adult Shop Dildo Thief Chase 1');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.NPCName[sydneyIdx].init, 0);
    assert.equal(host.V.adultshopstate, undefined);

    // Alex + Whitney Cafe crossover
    const alexLaunch = runner.launch(catalogMap.get('dol-0.5.13.8:crossover:alex-whitney-cafe'), { mode: 'sandbox' });
    assert.equal(alexLaunch.ok, true);
    host.Engine.play('Street Alex Cafe Whitney Intro');
    host.Engine.play('Street Alex Cafe Whitney Intro Bully');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.NPCName[alexIdx].init, 0);
    assert.equal(host.V.farm_stage, undefined);

    // Whitney Pool-Pin deterministic hit + fail-closed when candidate unavailable
    const gateKissRecipe = catalogMap.get('dol-0.5.13.8:pool:school-leave-whitney:whitney-gate-kiss');
    const kissLaunch = runner.launch(gateKissRecipe, { mode: 'sandbox' });
    assert.equal(kissLaunch.ok, true);
    assert.equal(host.executedEvents.at(-1), 'whitney_gate_kiss');
    runner.getSandbox().exit({ navigate: false });

    allowGateKissPool = false;
    const missLaunch = runner.launch(gateKissRecipe, { mode: 'sandbox' });
    assert.equal(missLaunch.ok, false);
    assert.equal(missLaunch.reason, 'launch-failed');
    assert.equal(missLaunch.detailReason, 'pool-pin-target-absent');
    assert.equal(missLaunch.rolledBack, true);
    allowGateKissPool = true;

    // Kylar School Library, Basement, and Halloween (Kylar + Whitney) crossovers
    const libLaunch = runner.launch(catalogMap.get('dol-0.5.13.8:passage:kylar-library'), { mode: 'sandbox' });
    assert.equal(libLaunch.ok, true);
    runner.getSandbox().exit({ navigate: false });

    const baseLaunch = runner.launch(catalogMap.get('dol-0.5.13.8:passage:kylar-basement'), { mode: 'sandbox' });
    assert.equal(baseLaunch.ok, true);
    assert.equal(host.V.leftarm, 'bound');
    host.Engine.play('Kylar Basement 2');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.leftarm, undefined);
    assert.equal(host.V.NPCName[kylarIdx].rage, 0);
    assert.equal(host.V.NPCName[kylarIdx].init, 0);

    const hwLaunch = runner.launch(catalogMap.get('dol-0.5.13.8:passage:kylar-halloween'), { mode: 'sandbox' });
    assert.equal(hwLaunch.ok, true);
    host.Engine.play('Kylar Halloween Walk');
    host.Engine.play('Kylar Halloween Escape');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.NPCName[kylarIdx].love, 4);
    assert.equal(host.V.whitneySeen, undefined);

    // Kylar Park & Whitney Home Knock smoke checks
    const knockLaunch = runner.launch(catalogMap.get('dol-0.5.13.8:passage:whitney-home-knock'), { mode: 'sandbox' });
    assert.equal(knockLaunch.ok, true);
    runner.getSandbox().exit({ navigate: false });

    assert.ok(stepLog.includes('Maths Exam'));
    assert.ok(stepLog.includes('Adult Shop Dildo Thief Chase 1'));
    assert.ok(stepLog.includes('Street Alex Cafe Whitney Intro Bully'));
    assert.ok(stepLog.includes('Kylar Halloween Escape'));
});

test('Slice 3 (Catalog & UI Facade): Sydney, Avery, and Gwylan arcs upgrade to L2 and launch via CEStoryEventsTab facade', () => {
    assertEntriesUpgradedL2(SYDNEY_EVENT_IDS);
    assertEntriesUpgradedL2(AVERY_EVENT_IDS);
    assertEntriesUpgradedL2(GWYLAN_EVENT_IDS);

    const eventsTab = require('../scripts/CE_StoryEventsTab.js');
    const host = createSugarCubeMockHost({
        passages: [
            'Bedroom',
            'Sydney Temple Pure',
            'Sydney Temple Pure 2',
            'Sydney Temple Pure Pass',
            'Sydney Temple Pure Ritual 2',
        ],
    });
    const sydneyIdx = BASE_NPC_NAMES.indexOf('Sydney');
    host.V.NPCName[sydneyIdx].purity = 5;
    host.V.NPCName[sydneyIdx].love = 1;

    mountStoryRuntime(host);
    const facade = eventsTab.createBrowserFacade(host);
    const listed = facade.list();
    const byId = new Map(listed.map(item => [item.definition.eventId, item]));

    const allTownIds = [
        ...ROBIN_EVENT_IDS,
        ...WHITNEY_EVENT_IDS,
        ...KYLAR_EVENT_IDS,
        ...SYDNEY_EVENT_IDS,
        ...AVERY_EVENT_IDS,
        ...GWYLAN_EVENT_IDS,
    ];
    for (const id of allTownIds) {
        const item = byId.get(id);
        assert.ok(item, `UI facade missing event: ${id}`);
        assert.equal(item.definition.playabilityTier, 'L2', `UI facade playabilityTier mismatch for ${id}`);
        assert.equal(item.definition.interactionForm, 'named-npc', `interactionForm mismatch for ${id}`);
    }

    const pureLaunch = facade.launch('dol-0.5.13.8:passage:sydney-temple-pure', { mode: 'sandbox' });
    assert.equal(pureLaunch.ok, true);
    assert.equal(pureLaunch.mode, 'sandbox');
    assert.equal(host.V.templePromised, undefined);
    host.Engine.play('Sydney Temple Pure 2');
    host.V.templePromised = 'Sydney';
    host.setup.CEStorySandbox.exit({ navigate: false });
    assert.equal(host.V.templePromised, undefined);
    assert.equal(host.V.NPCName[sydneyIdx].purity, 5);
    assert.equal(host.V.NPCName[sydneyIdx].love, 1);
    assert.equal(host.V.NPCName[sydneyIdx].init, 0);
});

test('Slice 3 (Runtime & Sandbox): Sydney Pure/Corrupt Temple, Avery Mansion/Office/Pub, and Gwylan Ritual/Wraith isolate V.NPCName', () => {
    const stepLog = [];
    const host = createSugarCubeMockHost({
        passages: [
            'Bedroom',
            'Forest',
            'Adult Shop',
            'Sydney Library Intro',
            'Sydney Romance',
            'Sydney Temple Pure',
            'Sydney Temple Pure 2',
            'Sydney Temple Pure Pass',
            'Sydney Temple Pure Ritual 2',
            'Sydney Temple Corrupt',
            'Sydney Temple Corrupt 2',
            'Sydney Temple Corrupt Lock',
            'Sydney Leighton Intervene',
            'Sydney Backroom Invitation Enter',
            'Sydney Backroom Intro',
            'Sydney Backroom Lifting',
            'Avery Date',
            'Avery Office Assistant',
            'Avery Office Meeting',
            'Mansion Intro Orphanage Avery',
            'Mansion Intro',
            'Mansion Return Bed Work',
            'Avery Dismissal Bar',
            'Avery Card',
            'Gwylan Ritual Select',
            'Gwylan Ritual Start',
            'Gwylan Ocean Breeze',
            'Forest Wraith Gwylan',
            'Forest Wraith Gwylan 2',
        ],
        onPlay(title, currentHost) {
            const v = currentHost.V;
            if (title === 'Sydney Temple Pure') {
                assert.equal(currentHost.C.npc.Sydney.purity, 100);
                assert.equal(v.temple_rank, 'initiate');
                assert.ok(currentHost.Time.dayState !== 'night' && currentHost.Time.dayState !== 'dusk');
                stepLog.push('Sydney Temple Pure');
            } else if (title === 'Sydney Temple Pure 2') {
                assert.ok(v.grace >= 90);
                assert.equal(v.sydneyFirstSeen, 'mass');
                v.jordanScore = 30;
                stepLog.push('Sydney Temple Pure 2');
            } else if (title === 'Sydney Temple Pure Ritual 2') {
                v.templePromised = 'Sydney';
                stepLog.push('Sydney Temple Pure Ritual 2');
            } else if (title === 'Sydney Temple Corrupt') {
                assert.ok(currentHost.C.npc.Sydney.corruption >= 80);
                assert.ok(currentHost.Time.hour >= 21);
                assert.equal(v.temple_rank, 'initiate');
                stepLog.push('Sydney Temple Corrupt');
            } else if (title === 'Sydney Temple Corrupt Lock') {
                currentHost.C.npc.Sydney.lust += 10;
                stepLog.push('Sydney Temple Corrupt Lock');
            } else if (title === 'Sydney Backroom Invitation Enter') {
                assert.equal(currentHost.C.npc.Sydney.init, 1);
                assert.equal(currentHost.C.npc.Sirris.init, 1);
                assert.equal(v.adultshopunlocked, 1);
                v.adultshopintro = 1;
                stepLog.push('Sydney Backroom Invitation Enter');
            } else if (title === 'Sydney Backroom Intro') {
                assert.equal(v.adultshopintro, 1);
                stepLog.push('Sydney Backroom Intro');
            } else if (title === 'Avery Date') {
                assert.equal(v.worn.upper.exposed, 0);
                assert.equal(v.worn.lower.exposed, 0);
                assert.equal(v.averydate, 1);
                assert.ok(v.dateCount?.Avery >= 1);
                stepLog.push('Avery Date');
            } else if (title === 'Avery Office Assistant') {
                assert.ok(currentHost.Time.hour >= 8 && currentHost.Time.hour < 15);
                assert.ok(currentHost.Time.weekDay >= 2 && currentHost.Time.weekDay <= 6);
                stepLog.push('Avery Office Assistant');
            } else if (title === 'Avery Office Meeting') {
                assert.equal(v.auriga_artefact, 'Avery');
                stepLog.push('Avery Office Meeting');
            } else if (title === 'Mansion Intro Orphanage Avery') {
                assert.equal(currentHost.C.npc.Avery.init, 1);
                assert.equal(currentHost.C.npc.Bailey.init, 1);
                assert.ok(v.rentmoney >= 5000);
                stepLog.push('Mansion Intro Orphanage Avery');
            } else if (title === 'Mansion Intro') {
                v.avery_mansion = { schedule: 'work', guest: 1 };
                stepLog.push('Mansion Intro');
            } else if (title === 'Avery Card') {
                assert.equal(currentHost.C.npc.Avery.init, 1);
                assert.equal(currentHost.C.npc.Landry.init, 1);
                stepLog.push('Avery Card');
            } else if (title === 'Gwylan Ritual Start') {
                assert.equal(v.settings?.tentaclesEnabled, true);
                assert.equal(v.settings?.hypnosisEnabled, true);
                assert.equal(v.worn.genitals.name, 'naked');
                assert.ok(currentHost.Time.hour > 8);
                assert.ok(currentHost.C.npc.Gwylan.love >= 70);
                assert.ok(v.dateCount?.GwylanBeast >= 2);
                stepLog.push('Gwylan Ritual Start');
            } else if (title === 'Gwylan Ocean Breeze') {
                assert.equal(currentHost.C.npc.Gwylan.init, 1);
                assert.equal(currentHost.C.npc.Robin.init, 1);
                assert.equal(v.phase, 2);
                stepLog.push('Gwylan Ocean Breeze');
            } else if (title === 'Forest Wraith Gwylan') {
                assert.equal(currentHost.C.npc.Gwylan.init, 1);
                assert.equal(currentHost.C.npc['Ivory Wraith'].init, 1);
                assert.ok(v.gwylanSeen?.includes('romance'));
                stepLog.push('Forest Wraith Gwylan');
            } else if (title === 'Forest Wraith Gwylan 2') {
                currentHost.C.npc.Gwylan.love += 5;
                stepLog.push('Forest Wraith Gwylan 2');
            }
        },
    });

    const sydneyIdx = BASE_NPC_NAMES.indexOf('Sydney');
    const averyIdx = BASE_NPC_NAMES.indexOf('Avery');
    const gwylanIdx = BASE_NPC_NAMES.indexOf('Gwylan');
    const wraithIdx = BASE_NPC_NAMES.indexOf('Ivory Wraith');
    host.V.NPCName[sydneyIdx].love = 2;
    host.V.NPCName[averyIdx].love = 3;
    host.V.NPCName[gwylanIdx].love = 4;

    const { runner } = mountStoryRuntime(host);
    const catalogMap = loadCatalogMap();

    // Sydney Pure & Corrupt Temple + AdultShop Backroom crossover
    assert.equal(runner.launch(catalogMap.get('dol-0.5.13.8:passage:sydney-temple-pure'), { mode: 'sandbox' }).ok, true);
    host.Engine.play('Sydney Temple Pure 2');
    host.Engine.play('Sydney Temple Pure Pass');
    host.Engine.play('Sydney Temple Pure Ritual 2');
    assert.equal(host.V.templePromised, 'Sydney');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.templePromised, undefined);
    assert.equal(host.V.NPCName[sydneyIdx].purity, 0);

    assert.equal(runner.launch(catalogMap.get('dol-0.5.13.8:passage:sydney-temple-corrupt'), { mode: 'sandbox' }).ok, true);
    host.Engine.play('Sydney Temple Corrupt 2');
    host.Engine.play('Sydney Temple Corrupt Lock');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.NPCName[sydneyIdx].corruption, 0);

    assert.equal(runner.launch(catalogMap.get('dol-0.5.13.8:crossover:sydney-adultshop-backroom'), { mode: 'sandbox' }).ok, true);
    host.Engine.play('Sydney Backroom Intro');
    host.Engine.play('Sydney Backroom Lifting');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.adultshopintro, undefined);
    assert.equal(host.V.NPCName[sydneyIdx].love, 2);

    // Avery Date, Office Meeting/Assistant, Mansion + Bailey payment, Landry Card
    for (const eid of [
        'dol-0.5.13.8:passage:avery-date',
        'dol-0.5.13.8:passage:avery-office-assistant',
        'dol-0.5.13.8:passage:avery-office-meeting',
        'dol-0.5.13.8:passage:avery-card',
    ]) {
        assert.equal(runner.launch(catalogMap.get(eid), { mode: 'sandbox' }).ok, true);
        runner.getSandbox().exit({ navigate: false });
    }
    assert.equal(runner.launch(catalogMap.get('dol-0.5.13.8:passage:mansion-intro-orphanage-avery'), { mode: 'sandbox' }).ok, true);
    host.Engine.play('Mansion Intro');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.avery_mansion, undefined);
    assert.equal(host.V.NPCName[averyIdx].love, 3);
    assert.equal(host.V.NPCName[averyIdx].init, 0);

    // Gwylan Ritual, Ocean Breeze (Gwylan + Robin), Forest Wraith Rescue (Gwylan + Ivory Wraith)
    assert.equal(runner.launch(catalogMap.get('dol-0.5.13.8:passage:gwylan-ritual-start'), { mode: 'sandbox' }).ok, true);
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.settings.tentaclesEnabled, false);
    assert.equal(host.V.settings.hypnosisEnabled, false);

    assert.equal(runner.launch(catalogMap.get('dol-0.5.13.8:passage:gwylan-ocean-breeze'), { mode: 'sandbox' }).ok, true);
    runner.getSandbox().exit({ navigate: false });

    assert.equal(runner.launch(catalogMap.get('dol-0.5.13.8:crossover:gwylan-forest-wraith-rescue'), { mode: 'sandbox' }).ok, true);
    host.Engine.play('Forest Wraith Gwylan 2');
    host.Engine.play('Forest');
    runner.getSandbox().exit({ navigate: false });
    assert.equal(host.V.NPCName[gwylanIdx].love, 4);
    assert.equal(host.V.NPCName[gwylanIdx].init, 0);
    assert.equal(host.V.NPCName[wraithIdx].init, 0);
    assert.equal(host.V.gwylanSeen, undefined);

    assert.ok(stepLog.includes('Sydney Temple Pure Ritual 2'));
    assert.ok(stepLog.includes('Sydney Temple Corrupt Lock'));
    assert.ok(stepLog.includes('Sydney Backroom Intro'));
    assert.ok(stepLog.includes('Mansion Intro'));
    assert.ok(stepLog.includes('Gwylan Ritual Start'));
    assert.ok(stepLog.includes('Forest Wraith Gwylan 2'));
});


