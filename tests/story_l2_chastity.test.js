'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CHASTITY_OVERRIDE_PATH = path.join(ROOT, 'data/story/0.5.13.8/recipes/chastity-override.json');
const L2_CHASTITY_PATH = path.join(ROOT, 'data/story/0.5.13.8/recipes/l2-chastity.json');

const Catalog = require('../scripts/CE_StoryCatalog.js');
const Schema = require('../scripts/CE_StoryRecipeSchema.js');
const VersionPolicy = require('../scripts/CE_StoryVersionPolicy.js');
const ChastityOverride = require('../scripts/CE_StoryChastityOverride.js');
const WidgetTrigger = require('../scripts/CE_StoryWidgetTrigger.js');
const PoolPin = require('../scripts/CE_StoryPoolPin.js');
const Sandbox = require('../scripts/CE_StorySandbox.js');
const RecipeRunner = require('../scripts/CE_StoryRecipeRunner.js');
const EventsTab = require('../scripts/CE_StoryEventsTab.js');

const CHASTITY_CLOTHES = Object.freeze(
  ChastityOverride.GENITAL_CHASTITY_ITEMS.map(item => ({
    index: item.index,
    name: item.name,
    variable: item.variable,
    slot: 'genitals',
    type: [...item.type],
    integrity: item.integrity,
    integrity_max: item.integrity,
    cursed: item.cursed,
    anal_shield: item.anal_shield,
    anus_exposed: item.anus_exposed,
    vagina_exposed: item.vagina_exposed,
    penis_exposed: item.penis_exposed,
    origin: item.origin,
    sourceTag: 'host-clothes',
  }))
);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createHostClothingCatalog() {
  const naked = name => ({
    index: 0,
    name: name || 'naked',
    variable: 'naked',
    type: ['naked'],
    integrity: 0,
    integrity_max: 0,
    exposed: 1,
    colour: '',
    accessory_colour: '',
  });
  return {
    over_upper: [naked()],
    over_lower: [naked()],
    upper: [naked(), { index: 1, name: 't-shirt', variable: 'tshirt', type: ['normal'], integrity: 200, integrity_max: 200, exposed: 0, colour: 'white', accessory_colour: '' }, { index: 2, name: 'school shirt', variable: 'schoolshirt', type: ['school', 'normal'], integrity: 200, integrity_max: 200, exposed: 0, colour: 'white', accessory_colour: '' }, { index: 3, name: 'patient gown', variable: 'patientgown', type: ['normal'], integrity: 200, integrity_max: 200, exposed: 0, colour: 'white', accessory_colour: '' }],
    lower: [naked(), { index: 1, name: 'shorts', variable: 'shorts', type: ['normal'], integrity: 200, integrity_max: 200, exposed: 0, colour: 'blue', accessory_colour: '' }, { index: 2, name: 'school shorts', variable: 'schoolshorts', type: ['school', 'normal'], integrity: 200, integrity_max: 200, exposed: 0, colour: 'black', accessory_colour: '' }],
    under_upper: [naked(), { index: 1, name: 'swimsuit top', variable: 'swimsuittop', type: ['swim'], integrity: 200, integrity_max: 200, exposed: 0, colour: 'blue', accessory_colour: '' }],
    under_lower: [naked(), { index: 1, name: 'plain briefs', variable: 'plainbriefs', type: ['normal'], integrity: 100, integrity_max: 100, exposed: 0, colour: 'white', accessory_colour: '' }],
    over_head: [naked()],
    head: [naked()],
    face: [naked(), { index: 1, name: 'surgical mask', variable: 'surgicalmask', type: ['mask'], integrity: 200, integrity_max: 200, exposed: 0, colour: 'blue', accessory_colour: '' }],
    neck: [naked()],
    hands: [naked()],
    handheld: [naked(), { index: 1, name: 'umbrella', variable: 'umbrella', type: ['rainproof'], integrity: 200, integrity_max: 200, exposed: 0, colour: 'black', accessory_colour: '' }],
    legs: [naked()],
    feet: [naked(), { index: 1, name: 'work boots', variable: 'workboots', type: ['normal', 'rugged'], integrity: 200, integrity_max: 200, exposed: 0, colour: 'black', accessory_colour: '' }],
    genitals: CHASTITY_CLOTHES.map(item => clone(item)),
  };
}

function createMockDoLHost(options = {}) {
  const clothes = createHostClothingCatalog();
  const baseWorn = {};
  const baseStore = {};
  const baseWardrobe = {};
  for (const slot of Object.keys(clothes)) {
    baseWorn[slot] = clone(clothes[slot][0]);
    baseStore[slot] = [];
    baseWardrobe[slot] = [];
  }

  const initialNpcs = {
    Gwylan: { init: 0, love: 0, dom: 0, lust: 0 },
    Mason: { init: 0, chastityKeyCarried: 0, chastityRemoved: 0, chastityRemovalDeclined: 0, love: 0, lust: 0 },
    Winter: { init: 0 },
    Jordan: { init: 0, love: 0 },
    Avery: { init: 0, rage: 0, love: 0 },
    Sydney: { init: 0, purity: 100, corruption: 0, love: 0, lust: 0, chastity: { penis: 'chastity belt', vagina: 'chastity belt', anus: 'anal shield' } },
    Whitney: { init: 0, love: 0, dom: 10, lust: 0 },
    Briar: { init: 0 },
    Harper: { init: 0 },
    Leighton: { init: 0, love: 0, dom: 20 },
    Doren: { init: 0 },
    Kylar: { init: 0 },
    ...(options.npcs || {}),
  };

  const V = {
    passage: 'Domus Street',
    location: 'town',
    bus: 'domus',
    outside: 1,
    inwater: 0,
    weather: 'clear',
    weatherObj: { snow: 0 },
    timeStamp: 86400 + (5 * 3600), // Monday Sept 5 2022 12:00 UTC (weekDay=2, month=9, hour=12)
    money: 500,
    exhibitionism: 0,
    promiscuity: 0,
    arousal: 0,
    arousalmax: 10000,
    stress: 0,
    stressmax: 10000,
    trauma: 0,
    traumamax: 5000,
    pain: 0,
    exposed: 0,
    detention: 0,
    delinquency: 0,
    daily: { sentinelDailyFlag: 'preserve-me', school: {}, whitney: {}, gwylan: {}, sydney: {} },
    weekly: { sentinelWeeklyFlag: 'preserve-me' },
    earSlime: { growth: 5, defyCooldown: 0 },
    fame: { sex: 10, pregnancy: 0 },
    schoolrep: { crossdress: 0, herm: 0, hypnosis: 0 },
    loveInterest: { primary: 'Robin', secondary: 'None' },
    parasite: { penis: { name: 0 }, clit: { name: 0 }, anus: { name: 0 } },
    penilechastity: 0,
    vaginalchastity: 0,
    analchastity: 0,
    penilechastityparasite: 0,
    vaginalchastityparasite: 0,
    analchastityparasite: 0,
    player: {
      sex: 'f',
      gender: 'f',
      gender_appearance: 'f',
      penisExist: false,
      vaginaExist: true,
      penissize: 0,
      virginity: { penile: true, vaginal: true },
    },
    worn: baseWorn,
    store: baseStore,
    wardrobe: baseWardrobe,
    C: { npc: clone(initialNpcs) },
    NPCList: [{}, {}, {}, {}],
    specialClothes: [{ name: 'jasper pendant', unlocked: 0 }],
    museumAntiques: { antiques: { antiquegoldchastitybelt: 'notFound' } },
    museumAntiqueJournalHints: [],
    feats: { allSaves: {} },
    frozenValues: {},
    ...clone(options.variables || {}),
  };

  if (options.initialChastityIndex != null) {
    V.worn.genitals = clone(clothes.genitals[options.initialChastityIndex]);
  }

  const T = {};
  const passages = new Map();
  const widgets = new Map();
  const listeners = new Map();
  const playedPassages = [];
  const executedEvents = [];
  const confirms = [];
  const BASE_START_SEC = Math.floor(Date.UTC(2022, 8, 4, 7, 0, 0) / 1000);

  function deriveCurrentDate() {
    return new Date((BASE_START_SEC + (Number(V.timeStamp) || 0)) * 1000);
  }

  function deriveDayState(hour) {
    if (hour >= 21 || hour < 6) return 'night';
    if (hour >= 18) return 'dusk';
    if (hour >= 6 && hour < 9) return 'dawn';
    return 'day';
  }

  const defaultPassages = [
    ...Catalog.EVENTS
      .filter(e => e.eventId.startsWith('dol-0.5.13.8:chastity:') && e.trigger?.kind === 'passage')
      .map(e => e.trigger.target || e.trigger.passage),
    'School Boy Changing Room',
    'School Girl Changing Room',
    'School Detention',
    'Domus Street',
    'Sextoys Inventory',
    'Adult Shop',
    'Museum',
  ];
  for (const name of defaultPassages) {
    passages.set(name, { title: name, content: `<<passage:${name}>>` });
  }

  function invokeRuneventpool() {
    const runMacro = host.Macro.get('runeventpool');
    return runMacro.handler();
  }

  // Default pool behaviors matching real DoL 0.5.13.8 conditions
  const defaultPools = {
    eventAmbient(h) {
      h.T.eventpool = [];
      const hasUpperChastity = Array.isArray(h.V.worn?.under_upper?.type) && h.V.worn.under_upper.type.includes('chastity');
      const m = h.Time.month;
      const w = h.V.weather;
      const loc = h.V.location;
      const outside = h.V.outside === 1;
      const hasChastity = h.playerChastity();
      if ([1, 2, 12].includes(m) && outside && hasChastity) {
        h.T.eventpool.push({ name: 'winter_anywhere_2', content: 'winter-chastity-protected' });
      }
      if ([1, 2, 12].includes(m) && w === 'lightPrecipitation' && loc === 'town' && outside && hasChastity && hasUpperChastity) {
        h.T.eventpool.push({ name: 'winter_anystreet_1', content: 'winter-street-chastity-protected' });
      }
      if ([1, 2, 12].includes(m) && (h.V.weatherObj?.snow || 0) > 0 && w === 'lightPrecipitation' && outside && hasChastity) {
        if (loc === 'alley' && hasUpperChastity) h.T.eventpool.push({ name: 'snow_anyalley_3', content: 'snow-alley-chastity-protected' });
        if (loc === 'park') h.T.eventpool.push({ name: 'snow_park_1', content: 'snow-park-chastity-protected' });
        if (loc === 'bog' && h.V.bogwater === 0) h.T.eventpool.push({ name: 'snow_bog_3', content: 'snow-bog-chastity-protected' });
      }
      if ([3, 4, 5, 6, 7, 8, 9, 10, 11].includes(m) && w === 'lightPrecipitation' && outside && hasChastity) {
        if (loc === 'town' && hasUpperChastity) h.T.eventpool.push({ name: 'rain_anystreet_1', content: 'rain-street-1-chastity-protected' });
        if (loc === 'town') h.T.eventpool.push({ name: 'rain_anystreet_2', content: 'rain-street-2-chastity-protected' });
        if (loc === 'alley' && hasUpperChastity && h.V.worn?.handheld?.name === 'naked') {
          h.T.eventpool.push({ name: 'rain_anyalley_2', content: 'rain-alley-2-chastity-protected' });
        }
        if (loc === 'park') h.T.eventpool.push({ name: 'rain_park_3', content: 'rain-park-3-chastity-protected' });
        if (loc === 'bog' && h.V.bogwater === 0) h.T.eventpool.push({ name: 'rain_bog_4', content: 'rain-bog-4-chastity-protected' });
      }
      if ([9, 10, 11].includes(m) && w === 'clear' && outside && hasChastity) {
        h.T.eventpool.push({ name: 'autumn_anywhere_3', content: 'autumn-3-chastity-protected' });
      }
      if ([6, 7, 8].includes(m) && loc === 'town' && h.V.bus === 'domus' && outside && hasChastity && hasUpperChastity) {
        h.T.eventpool.push({ name: 'summer_residentialstreet_1', content: 'summer-1-chastity-protected' });
      }
      invokeRuneventpool();
    },
    'Lake Ruin Box'(h) {
      h.T.eventpool = [];
      if (h.V.worn?.genitals?.name === 'naked' && h.V.skulduggery >= 500) {
        h.T.eventpool.push(
          { name: 'silver ring', content: 'silver ring' },
          { name: 'gold necklace', content: 'gold necklace' },
          { name: 'gold chastity belt', content: 'gold chastity belt' }
        );
      }
      invokeRuneventpool();
    },
    'Domus House Nude'(h) {
      h.T.eventpool = [];
      if (h.playerChastity() && h.V.exhibitionism >= 75 && h.V.player?.penisExist && h.V.player?.vaginaExist) {
        h.T.eventpool.push({ name: 'nude_school', content: 'nude-school' });
      }
      invokeRuneventpool();
    },
    eventsSchoolChangingRoomsBoys(h) {
      h.T.eventpool = [];
      if (h.V.poolroomstate && h.playerChastity('cage') && h.T.genderChance > 0) {
        h.T.eventpool.push({ name: 'schoolChangingRoomBoysEvent', content: 'boys-changing-chastity' });
      }
      invokeRuneventpool();
    },
    eventsSchoolChangingRoomsGirls(h) {
      h.T.eventpool = [];
      if (h.playerChastity('belt') && h.V.settings?.maleVictimChance < 100) {
        h.T.eventpool.push({ name: 'schoolChangingRoomGirlsEvent', content: 'girls-changing-bump' });
      }
      invokeRuneventpool();
    },
    'School Girl Changing Room'(h) {
      // Simulate DoL changingRoomSetup comparing all 15 $worn slots vs $previousClothes!
      let justChanged = false;
      for (const [slot, item] of Object.entries(h.V.worn)) {
        const prev = h.V.previousClothes?.[slot];
        if (!prev) throw new TypeError(`Cannot read properties of undefined (reading 'name') for slot ${slot}`);
        if (item.name !== prev.name) justChanged = true;
      }
      h.T.eventpool = [];
      if (justChanged && h.V.whitneyCrossdressSwimwear === 1 && h.V.worn?.genitals?.origin === 'Whitney') {
        h.T.eventpool.push({ name: 'schoolChangingRoomGirlsComment', content: 'girls-whitney-comment' });
      }
      // Note: schoolPoolEntranceWhitney is commented out in vanilla DoL 0.5.13.8 changing-rooms.twee!
      invokeRuneventpool();
    },
    'School Detention'(h) {
      h.T.eventpool = [];
      if (h.playerChastity('belt')) {
        h.T.eventpool.push(
          { name: 'paddle receive', content: 'paddle-receive' },
          { name: 'paddle audience', content: 'paddle-audience' },
          { name: 'spank naked', content: 'spank-naked' },
          { name: 'paddle large audience', content: 'paddle-large-audience' }
        );
      }
      invokeRuneventpool();
    },
    eventsenglish(h) {
      h.T.eventpool = [];
      if (h.V.worn?.lower && (h.V.worn.lower.integrity - 30) <= 0 && h.V.worn?.under_lower?.name === 'naked' && h.playerChastity('belt')) {
        h.T.eventpool.push({ name: 'englishGlue', content: 'english-glue-chastity' });
      }
      invokeRuneventpool();
    },
    'Temple Confess'(h) {
      h.T.eventpool = [];
      if (h.Time.weekDay === 1 && h.Time.hour === 13 && h.V.daily?.massAttended === 1 && h.C.npc.Sydney?.chastity?.penis) {
        h.T.eventpool.push({ name: 'confession_sydney_romance', content: 'sydney-confession-chastity' });
      }
      invokeRuneventpool();
    },
    ...(options.poolHandlers || {}),
  };

  for (const [poolName, handler] of Object.entries(defaultPools)) {
    if (['eventAmbient', 'eventsenglish', 'eventsSchoolChangingRoomsBoys', 'eventsSchoolChangingRoomsGirls'].includes(poolName)) {
      widgets.set(poolName, handler);
    } else {
      passages.set(poolName, { title: poolName, render: handler });
    }
  }

  const runeventpoolMacro = {
    handler() {
      const pool = Array.isArray(T.eventpool) ? T.eventpool : [];
      const override = V.eventPoolOverride;
      const chosen = override ? pool.find(item => item && item.name === override) : pool[0];
      if (chosen) {
        executedEvents.push({ name: chosen.name, content: chosen.content, passage: V.passage });
      }
      return chosen || null;
    },
  };

  const host = {
    V,
    T,
    get C() {
      return V.C;
    },
    Macro: {
      has(name) {
        return name === 'runeventpool' || widgets.has(name);
      },
      get(name) {
        if (name === 'runeventpool') return runeventpoolMacro;
        if (widgets.has(name)) return { handler() { return widgets.get(name)(host); } };
        return null;
      },
    },
    Wikifier: function MockWikifier(_el, text) {
      const m = String(text || '').match(/^<<([A-Za-z0-9_]+)/);
      if (m && widgets.has(m[1])) {
        widgets.get(m[1])(host);
      }
    },
    Time: {
      get date() {
        const d = deriveCurrentDate();
        return {
          timeStamp: Number(V.timeStamp) || 0,
          year: d.getUTCFullYear(),
          month: d.getUTCMonth() + 1,
          day: d.getUTCDate(),
          weekDay: d.getUTCDay() + 1,
          hour: d.getUTCHours(),
          minute: d.getUTCMinutes(),
        };
      },
      get month() { return deriveCurrentDate().getUTCMonth() + 1; },
      get weekDay() { return deriveCurrentDate().getUTCDay() + 1; },
      get hour() { return deriveCurrentDate().getUTCHours(); },
      get minute() { return deriveCurrentDate().getUTCMinutes(); },
      get dayState() { return deriveDayState(deriveCurrentDate().getUTCHours()); },
      set(val) {
        if (typeof val === 'number' && Number.isFinite(val)) {
          V.timeStamp = val;
        }
      },
      setTime(h, m = 0) {
        const d = deriveCurrentDate();
        const target = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m, 0) / 1000);
        V.timeStamp = target - BASE_START_SEC;
      },
    },
    setup: {
      clothes,
      CEStoryCatalog: Catalog,
      ...(options.setupOverrides || {}),
    },
    State: {
      variables: V,
      temporary: T,
    },
    Story: {
      has(name) {
        return passages.has(name);
      },
      get(name) {
        return passages.get(name) || null;
      },
      hasWidget(name) {
        return widgets.has(name);
      },
    },
    Engine: {
      play(name) {
        playedPassages.push(name);
        V.passage = name;
        for (const key of Object.keys(T)) delete T[key];
        host.$(host.document).trigger(':passageinit', { passage: { title: name } });
        const p = passages.get(name);
        if (p && typeof p.render === 'function') p.render(host);
        if (options.passageBehaviors && typeof options.passageBehaviors[name] === 'function') {
          options.passageBehaviors[name](host);
        }
      },
    },
    UI: {
      alert() {},
    },
    playerChastity(kind) {
      const g = V.worn?.genitals;
      if (!g || !Array.isArray(g.type) || !g.type.includes('chastity')) return false;
      if (!kind) return true;
      if (kind === 'cage') return g.name.includes('cage');
      if (kind === 'belt' || kind === 'vagina') return g.vagina_exposed === 0;
      if (kind === 'penis') return g.penis_exposed === 0;
      if (kind === 'anus') return g.anal_shield === 1;
      return true;
    },
    addEvent(fn, ...args) {
      executedEvents.push({ fn, args });
      if (typeof fn === 'function') return fn(...args);
      return null;
    },
    executeEvent(fn, ...args) {
      executedEvents.push({ fn, args });
      if (typeof fn === 'function') return fn(...args);
      return null;
    },
    $(doc) {
      if (doc === host.document) {
        return {
          on(ev, cb) {
            listeners.set(ev, cb);
            return this;
          },
          off(ev) {
            for (const key of [...listeners.keys()]) {
              if (key === ev || key.startsWith(ev + '.')) listeners.delete(key);
            }
            return this;
          },
          trigger(ev, ...args) {
            for (const [key, cb] of [...listeners.entries()]) {
              if ((key === ev || key.startsWith(ev + '.')) && typeof cb === 'function') {
                cb(...args);
              }
            }
            return this;
          },
        };
      }
      return { on() { return this; }, off() { return this; } };
    },
    document: {},
    confirm(msg) {
      confirms.push(msg);
      return options.confirmResult ?? false;
    },
    StartConfig: { version: '0.5.13.8' },
    jQuery: null,
    playedPassages,
    executedEvents,
    confirms,
    passages,
    widgets,
  };
  host.jQuery = host.$;

  host.setup.CEStoryVersionPolicy = VersionPolicy;
  host.setup.CEStoryRecipeSchema = Schema;
  host.setup.CEStoryChastityOverride = ChastityOverride;
  host.setup.CEStoryWidgetTrigger = WidgetTrigger;
  host.setup.CEStoryPoolPin = PoolPin;
  host.setup.CEStorySandbox = Sandbox.createSandbox(host);
  host.setup.CEStoryRecipeRunner = {
    ...RecipeRunner,
    ...RecipeRunner.createRunner(host),
  };
  host.setup.CEStoryEventsTab = EventsTab;

  return host;
}

function getChastityEvent(eventId) {
  const match = Catalog.EVENTS.find(e => e.eventId === eventId);
  assert.ok(match, `expected event ${eventId} in CE_StoryCatalog.EVENTS`);
  return match;
}

const EXPECTED_SANDBOXED_MUTATORS = [
  'dol-0.5.13.8:chastity:passage:gwylan-chastity-removed',
  'dol-0.5.13.8:chastity:passage:lake-gold-chastity-belt',
  'dol-0.5.13.8:chastity:passage:sextoys-inventory-gold-chastity-belt',
  'dol-0.5.13.8:chastity:passage:temple-chastity-fitting',
  'dol-0.5.13.8:chastity:passage:sydney-chastity-remove-intro',
  'dol-0.5.13.8:chastity:pool:confession-sydney-romance',
];

test('T7 Slice 1: all 70 standalone chastity entries are upgraded to L2 with deep prerequisites in composed catalog', () => {
  assert.equal(fs.existsSync(L2_CHASTITY_PATH), true, 'data/story/0.5.13.8/recipes/l2-chastity.json must exist');

  const baseChastity = JSON.parse(fs.readFileSync(CHASTITY_OVERRIDE_PATH, 'utf8'));
  const expectedIds = baseChastity.events.map(e => e.eventId);
  assert.equal(expectedIds.length, 70);

  const byId = new Map(Catalog.EVENTS.map(e => [e.eventId, e]));
  const promoted = expectedIds.map(id => byId.get(id)).filter(Boolean);
  assert.equal(promoted.length, 70, 'all 70 standalone chastity events must be present in CE_StoryCatalog.EVENTS');

  const notL2 = promoted.filter(e => e.playabilityTier !== 'L2').map(e => e.eventId);
  assert.deepEqual(notL2, [], `every standalone chastity entry must be playabilityTier L2, found non-L2: ${notL2.join(', ')}`);

  assert.ok(Catalog.tierCounts().L2 >= 79, `expected >= 79 L2 events (70 chastity + 9 legacy), got ${Catalog.tierCounts().L2}`);
  assert.equal(Catalog.validate().valid, true);

  const schemaCheck = Schema.validateCatalog(promoted);
  assert.equal(schemaCheck.valid, true, schemaCheck.errors.join('; '));

  for (const id of EXPECTED_SANDBOXED_MUTATORS) {
    const entry = byId.get(id);
    assert.ok(entry, `missing entry ${id}`);
    assert.equal(entry.defaultMode, 'sandbox', `${id} mutates persistent state and must default to sandbox`);
    assert.ok(['R1', 'R2', 'R3'].includes(entry.riskLevel), `${id} should be >= R1 riskLevel`);
  }

  const commentedOutEntry = byId.get('dol-0.5.13.8:chastity:pool:school-pool-entrance-whitney');
  assert.ok(commentedOutEntry);
  assert.equal(commentedOutEntry.sourceCommentedOut, true);
  assert.equal(commentedOutEntry.defaultMode, 'sandbox');
  assert.equal(commentedOutEntry.allowCommit, false);
});

test('T7 Slice 2A: Gwylan Gold 1-5 multi-step removal + gwylanChastity restore + parasite drop & sandbox rollback', () => {
  const host = createMockDoLHost({
    passageBehaviors: {
      'Gwylan Chastity Removal Gold': h => {
        assert.equal(h.V.worn.genitals.name, 'gold chastity belt');
        assert.equal(h.V.worn.genitals.origin, 'Underwater Temple');
        assert.equal(h.V.gwylan.request.event, 'chastity');
        assert.equal(h.V.gwylan.requestDone, true);
        assert.equal(h.V.gwylan.request.items.length, 2);
        assert.equal(h.V.C.npc.Gwylan.init, 1);
      },
      'Gwylan Chastity Removal Gold 5': h => {
        assert.equal(h.V.worn.upper.name, 'patient gown');
        assert.equal(h.V.worn.feet.name, 'work boots');
        assert.equal(h.V.worn.face.name, 'surgical mask');
        assert.ok(h.V.store.upper.some(i => i.location === 'gwylanChastity'));
        assert.ok(h.V.store.lower.some(i => i.location === 'gwylanChastity'));
        // Simulate Gold 5 dropping parasites, ruining belt, restoring stored casual clothes
        h.V.penilechastityparasite = 0;
        h.V.worn.genitals.type.push('broken');
        h.V.worn.genitals = clone(h.setup.clothes.genitals[0]);
        h.V.worn.upper = clone(h.V.store.upper.find(i => i.location === 'gwylanChastity'));
        h.V.store.upper = [];
      },
    },
  });
  const preGenitals = clone(host.V.worn.genitals);
  const preUpper = clone(host.V.worn.upper);
  const runner = RecipeRunner.createRunner(host);

  const r1 = runner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:gwylan-chastity-removal-gold'), { mode: 'sandbox' });
  assert.equal(r1.ok, true);
  assert.equal(host.playedPassages[0], 'Gwylan Chastity Removal Gold');
  assert.equal(runner.getSandbox().exit().ok, true);

  // Step through Gold 5 and verify full state restoration after simulated removal
  const r5 = runner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:gwylan-chastity-removal-gold-5'), { mode: 'sandbox' });
  assert.equal(r5.ok, true);
  assert.equal(host.V.worn.upper.name, 't-shirt');
  assert.equal(host.V.worn.genitals.name, 'naked');
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V.worn.genitals, preGenitals);
  assert.deepEqual(host.V.worn.upper, preUpper);
  assert.equal(host.V.daily.sentinelDailyFlag, 'preserve-me');
});

test('T7 Slice 2B: Mason Winter key chain + Brothel notParasite + Temple £10k forgiveness + Golden Belt lifecycle', () => {
  // 1) Brothel show: host wearing chastity parasite must be cleanly overridden by notParasite:true, then restored
  const brothelHost = createMockDoLHost({
    initialChastityIndex: 8, // chastity parasite
    variables: { penilechastity: 1, penilechastityparasite: 'slime' },
  });
  const brothelRunner = RecipeRunner.createRunner(brothelHost);
  const brothelRes = brothelRunner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:brothel-show-virginity-chastity'), { mode: 'sandbox' });
  assert.equal(brothelRes.ok, true);
  assert.notEqual(brothelHost.V.worn.genitals.name, 'chastity parasite');
  assert.equal(brothelHost.V.C.npc.Briar.init, 1);
  assert.equal(brothelHost.V.C.npc.Harper.init, 1);
  assert.equal(brothelHost.V.NPCList[0].name, 'Briar');
  assert.equal(brothelHost.V.NPCList[1].name, 'Harper');
  assert.equal(brothelRunner.getSandbox().exit().ok, true);
  assert.equal(brothelHost.V.worn.genitals.name, 'chastity parasite');
  assert.equal(brothelHost.V.penilechastityparasite, 'slime');

  // 2) Mason Winter key multi-step progression: Ask -> Accept -> Grab
  const masonHost = createMockDoLHost({
    passageBehaviors: {
      'Mason Chastity Ask': h => {
        assert.equal(h.V.worn.genitals.origin, 'Winter');
        assert.equal(h.C.npc.Mason.chastityKeyCarried, 1);
        assert.ok(h.V.exhibitionism >= 75);
        assert.ok(h.V.promiscuity >= 35);
        h.C.npc.Mason.chastityKeyCarried = 2;
      },
      'Mason Chastity Accept': h => {
        assert.equal(h.C.npc.Mason.chastityRemoved, 2);
        h.C.npc.Mason.chastityRemoved += 1;
        h.V.worn.genitals = clone(h.setup.clothes.genitals[0]);
      },
    },
  });
  const masonRunner = RecipeRunner.createRunner(masonHost);
  assert.equal(masonRunner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:mason-chastity-ask'), { mode: 'sandbox' }).ok, true);
  assert.equal(masonHost.C.npc.Mason.chastityKeyCarried, 2);
  assert.equal(masonRunner.getSandbox().exit().ok, true);
  assert.equal(masonHost.C.npc.Mason.chastityKeyCarried, 0);

  assert.equal(masonRunner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:mason-chastity-accept'), { mode: 'sandbox' }).ok, true);
  assert.equal(masonHost.C.npc.Mason.chastityRemoved, 3);
  assert.equal(masonRunner.getSandbox().exit().ok, true);
  assert.equal(masonHost.C.npc.Mason.chastityRemoved, 0);

  // 3) Temple shield removal, male fitting location fix, & £10,000 forgiveness check
  const templeHost = createMockDoLHost({ initialChastityIndex: 1, variables: { money: 42 } });
  const templeRunner = RecipeRunner.createRunner(templeHost);
  assert.equal(templeRunner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:temple-male-chastity-fitting'), { mode: 'sandbox' }).ok, true);
  assert.equal(templeHost.V.location, 'temple');
  assert.equal(templeHost.V.worn.genitals.name, 'chastity cage');
  assert.equal(templeRunner.getSandbox().exit().ok, true);

  assert.equal(templeRunner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:temple-chastity-shield-removal'), { mode: 'sandbox' }).ok, true);
  assert.equal(templeHost.V.worn.genitals.anal_shield, 1);
  assert.equal(templeRunner.getSandbox().exit().ok, true);

  assert.equal(templeRunner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:temple-forgiveness-chastity-check'), { mode: 'sandbox' }).ok, true);
  assert.equal(templeHost.V.money, 1000000);
  assert.equal(templeHost.V.forgiveintro, 1);
  assert.equal(templeHost.V.grace, -10);
  assert.equal(templeRunner.getSandbox().exit().ok, true);
  assert.equal(templeHost.V.money, 42);

  // 4) Golden Belt lifecycle: even if wearing a belt initially, Lake/Shop equip passages strip to naked before equipping gold
  const goldHost = createMockDoLHost({ initialChastityIndex: 1 });
  const goldRunner = RecipeRunner.createRunner(goldHost);
  assert.equal(goldRunner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:lake-gold-chastity-belt'), { mode: 'sandbox' }).ok, true);
  assert.equal(goldHost.V.worn.genitals.name, 'naked');
  assert.equal(goldHost.V.oxygen, 1000);
  assert.equal(goldRunner.getSandbox().exit().ok, true);
  assert.equal(goldHost.V.worn.genitals.name, 'chastity belt');

  assert.equal(goldRunner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:sextoys-inventory-gold-chastity-belt'), { mode: 'sandbox' }).ok, true);
  assert.equal(goldHost.V.sextoyInvReturnLink, 'Adult Shop');
  assert.equal(goldHost.V.worn.genitals.name, 'naked');
  assert.equal(goldRunner.getSandbox().exit().ok, true);

  assert.equal(goldRunner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:museum-golden-chastity-belt'), { mode: 'sandbox' }).ok, true);
  assert.equal(goldHost.V.worn.genitals.name, 'gold chastity belt');
  assert.equal(goldHost.V.worn.genitals.origin, 'Underwater Temple');
  assert.equal(goldHost.C.npc.Winter.init, 1);
  assert.equal(goldRunner.getSandbox().exit().ok, true);
  assert.equal(goldHost.V.worn.genitals.name, 'chastity belt');
});

test('T7 Slice 2C: Avery/Sydney/Whitney/Police preserve sibling host daily/weekly vars and initialize missing fields', () => {
  const host = createMockDoLHost();
  const runner = RecipeRunner.createRunner(host);

  assert.equal(runner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:avery-office-warming-chastity'), { mode: 'sandbox' }).ok, true);
  assert.equal(host.V.endear, 20);
  assert.equal(host.Time.hour, 13);
  assert.equal(host.V.daily.sentinelDailyFlag, 'preserve-me');
  assert.equal(host.V.loveInterest.primary, 'Avery');
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.equal(host.V.loveInterest.primary, 'Robin');

  assert.equal(runner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:sydney-chastity-remove-intro'), { mode: 'sandbox' }).ok, true);
  assert.equal(host.V.location, 'temple');
  assert.equal(host.Time.weekDay, 1);
  assert.equal(host.Time.hour, 13);
  assert.equal(host.V.daily.massAttended, 1);
  assert.equal(host.V.sydney.rank, 'initiate');
  assert.equal(host.V.daily.sentinelDailyFlag, 'preserve-me');
  assert.equal(runner.getSandbox().exit().ok, true);

  assert.equal(runner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:whitney-chastity-replace'), { mode: 'sandbox' }).ok, true);
  assert.equal(host.V.whitneyromance, 1);
  assert.equal(host.V.weekly.whitneyChastityReplace, 0);
  assert.equal(host.V.weekly.sentinelWeeklyFlag, 'preserve-me');
  assert.equal(host.V.worn.handheld.name, 'naked');
  assert.equal(runner.getSandbox().exit().ok, true);

  assert.equal(runner.launch(getChastityEvent('dol-0.5.13.8:chastity:passage:street-police-extreme-chastity'), { mode: 'sandbox' }).ok, true);
  assert.equal(host.V.bus, 'domus');
  assert.equal(host.V.leftarm, 0);
  assert.equal(host.V.rightarm, 0);
  assert.equal(host.V.worn.genitals.integrity, 200);
  assert.equal(runner.getSandbox().exit().ok, true);
});

test('T7 Slice 3A: all 12 seasonal ambient pool-pin entries trigger under chastity/weather/handheld guards and restore cleanly', () => {
  const host = createMockDoLHost({
    variables: {
      worn_handheld_sentinel: 'preserve',
    },
  });
  host.V.worn.handheld = clone(host.setup.clothes.handheld[1]); // umbrella initially carried
  const preHandheldName = host.V.worn.handheld.name;
  const preUnderUpper = clone(host.V.worn.under_upper);
  const runner = RecipeRunner.createRunner(host);

  const seasonalEvents = Catalog.EVENTS.filter(e => e.eventId.startsWith('dol-0.5.13.8:chastity:seasonal:'));
  assert.equal(seasonalEvents.length, 12);

  for (const event of seasonalEvents) {
    const beforeCount = host.executedEvents.length;
    const res = runner.launch(event, { mode: 'sandbox' });
    assert.equal(res.ok, true, `${event.eventId} failed: ${res.reason}`);
    assert.equal(host.executedEvents.length, beforeCount + 1);
    assert.equal(host.executedEvents.at(-1).name, event.trigger.poolEventId);
    assert.equal(host.playerChastity(), true, `${event.eventId} must equip chastity`);
    if (event.setup?.chastity?.upperChastity) {
      assert.equal(
        Array.isArray(host.V.worn.under_upper?.type) && host.V.worn.under_upper.type.includes('chastity'),
        true,
        `${event.eventId} must equip upper chastity`,
      );
    }
    assert.equal(runner.getSandbox().exit().ok, true);
    assert.equal(host.V.worn.genitals.name, 'naked');
    assert.deepEqual(host.V.worn.under_upper, preUnderUpper);
    assert.equal(host.V.worn.handheld.name, preHandheldName);
  }
});

test('T7 Slice 3B: all 16 inline pool entries + 15-slot previousClothes + Fail-Closed commented-out & absent targets', () => {
  const host = createMockDoLHost();
  const runner = RecipeRunner.createRunner(host);

  const activeInline = Catalog.EVENTS.filter(
    e => e.eventId.startsWith('dol-0.5.13.8:chastity:pool:') && !e.sourceCommentedOut
  );
  assert.equal(activeInline.length, 15);

  for (const event of activeInline) {
    const beforeCount = host.executedEvents.length;
    const res = runner.launch(event, { mode: 'sandbox' });
    assert.equal(res.ok, true, `${event.eventId} failed: ${res.reason}`);
    assert.equal(host.executedEvents.length, beforeCount + 1);
    assert.equal(host.executedEvents.at(-1).name, event.trigger.poolEventId);
    assert.equal(runner.getSandbox().exit().ok, true);
    assert.equal(host.V.worn.genitals.name, 'naked');
    assert.equal(host.V.previousClothes, undefined);
  }

  // Commented-out DoL 0.5.13.8 pool block MUST Fail-Closed and restore state
  const commentedOut = getChastityEvent('dol-0.5.13.8:chastity:pool:school-pool-entrance-whitney');
  const blocked = runner.launch(commentedOut, { mode: 'sandbox' });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'launch-failed');
  assert.equal(blocked.detailReason, 'pool-pin-target-absent');
  assert.equal(blocked.rolledBack, true);
  assert.equal(host.V.worn.genitals.name, 'naked', 'sandbox rollback must strip chastity after fail-closed abort');

  // Absent target in arbitrary pool-pin probe MUST also Fail-Closed
  const missingTarget = clone(getChastityEvent('dol-0.5.13.8:chastity:pool:detention-paddle-receive'));
  missingTarget.trigger.poolEventId = 'nonexistent_chastity_pin';
  const missingRes = runner.launch(missingTarget, { mode: 'sandbox' });
  assert.equal(missingRes.ok, false);
  assert.equal(missingRes.reason, 'launch-failed');
  assert.equal(missingRes.detailReason, 'pool-pin-target-absent');
  assert.equal(missingRes.rolledBack, true);
  assert.equal(host.V.worn.genitals.name, 'naked');
});

test('T7 Slice 3C: UI facade filters all 70 L2 chastity entries and enforces live chastity + R2 double confirmation gates', () => {
  const declinedHost = createMockDoLHost({ confirmResult: false });
  const declinedFacade = EventsTab.createBrowserFacade(declinedHost);

  const l2Chastity = EventsTab.filterItems(declinedFacade.list(), {
    playabilityTier: 'L2',
    tag: '贞操带',
  });
  assert.ok(l2Chastity.length >= 70, `expected >= 70 L2 贞操带 items, got ${l2Chastity.length}`);
  assert.equal(
    l2Chastity.filter(item => item.definition.eventId.startsWith('dol-0.5.13.8:chastity:')).length,
    70
  );

  // Live launch of R1 chastity entry declined at chastity confirmation -> rolled back cleanly
  const r1Declined = declinedFacade.launch('dol-0.5.13.8:chastity:passage:museum-golden-chastity-belt', { mode: 'live' });
  assert.equal(r1Declined.ok, false);
  assert.equal(r1Declined.reason, 'chastity-confirmation-required');
  assert.equal(declinedHost.V.worn.genitals.name, 'naked');
  assert.equal(declinedHost.playedPassages.length, 0);

  // Live launch of R2 chastity entry with confirm=true enforces BOTH risk confirmation and chastity confirmation
  const acceptedHost = createMockDoLHost({ confirmResult: true });
  const acceptedFacade = EventsTab.createBrowserFacade(acceptedHost);
  const r2Accepted = acceptedFacade.launch('dol-0.5.13.8:chastity:passage:whitney-chastity-beg-relief', { mode: 'live' });
  assert.equal(r2Accepted.ok, true);
  assert.equal(r2Accepted.mode, 'live');
  assert.equal(acceptedHost.confirms.length, 2, 'live R2 chastity entry requires both risk and chastity confirmations');
  assert.equal(acceptedHost.V.worn.genitals.name, 'chastity belt');
  assert.equal(acceptedHost.V.worn.genitals.origin, 'Whitney');
  assert.deepEqual(acceptedHost.playedPassages, ['Whitney Chastity Beg Relief']);
});

test('T7 Slice 3D: sweep all 69 active standalone chastity L2 entries through sandbox launch -> exit full restoration', () => {
  const host = createMockDoLHost();
  const baselineV = clone(host.V);
  const runner = RecipeRunner.createRunner(host);

  const activeAll = Catalog.EVENTS.filter(
    e => e.eventId.startsWith('dol-0.5.13.8:chastity:') && !e.sourceCommentedOut
  );
  assert.equal(activeAll.length, 69);

  for (const event of activeAll) {
    const res = runner.launch(event, { mode: 'sandbox' });
    assert.equal(res.ok, true, `${event.eventId} sandbox launch failed: ${res.reason || ''} ${res.detailReason || ''} ${res.error || ''}`);
    const exited = runner.getSandbox().exit();
    assert.equal(exited.ok, true, `${event.eventId} sandbox exit failed`);
    assert.deepEqual(host.V, baselineV, `${event.eventId} leaked state after sandbox exit`);
  }
});
