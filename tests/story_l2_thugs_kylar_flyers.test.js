const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const schema = require('../scripts/CE_StoryRecipeSchema.js');
const policy = require('../scripts/CE_StoryVersionPolicy.js');
const sandboxMod = require('../scripts/CE_StorySandbox.js');
const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');
const chastityMod = require('../scripts/CE_StoryChastityOverride.js');
const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
const tabMod = require('../scripts/CE_StoryEventsTab.js');

const RECIPE_PATH = path.join(ROOT, 'data', 'story', '0.5.13.8', 'recipes', 'l2-thugs-kylar-flyers.json');

function loadCatalogEvents() {
  delete require.cache[require.resolve('../scripts/CE_StoryCatalog.js')];
  return require('../scripts/CE_StoryCatalog.js').EVENTS;
}

function createFakeDoc() {
  const mkNode = (tag) => ({
    tagName: String(tag || 'div').toUpperCase(),
    id: '',
    className: '',
    textContent: '',
    attributes: {},
    children: [],
    parentNode: null,
    style: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    appendChild(child) {
      if (!child) return child;
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    },
    querySelector(selector) {
      if (selector === '.passage') return findNode(this, n => String(n.className).split(/\s+/).includes('passage'));
      if (selector.startsWith('#')) return findNode(this, n => n.id === selector.slice(1));
      return null;
    },
  });
  function findNode(root, pred) {
    if (!root) return null;
    if (pred(root)) return root;
    for (const c of root.children || []) {
      const found = findNode(c, pred);
      if (found) return found;
    }
    return null;
  }
  const body = mkNode('body');
  const head = mkNode('head');
  const passages = mkNode('div');
  passages.id = 'passages';
  const passage = mkNode('div');
  passage.className = 'passage';
  passages.appendChild(passage);
  body.appendChild(passages);
  return {
    body,
    head,
    createElement: mkNode,
    getElementById: id => findNode(body, n => n.id === id) || findNode(head, n => n.id === id),
  };
}

/**
 * Create a faithful DoL 0.5.13.8 mock SugarCube host modeling Town of Thugs,
 * Kylar Parents Manor chain, and Niki High-Street Flyers runtime mechanics.
 */
function createDol05138MockHost(overrides = {}) {
  const doc = createFakeDoc();
  const listeners = new Map();
  const played = [];
  const earnedFeats = [];
  const savedOutfitBins = new Map();

  const npcNames = ['Bailey', 'Kylar', 'Sydney', 'Niki', 'Briar', 'Avery', 'Jordan', 'Robin'];
  const variables = structuredClone(overrides.V || {
    passage: 'Bedroom',
    location: 'home',
    bus: 'home',
    weather: 'clear',
    outside: 0,
    inwater: 0,
    timeStamp: 36000,
    daystate: 'day',
    money: 500,
    exposed: 0,
    rentTime: 5,
    rentMoney: 1000,
    baileyRefusedToPay: 0,
    rng: 50,
    phase: 0,
    enemyarousal: 0,
    enemyarousalmax: 100,
    enemyhealth: 100,
    fame: { model: 0 },
    player: { penisExist: false, vaginaExist: true, gender_appearance: 'f' },
    worn: {
      over_upper: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
      over_lower: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
      over_head: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
      upper: { name: 't-shirt', variable: 'tshirt', type: ['normal'], integrity: 150, exposed: 0 },
      lower: { name: 'jeans', variable: 'jeans', type: ['normal'], integrity: 150, exposed: 0 },
      under_upper: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
      under_lower: { name: 'plain panties', variable: 'plainpanties', type: ['normal'], integrity: 100, exposed: 0 },
      handheld: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0 },
      genitals: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0 },
    },
    wardrobe: { upper: [], lower: [], over_upper: [], over_lower: [], over_head: [], genitals: [] },
    outfit: [],
    daily: { sydney: {}, school: {} },
    per_npc: {},
    NPCNameList: [...npcNames],
    NPCName: npcNames.map(nam => ({
      nam, description: nam, init: 0, love: 0, lust: 0, rage: 0, dom: 0, trust: 0, state: 'active', corruption: 0,
    })),
    NPCList: [],
    feats: { locked: false, currentSave: {}, allSaves: {} },
  });
  const temporary = structuredClone(overrides.T || {});
  const state = {
    active: { title: variables.passage || 'Bedroom' },
    get passage() { return state.active.title; },
    variables,
    temporary,
  };
  const C = { npc: {} };
  for (let i = 0; i < npcNames.length; i += 1) {
    Object.defineProperty(C.npc, npcNames[i], {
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
      return new Date(Date.UTC(this.year, this.month - 1, this.day)).getUTCDay() + 1;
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
    get schoolTerm() { return true; },
    get schoolDay() { return this.weekDay >= 2 && this.weekDay <= 6; },
    set(ts = state.variables.timeStamp) {
      state.variables.timeStamp = ts instanceof DateTime ? ts.timeStamp : ts;
      currentDate = new DateTime(state.variables.timeStamp);
    },
    setDate(dt) { Time.set(dt); },
    setTime(hour, minute = 0) {
      Time.setDate(new DateTime(currentDate.year, currentDate.month, currentDate.day, hour, minute, 0));
    },
  };

  function isAveryPayingBailey() {
    if (!variables.avery_mansion || C.npc.Avery.state === 'dismissed') return 0;
    if ((variables.avery_mansion.rage?.assess || 0) >= 9 || (variables.avery_mansion.days_absent || 0) >= 2) return 1;
    return 2;
  }
  function isRentDue() {
    return variables.rentTime <= 0 && isAveryPayingBailey() !== 2;
  }
  function isBaileyLookingForPlayer() {
    return (isRentDue() && variables.rentTime < 0) || (Boolean(variables.baileyRefusedToPay) && isAveryPayingBailey() !== 2);
  }
  function thuganger(delta) {
    if (!variables.rentThug) return;
    if (Number.isInteger(delta)) {
      variables.rentThug.anger = Math.max(0, Math.min(5, (variables.rentThug.anger || 0) + delta));
      variables.rentThug.traps = [];
    }
  }
  function createThugTrap(locArg) {
    if (!variables.rentThug) return;
    const loc = locArg || variables.bus;
    variables.rentThug.traps = (variables.rentThug.traps || []).filter(t => t.location !== loc);
    variables.rentThug.traps.push({
      location: loc,
      endTime: variables.timeStamp + ((variables.rentThug.anger === 5 ? 3 : 2) * 3600),
    });
  }
  function earnFeat(name) {
    earnedFeats.push(name);
    variables.feats.currentSave[name] = true;
  }

  function buildEventsStreetPool() {
    const pool = [];
    if (variables.exposed >= 1) {
      if (variables.rentThug && isBaileyLookingForPlayer() && variables.location !== 'alley' && variables.bus !== 'park') {
        pool.push({ name: 'thugAmbush', weight: 0.25, links: ['Thug Ambush Fight'] });
      }
    } else {
      if (isBaileyLookingForPlayer() && variables.location !== 'alley' && variables.bus !== 'park') {
        if (!variables.rentThug) {
          pool.push({ name: 'thugRentIntro', weight: 10, links: ['Thug Rent Intro 2'] });
        } else {
          if (Array.isArray(variables.rentThug.traps) && variables.rentThug.traps.find(t => t.location === variables.bus)) {
            pool.push({ name: 'thugTrapCar', weight: 5, links: ['Thug Trap Car Run', 'Thug Trap Car Comply'] });
            pool.push({ name: 'thugPersistent', weight: 5, links: ['Thug Persistent Hide', 'Thug Persistent Fight'] });
          }
          if (variables.rentThug.anger <= 2) {
            pool.push({ name: 'thugWander', weight: 1, links: ['Thug Wander Detour', 'Thug Wander Walk'] });
            pool.push({ name: 'thugStalk', weight: 0.5, links: ['Thug Stalk'] });
          }
          if (variables.rentThug.anger === 2 || variables.rentThug.anger >= 3) {
            pool.push({ name: 'thugPatrol', weight: 1, links: ['Thug Patrol Run', 'Thug Patrol Walk', 'Thug Patrol Ditch'] });
          }
          if (variables.rentThug.anger >= 3) {
            pool.push({ name: 'thugPersistent', weight: 1, links: ['Thug Persistent Hide', 'Thug Persistent Fight'] });
            pool.push({ name: 'thugHound', weight: 1, links: ['Thug Hound Comply', 'Thug Hound Run'] });
            pool.push({ name: 'thugStalkDuo', weight: 0.5, links: ['Thug Stalk Duo'] });
          }
          if (variables.rentThug.anger === 5) {
            pool.push({ name: 'thugConfront', weight: 1, links: ['Thug Confrontation Fight'] });
          }
          pool.push({ name: 'thugExhibition', weight: 0.5, links: ['Thug Exhibition Alley', 'Thug Exhibition Endure'] });
          pool.push({ name: 'thugAmbush', weight: 0.5, links: ['Thug Ambush Fight', 'Thug Ambush Comply'] });
        }
      }
      if (variables.photo_high_caught === 1) {
        pool.push({ name: 'streetPhotoHighCaught', weight: 2, links: ['Street Photo High Alley', 'Street Photo High Alley Refuse'] });
      }
      pool.push({ name: 'streetCatcall', weight: 1.2, links: ['Catcall Ignore'] });
    }
    temporary.eventpool = pool;
  }

  function buildPhotoHighPool() {
    const zoneMap = { 7: 'sea', 6: 'statue', 5: 'bus_stop', 4: 'shop', 3: 'shopping_centre', 2: 'park', 1: 'forest' };
    const zone = zoneMap[variables.photo_location] || 'forest';
    const att = variables.photo_attention?.[zone] || 0;
    const pool = [];
    for (let i = 1; i <= 10; i += 1) {
      pool.push({ name: `photo_high_${i}`, weight: 1 });
    }
    if (variables.weather === 'rain') pool.push({ name: 'photo_rain_1', weight: 1 });
    if (variables.weather === 'snow') pool.push({ name: 'photo_snow_2', weight: 1 });
    if (att >= 2) pool.push({ name: 'photo_high_danger_1', weight: 1.15 });
    if (att >= 4) pool.push({ name: 'photo_high_danger_2', weight: 1.3 });
    if (att >= 6) pool.push({ name: 'photo_high_danger_3', weight: 1.45 });
    if (att >= 8) pool.push({ name: 'photo_high_danger_4', weight: 1.6 });
    if (att >= 12) pool.push({ name: 'photo_high_danger_5', weight: Math.max(0.1, att / 10) });
    if (variables.photo_location === 1) pool.push({ name: 'photo_high_forest', weight: 1.2 });
    if (variables.photo_location === 2) pool.push({ name: 'photo_high_park', weight: 1.2 });
    if (variables.photo_location === 3) pool.push({ name: 'photo_high_shopping_centre', weight: 1.2 });
    if (variables.photo_location === 4) pool.push({ name: 'photo_high_shop', weight: 1.2 });
    if (variables.photo_location === 5) pool.push({ name: 'photo_high_bus_stop', weight: 1.2 });
    if (variables.photo_location === 6) pool.push({ name: 'photo_high_statue', weight: 1.2 });
    if (variables.photo_location === 7) pool.push({ name: 'photo_high_sea', weight: 1.2 });
    if ((variables.fame?.model || 0) >= 200) pool.push({ name: 'photo_high_model_1', weight: 1 });
    if ((variables.fame?.model || 0) >= 400) pool.push({ name: 'photo_high_model_2', weight: 1 });
    if ((variables.fame?.model || 0) >= 600) pool.push({ name: 'photo_high_model_3', weight: 1 });
    if ((variables.fame?.model || 0) >= 800) pool.push({ name: 'photo_high_model_4', weight: 1 });
    if ((variables.fame?.model || 0) >= 1000) pool.push({ name: 'photo_high_model_5', weight: 1 });
    temporary.eventpool = pool;
  }

  const passageDefs = {
    'Bedroom': { run: () => ({ links: ['Orphanage'] }) },
    'Domus Street': { run: () => ({ links: ['Bus', 'Orphanage'] }) },
    'High Street': { run: () => ({ links: ['Domus Street', 'Nightingale Street'] }) },
    'Orphanage': { run: () => ({ links: ['Bedroom', 'Domus Street'] }) },
    'Bus seat': {
      run: () => {
        if (variables.rentThug && isBaileyLookingForPlayer() && variables.rentThug.anger > 0 && variables.rng >= 100 - (variables.rentThug.anger * 10)) {
          if (variables.rentThug.anger <= 3) return { links: ['Bus Thug Inspection Leave', 'Bus Thug Inspection Hide', 'Bus Thug Inspection Still'] };
          if (Time.dayState === 'night') {
            variables.NPCList[0] = { traits: ['unforgiving'] };
            variables.NPCList[1] = { name: 'thug' };
            variables.NPCList[2] = { name: 'thug' };
            return { links: ['Bus Thug Extreme 2'] };
          }
          return { links: ['Bus Thug Shakedown Leave'] };
        }
        return { links: ['Domus Street'] };
      },
    },
    'Thug Rent Intro 2': { run: () => ({ links: ['Thug Rent Intro Fight', 'Thug Rent Intro 3'] }) },
    'Thug Rent Intro Fight': { run: () => ({ links: ['Thug Rent Intro Fight Finish'] }) },
    'Thug Rent Intro Fight Finish': {
      run: () => {
        variables.rentThug = { anger: 0, angerCountdown: 0, traps: [] };
        thuganger(1);
        return { links: ['Domus Street'] };
      },
    },
    'Thug Rent Intro 3': {
      run: () => {
        variables.rentThug = { anger: 0, angerCountdown: 0, traps: [] };
        return { links: ['Thug Rent'] };
      },
    },
    'Thug Trap Car Run': { run: () => ({ links: ['Thug Trap Car Evaded', 'Thug Trap Car Fumbled'] }) },
    'Thug Trap Car Evaded': { run: () => ({ links: ['Thug Trap Car Sprint', 'Thug Trap Car Resolve'] }) },
    'Thug Trap Car Sprint': {
      run: () => {
        thuganger(1);
        createThugTrap();
        return { links: ['Domus Street'] };
      },
    },
    'Thug Trap Car Fumbled': { run: () => ({ links: ['Thug Trap Car Speed', 'Thug Trap Car Yield'] }) },
    'Thug Trap Car Resolve': { run: () => ({ links: ['Thug Trap Car Fight'] }) },
    'Thug Trap Car Speed': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Trap Car Yield': { run: () => ({ links: ['Thug Rent'] }) },
    'Thug Confrontation Fight': { run: () => ({ links: ['Thug Confrontation Fight Finish'] }) },
    'Thug Confrontation Fight Finish': {
      run: () => {
        if ((variables.enemyarousal || 0) >= (variables.enemyarousalmax || 100) || (variables.enemyhealth ?? 100) <= 0) {
          macros.get('earnFeat').handler('Thugged It Out');
          thuganger(-3);
          return { links: ['Domus Street'] };
        }
        return { links: ['Thug Rent'] };
      },
    },
    'Thug Rent': {
      run: () => {
        if (!variables.NPCList[0]) variables.NPCList[0] = { name: 'thug' };
        return { links: ['Orphanage'] };
      },
    },
    'Bus Thug Inspection Leave': {
      run: () => {
        if (Time.dayState === 'night' && variables.rng > 33) {
          return { links: ['Bus Thug Inspection Fight', 'Bus Thug Inspection Comply'] };
        }
        return { links: ['Domus Street'] };
      },
    },
    'Bus Thug Shakedown Leave': {
      run: () => ({ links: ['Bus Thug Shakedown Leave Comply', 'Bus Thug Shakedown Leave Fight'] }),
    },
    'Bus Thug Extreme 2': { run: () => ({ links: ['Bus Thug Extreme 3'] }) },
    'Bus Thug Extreme 3': { run: () => ({ links: ['Bus Thug Extreme Fight', 'Bus Thug Extreme Comply'] }) },
    'Bus Thug Extreme Fight': { run: () => ({ links: ['Bus Thug Extreme Fight Finish'] }) },
    'Bus Thug Extreme Fight Finish': {
      run: () => {
        thuganger(1);
        return { links: ['High Street'] };
      },
    },
    'Thug Wander Detour': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Wander Walk': { run: () => ({ links: ['Thug Wander Chase', 'Domus Street'] }) },
    'Thug Wander Chase': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Patrol Ditch': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Patrol Walk': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Persistent Slip': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Stalk': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Stalk Duo': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Hound Climb': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Hound Soothe': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Hound Transfer': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Exhibition Alley': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Exhibition Chase': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Exhibition Endure': { run: () => ({ links: ['Domus Street'] }) },
    'Thug Ambush Fight': { run: () => ({ links: ['Domus Street'] }) },
    // Kylar Manor chain
    'School Library': {
      run: () => {
        const links = ['Hallways'];
        if ((variables.kylar_manor_secret || 0) >= 3
          && (variables.kylar_sleep_abduction || 0) >= 1
          && Array.isArray(variables.kylar_altar_research)
          && !variables.kylar_altar_research.includes('library')
          && (variables.kylar_altar_library ?? 100) < 100) {
          links.unshift('Library Altar Research');
        }
        return { links };
      },
    },
    'Library Altar Research': {
      run: () => {
        variables.kylar_altar_library = Math.min(100, (variables.kylar_altar_library || 0) + 15);
        const sydneyInLib = Time.schoolDay && (Time.hour === 7 || Time.hour === 8 || Time.hour === 15);
        if (variables.kylar_altar_library >= 100 && sydneyInLib && variables.sydneySeen?.includes('library')) {
          return { links: ['Library Altar Forbidden'] };
        }
        return { links: ['School Library'] };
      },
    },
    'Library Altar Forbidden': { run: () => ({ links: ['Library Altar Forbidden 2'] }) },
    'Library Altar Forbidden 2': { run: () => ({ links: ['Library Altar Forbidden Ask'] }) },
    'Library Altar Forbidden Ask': { run: () => ({ links: ['Library Altar Forbidden Temple'] }) },
    'Library Altar Forbidden Temple': {
      run: () => {
        if (!Array.isArray(variables.kylar_altar_research)) variables.kylar_altar_research = [];
        if (!variables.kylar_altar_research.includes('library')) variables.kylar_altar_research.push('library');
        delete variables.kylar_altar_library;
        return { links: ['School Library'] };
      },
    },
    'Temple Scriptorium': {
      run: () => {
        const links = ['Temple'];
        if (Array.isArray(variables.kylar_altar_research)
          && variables.kylar_altar_research.includes('library')
          && !variables.kylar_altar_research.includes('temple')) {
          links.unshift('Temple Scriptorium Altar');
        }
        return { links };
      },
    },
    'Temple Scriptorium Altar': {
      run: () => {
        if (!Array.isArray(variables.kylar_altar_research)) variables.kylar_altar_research = [];
        if (!variables.kylar_altar_research.includes('temple')) variables.kylar_altar_research.push('temple');
        return { links: ['Temple Scriptorium Altar 2'] };
      },
    },
    'Temple Scriptorium Altar 2': { run: () => ({ links: ['Temple Scriptorium Altar Letters'] }) },
    'Temple Scriptorium Altar Letters': { run: () => ({ links: ['Temple Scriptorium Altar 3'] }) },
    'Temple Scriptorium Altar 3': { run: () => ({ links: ['Temple Scriptorium Altar 5'] }) },
    'Temple Scriptorium Altar 5': { run: () => ({ links: ['Temple Scriptorium Altar Silent'] }) },
    'Temple Scriptorium Altar Silent': { run: () => ({ links: ['Temple Scriptorium'] }) },
    'Manor Garden': { run: () => ({ links: ['Manor Hall', 'Manor Grounds', 'Danube Street'] }) },
    'Manor Grounds': { run: () => ({ links: ['Manor Garden', 'Manor Forage'] }) },
    'Manor Forage': { run: () => ({ links: ['Manor Grounds'] }) },
    'Manor Hall': { run: () => ({ links: ['Manor Kitchen', 'Manor Lab', 'Manor Kylar Room', 'Manor Parents Room', 'Manor Garden'] }) },
    'Manor Kitchen': { run: () => ({ links: ['Manor Hall', 'Manor Grounds'] }) },
    'Manor Lab': { run: () => ({ links: ['Manor Hall'] }) },
    'Manor Parents Room': { run: () => ({ links: ['Manor Hall'] }) },
    'Manor Kylar Room': {
      run: () => {
        const links = ['Manor Hall'];
        if (C.npc.Kylar.state !== 'prison'
          && Array.isArray(variables.kylar_altar_research)
          && variables.kylar_altar_research.includes('temple')
          && !variables.kylar_altar_research.includes('tape')) {
          if (Time.hour <= 6) links.unshift('Manor Tape Wake');
          else if (Time.hour >= 18) links.unshift('Manor Tape Ask');
        }
        return { links };
      },
    },
    'Manor Kylar': { run: () => ({ links: ['Manor Kylar Room'] }) },
    'Manor Kylar Secret': { run: () => ({ links: ['Manor Kylar Secret 2'] }) },
    'Manor Kylar Secret 2': { run: () => ({ links: ['Manor Kylar Secret 3'] }) },
    'Manor Kylar Secret 3': { run: () => ({ links: ['Manor Kylar Secret 4'] }) },
    'Manor Kylar Secret 4': { run: () => ({ links: ['Manor Kylar Secret 5'] }) },
    'Manor Kylar Secret 5': { run: () => ({ links: ['Manor Kylar Room'] }) },
    'Manor Sleep Abduction': { run: () => ({ links: ['Manor Sleep Abduction 2'] }) },
    'Manor Sleep Abduction 2': { run: () => ({ links: ['Manor Sleep Abduction 3'] }) },
    'Manor Sleep Abduction 3': { run: () => ({ links: ['Manor Sleep Abduction 4'] }) },
    'Manor Sleep Abduction 4': { run: () => ({ links: ['Manor Sleep Abduction 5'] }) },
    'Manor Sleep Abduction 5': { run: () => ({ links: ['Manor Grounds'] }) },
    'Manor Tape Wake': {
      run: () => {
        if (!Array.isArray(variables.kylar_altar_research)) variables.kylar_altar_research = [];
        if (!variables.kylar_altar_research.includes('tape')) variables.kylar_altar_research.push('tape');
        return { links: ['Manor Tape'] };
      },
    },
    'Manor Tape Ask': {
      run: () => {
        if (!Array.isArray(variables.kylar_altar_research)) variables.kylar_altar_research = [];
        if (!variables.kylar_altar_research.includes('tape')) variables.kylar_altar_research.push('tape');
        return { links: ['Manor Tape'] };
      },
    },
    'Manor Tape': { run: () => ({ links: ['Manor Tape Stay', 'Manor Tape Leave'] }) },
    'Manor Tape Stay': { run: () => ({ links: ['Manor Tape 2'] }) },
    'Manor Tape 2': { run: () => ({ links: ['Manor Tape 3'] }) },
    'Manor Tape 3': { run: () => ({ links: ['Manor Tape 4'] }) },
    'Manor Tape 4': { run: () => { macros.get('earnFeat').handler('Sancta Vexatio'); return { links: ['Manor Tape 5'] }; } },
    'Manor Tape 5': { run: () => ({ links: ['Manor Tape Hand'] }) },
    'Manor Tape Hand': { run: () => ({ links: ['Manor Tape Ask 2'] }) },
    'Manor Tape Ask 2': { run: () => ({ links: ['Manor Tape 6'] }) },
    'Manor Tape 6': { run: () => ({ links: ['Manor Hall'] }) },
    // Niki Photography High-Street Flyers
    'Photo': {
      run: () => {
        variables.location = 'studio';
        const links = ['Nightingale Street'];
        if (!variables.photo?.job) links.unshift('Photo Ask');
        return { links };
      },
    },
    'Photo Ask': {
      run: () => {
        const links = ['Nightingale Street'];
        if (!variables.photo?.job) links.unshift('Photo High Start');
        return { links };
      },
    },
    'Photo High Start': {
      run: () => {
        variables.photo = { ...(variables.photo || {}), job: 'kaiju' };
        variables.photo_heat = 0;
        variables.photo_timer = 120;
        variables.photo_interest = 0;
        variables.photo_flyers = 0;
        variables.photo_location = 4;
        variables.photo_attention = { sea: 0, statue: 0, bus_stop: 0, shop: 0, shopping_centre: 0, park: 0, forest: 0 };
        return { links: ['Photo High Suit'] };
      },
    },
    'Photo High Suit': {
      run: () => {
        variables.location = 'town';
        variables.bus = 'high';
        return { links: ['Photo High Suit 2'] };
      },
    },
    'Photo High Suit 2': {
      run: () => {
        savedOutfitBins.set('photo_high_suit', structuredClone(variables.worn));
        variables.worn.over_upper = { name: 'kaiju costume', variable: 'kaiju', set: 'kaiju', type: ['costume', 'rainproof'], integrity: 500, exposed: 0 };
        variables.worn.over_lower = { name: 'kaiju bottoms', variable: 'kaiju', set: 'kaiju', type: ['costume', 'rainproof'], integrity: 500, exposed: 0 };
        variables.worn.over_head = { name: 'kaiju hood', variable: 'kaiju', set: 'kaiju', type: ['costume', 'rainproof'], integrity: 500, exposed: 0 };
        return { links: ['Photo High Suit 3'] };
      },
    },
    'Photo High Suit 3': { run: () => ({ links: ['Photo High Suit Start'] }) },
    'Photo High Suit Start': { run: () => ({ links: ['Photo High Flyer'] }) },
    'Photo High Flyer': {
      run: () => {
        variables.photo_flyers = (variables.photo_flyers || 0) + 3;
        variables.photo_timer = (variables.photo_timer || 0) - 1;
        buildPhotoHighPool();
        macros.get('runeventpool').handler();
        return { links: variables.photo_timer <= 0 ? ['Photo High End'] : ['Photo High Flyer', 'Photo High End'] };
      },
    },
    'Photo High End': {
      run: () => {
        if (savedOutfitBins.has('photo_high_suit')) {
          Object.assign(variables.worn, savedOutfitBins.get('photo_high_suit'));
          savedOutfitBins.delete('photo_high_suit');
        }
        if ((variables.photo_flyers || 0) >= 100) macros.get('earnFeat').handler('Stomping Down The Street');
        if ((variables.photo_flyers || 0) >= 250) macros.get('earnFeat').handler('Hear Me Roar');
        variables.money += (variables.photo_flyers || 0) + ((variables.photo_interest || 0) * 10);
        return { links: ['Photo High End Studio', 'Photo High End Street'] };
      },
    },
    'Photo High End Studio': {
      run: () => {
        for (const k of ['photo_heat', 'photo_timer', 'photo_interest', 'photo_attention', 'photo_location', 'photo_flyers']) {
          delete variables[k];
        }
        return { links: ['Photo'] };
      },
    },
    'Photo High End Street': {
      run: () => {
        for (const k of ['photo_heat', 'photo_timer', 'photo_interest', 'photo_attention', 'photo_location', 'photo_flyers']) {
          delete variables[k];
        }
        return { links: ['High Street'] };
      },
    },
    'Street Photo High Alley': {
      run: () => {
        delete variables.photo_high_caught;
        return { links: ['High Street'] };
      },
    },
    'Street Photo High Alley Refuse': {
      run: () => {
        delete variables.photo_high_caught;
        return { links: ['High Street'] };
      },
    },
  };

  let currentLinks = [];
  const executedPoolEvents = [];

  const macros = new Map([
    ['eventsstreet', { handler: buildEventsStreetPool }],
    ['photo_high_events', { handler: buildPhotoHighPool }],
    ['runeventpool', {
      handler() {
        const pool = temporary.eventpool || [];
        const pick = variables.eventPoolOverride !== undefined
          ? pool.find(e => e.name === variables.eventPoolOverride)
          : pool[0];
        delete variables.eventPoolOverride;
        if (!pick) throw new Error('Event pool is empty');
        executedPoolEvents.push(pick.name);
        if (Array.isArray(pick.links)) currentLinks = [...pick.links];
      },
    }],
    ['earnFeat', { handler: feat => earnFeat(feat) }],
    ['displayFeat', { handler: () => {} }],
    ['updateFeats', { handler: () => {} }],
    ['earnHourlyFeats', { handler: () => false }],
  ]);

  const host = {
    document: doc,
    StartConfig: { version: '0.5.13.8' },
    C,
    Time,
    DateTime,
    isRentDue,
    isAveryPayingBailey,
    isBaileyLookingForPlayer,
    earnFeat,
    Story: {
      has: title => Object.prototype.hasOwnProperty.call(passageDefs, title),
      get: title => ({ title, text: '' }),
    },
    Engine: {
      play(title) {
        if (!Object.prototype.hasOwnProperty.call(passageDefs, title)) return false;
        played.push(title);
        state.active.title = title;
        variables.passage = title;
        const out = passageDefs[title].run() || {};
        currentLinks = Array.isArray(out.links) ? out.links : [];
        return true;
      },
    },
    Macro: {
      has: name => macros.has(name),
      get: name => macros.get(name) || null,
    },
    Wikifier: {
      wikifyEval(text) {
        const m = /^<<([A-Za-z0-9_-]+)>>$/.exec(String(text || '').trim());
        if (m && macros.has(m[1])) {
          macros.get(m[1]).handler();
          if (m[1] === 'eventsstreet' || m[1] === 'photo_high_events') {
            macros.get('runeventpool').handler();
          }
        }
      },
    },
    jQuery: () => ({
      on(evt, fn) {
        if (!listeners.has(evt)) listeners.set(evt, []);
        listeners.get(evt).push(fn);
        return this;
      },
      off(evt, fn) {
        if (!fn) listeners.delete(evt);
        else if (listeners.has(evt)) listeners.set(evt, listeners.get(evt).filter(f => f !== fn));
        return this;
      },
    }),
    State: state,
    V: variables,
    T: temporary,
    setup: {
      CEStoryVersionPolicy: policy,
      CEStoryRecipeSchema: schema,
      CEStoryPoolPin: poolPinMod,
      CEStoryWidgetTrigger: widgetMod,
      CEStoryChastityOverride: chastityMod,
    },
    confirm: overrides.confirm || (() => false),
  };
  host.SugarCube = { Story: host.Story, Engine: host.Engine, State: state, Macro: host.Macro, Wikifier: host.Wikifier };

  const sandbox = sandboxMod.createSandbox(host);
  const runner = runnerMod.createRunner(host, { sandbox });
  host.setup.CEStorySandbox = sandbox;
  host.setup.CEStoryRecipeRunner = runner;
  host.setup.CEStoryEventsTab = tabMod;

  return {
    host,
    sandbox,
    runner,
    played,
    earnedFeats,
    executedPoolEvents,
    getLinks: () => [...currentLinks],
    clickLink(targetPassage) {
      assert.equal(currentLinks.includes(targetPassage), true, `Expected link "${targetPassage}" in [${currentLinks.join(', ')}] at passage "${state.passage}"`);
      assert.equal(host.Engine.play(targetPassage), true);
    },
  };
}

test('Slice 1: Bailey Thugs (Town of Thugs) L2 recipes set anger/traps, pass street/bus/Thugged-It-Out flows in sandbox, and restore cleanly', () => {
  assert.equal(fs.existsSync(RECIPE_PATH), true, 'recipes/l2-thugs-kylar-flyers.json must exist');
  const events = loadCatalogEvents();
  const byId = new Map(events.map(e => [e.eventId, e]));

  const thugIds = [
    'dol-0.5.13.8:pool:eventsstreet:thugrentintro',
    'dol-0.5.13.8:pool:eventsstreet:thugtrapcar',
    'dol-0.5.13.8:pool:eventsstreet:thugpersistent',
    'dol-0.5.13.8:pool:eventsstreet:thugwander',
    'dol-0.5.13.8:pool:eventsstreet:thugstalk',
    'dol-0.5.13.8:pool:eventsstreet:thugpatrol',
    'dol-0.5.13.8:pool:eventsstreet:thughound',
    'dol-0.5.13.8:pool:eventsstreet:thugstalkduo',
    'dol-0.5.13.8:pool:eventsstreet:thugconfront',
    'dol-0.5.13.8:pool:eventsstreet:thugexhibition',
    'dol-0.5.13.8:pool:eventsstreet:thugambush',
    'dol-0.5.13.8:passage:bus-thug-inspection-leave',
    'dol-0.5.13.8:passage:bus-thug-shakedown-leave',
    'dol-0.5.13.8:passage:bus-thug-extreme-2',
    'dol-0.5.13.8:passage:thug-rent',
    'dol-0.5.13.8:passage:bus-seat',
    'dol-0.5.13.8:passage:thug-confrontation-fight-finish',
  ];
  for (const id of thugIds) {
    const entry = byId.get(id);
    assert.ok(entry, `missing Bailey Thug L2 entry: ${id}`);
    assert.equal(entry.playabilityTier, 'L2', `${id} must be L2`);
  }

  // 1a. thugRentIntro requires !$rentThug and isBaileyLookingForPlayer(), initializes rentThug on completion, and restores on sandbox exit
  const mock1 = createDol05138MockHost();
  mock1.host.V.rentThug = { anger: 4, traps: [{ location: 'high', endTime: 99999 }] };
  const introRes = mock1.runner.launch(byId.get('dol-0.5.13.8:pool:eventsstreet:thugrentintro'), { mode: 'sandbox' });
  assert.equal(introRes.ok, true, JSON.stringify(introRes));
  assert.equal(mock1.executedPoolEvents.at(-1), 'thugRentIntro');
  assert.equal(mock1.host.V.eventPoolOverride, undefined);
  mock1.clickLink('Thug Rent Intro 2');
  mock1.clickLink('Thug Rent Intro Fight');
  mock1.clickLink('Thug Rent Intro Fight Finish');
  assert.equal(mock1.host.V.rentThug.anger, 1);
  assert.deepEqual(mock1.getLinks(), ['Domus Street']);
  assert.equal(mock1.sandbox.exit().ok, true);
  assert.equal(mock1.host.V.rentTime, 5);
  assert.equal(mock1.host.V.baileyRefusedToPay, 0);
  assert.deepEqual(mock1.host.V.rentThug, { anger: 4, traps: [{ location: 'high', endTime: 99999 }] });
  assert.equal(mock1.host.State.passage, 'Bedroom');

  // 1b. thugTrapCar populates traps for $bus === "domus" and completes trap escape loop
  const mock2 = createDol05138MockHost();
  const trapRes = mock2.runner.launch(byId.get('dol-0.5.13.8:pool:eventsstreet:thugtrapcar'), { mode: 'sandbox' });
  assert.equal(trapRes.ok, true, JSON.stringify(trapRes));
  assert.equal(mock2.executedPoolEvents.at(-1), 'thugTrapCar');
  assert.equal(mock2.host.V.rentThug.traps.some(t => t.location === 'domus'), true);
  mock2.clickLink('Thug Trap Car Run');
  mock2.clickLink('Thug Trap Car Evaded');
  mock2.clickLink('Thug Trap Car Sprint');
  mock2.clickLink('Domus Street');
  assert.equal(mock2.sandbox.exit().ok, true);
  assert.equal(mock2.host.V.rentThug, undefined);

  // 1c. thugConfront (anger 5) -> Thug Confrontation Fight Finish ("Thugged It Out" win) drops anger 5->2, feat suppressed in sandbox
  const mock3 = createDol05138MockHost();
  assert.equal(mock3.runner.launch(byId.get('dol-0.5.13.8:pool:eventsstreet:thugconfront'), { mode: 'sandbox' }).ok, true);
  assert.equal(mock3.executedPoolEvents.at(-1), 'thugConfront');
  assert.equal(mock3.host.V.rentThug.anger, 5);
  assert.equal(mock3.sandbox.exit().ok, true);

  const finishRes = mock3.runner.launch(byId.get('dol-0.5.13.8:passage:thug-confrontation-fight-finish'), { mode: 'sandbox' });
  assert.equal(finishRes.ok, true, JSON.stringify(finishRes));
  assert.equal(mock3.host.V.rentThug.anger, 2);
  assert.equal(mock3.host.V.feats.currentSave['Thugged It Out'], undefined, 'sandbox must suppress Thugged It Out feat');
  mock3.clickLink('Domus Street');
  assert.equal(mock3.sandbox.exit().ok, true);
  assert.equal(mock3.host.V.rentThug, undefined);

  // 1d. Bus interception trigger (Bus seat at anger 5 night -> Bus Thug Extreme 2 -> Fight Finish -> High Street)
  const mock4 = createDol05138MockHost();
  const busRes = mock4.runner.launch(byId.get('dol-0.5.13.8:passage:bus-seat'), { mode: 'sandbox' });
  assert.equal(busRes.ok, true, JSON.stringify(busRes));
  mock4.clickLink('Bus Thug Extreme 2');
  mock4.clickLink('Bus Thug Extreme 3');
  mock4.clickLink('Bus Thug Extreme Fight');
  mock4.clickLink('Bus Thug Extreme Fight Finish');
  mock4.clickLink('High Street');
  assert.equal(mock4.sandbox.exit().ok, true);
  assert.equal(mock4.host.V.rentThug, undefined);
  assert.equal(mock4.host.State.passage, 'Bedroom');

  // 1d-bis. Every one of the remaining street thug pool-pins & bus/rent passages hits deterministically in sandbox and restores cleanly
  for (const [id, expectedPin] of [
    ['dol-0.5.13.8:pool:eventsstreet:thugpersistent', 'thugPersistent'],
    ['dol-0.5.13.8:pool:eventsstreet:thugwander', 'thugWander'],
    ['dol-0.5.13.8:pool:eventsstreet:thugstalk', 'thugStalk'],
    ['dol-0.5.13.8:pool:eventsstreet:thugpatrol', 'thugPatrol'],
    ['dol-0.5.13.8:pool:eventsstreet:thughound', 'thugHound'],
    ['dol-0.5.13.8:pool:eventsstreet:thugstalkduo', 'thugStalkDuo'],
    ['dol-0.5.13.8:pool:eventsstreet:thugexhibition', 'thugExhibition'],
    ['dol-0.5.13.8:pool:eventsstreet:thugambush', 'thugAmbush'],
  ]) {
    const m = createDol05138MockHost();
    const res = m.runner.launch(byId.get(id), { mode: 'sandbox' });
    assert.equal(res.ok, true, `${id}: ${JSON.stringify(res)}`);
    assert.equal(m.executedPoolEvents.at(-1), expectedPin);
    assert.equal(m.sandbox.exit().ok, true);
    assert.equal(m.host.V.rentThug, undefined);
    assert.equal(m.host.V.eventPoolOverride, undefined);
  }
  for (const id of [
    'dol-0.5.13.8:passage:bus-thug-inspection-leave',
    'dol-0.5.13.8:passage:bus-thug-shakedown-leave',
    'dol-0.5.13.8:passage:bus-thug-extreme-2',
    'dol-0.5.13.8:passage:thug-rent',
  ]) {
    const m = createDol05138MockHost();
    const res = m.runner.launch(byId.get(id), { mode: 'sandbox' });
    assert.equal(res.ok, true, `${id}: ${JSON.stringify(res)}`);
    assert.equal(m.sandbox.exit().ok, true);
    assert.equal(m.host.V.rentThug, undefined);
  }

  // 1e. Negative & Fail-Closed: declined R2 live confirmation rejects without mutating rentTime/rentThug; Avery paying aborts pool-pin
  const mockNeg = createDol05138MockHost();
  const declined = mockNeg.runner.launch(byId.get('dol-0.5.13.8:pool:eventsstreet:thugconfront'), { mode: 'live' });
  assert.equal(declined.ok, false);
  assert.equal(declined.reason, 'confirmation-required');
  assert.equal(mockNeg.host.V.rentTime, 5);
  assert.equal(mockNeg.host.V.rentThug, undefined);

  // If Avery is actively paying Bailey, isBaileyLookingForPlayer() is false -> pool-pin fails closed cleanly
  mockNeg.host.V.avery_mansion = { rage: { assess: 0 }, days_absent: 0 };
  mockNeg.host.C.npc.Avery.state = 'active';
  const averyPaid = mockNeg.runner.launch(byId.get('dol-0.5.13.8:pool:eventsstreet:thugconfront'), { mode: 'sandbox' });
  assert.equal(averyPaid.ok, false);
  assert.equal(averyPaid.detailReason, 'pool-pin-target-absent');
  assert.equal(mockNeg.sandbox.isActive(), false);
  assert.equal(mockNeg.host.V.eventPoolOverride, undefined);
});

test('Slice 2: Kylar Parents Manor chain L2 recipes progress across School Library -> Temple Scriptorium Altar -> Manor Tape 1-6 -> Manor Parents Room and restore cleanly', () => {
  const events = loadCatalogEvents();
  const byId = new Map(events.map(e => [e.eventId, e]));

  const manorIds = [
    'dol-0.5.13.8:passage:school-library-altar',
    'dol-0.5.13.8:passage:temple-scriptorium-altar',
    'dol-0.5.13.8:passage:manor-garden',
    'dol-0.5.13.8:passage:manor-hall',
    'dol-0.5.13.8:passage:manor-grounds',
    'dol-0.5.13.8:passage:manor-forage',
    'dol-0.5.13.8:passage:manor-kitchen',
    'dol-0.5.13.8:passage:manor-lab',
    'dol-0.5.13.8:passage:manor-parents-room',
    'dol-0.5.13.8:passage:manor-kylar-room',
    'dol-0.5.13.8:passage:manor-kylar',
    'dol-0.5.13.8:passage:manor-kylar-secret',
    'dol-0.5.13.8:passage:manor-sleep-abduction',
    'dol-0.5.13.8:passage:manor-tape-wake',
    'dol-0.5.13.8:passage:manor-tape',
  ];
  for (const id of manorIds) {
    const entry = byId.get(id);
    assert.ok(entry, `missing Kylar Manor L2 entry: ${id}`);
    assert.equal(entry.playabilityTier, 'L2', `${id} must be L2`);
    assert.equal(entry.groupId, 'story:kylar-manor', `${id} must belong to story:kylar-manor`);
  }

  // Stage 1: School Library altar research -> Sydney forbidden room -> pushes "library"
  const m1 = createDol05138MockHost();
  const res1 = m1.runner.launch(byId.get('dol-0.5.13.8:passage:school-library-altar'), { mode: 'sandbox' });
  assert.equal(res1.ok, true, JSON.stringify(res1));
  assert.equal(m1.host.V.kylar_manor_secret, 3);
  assert.equal(m1.host.V.kylar_sleep_abduction >= 1, true);
  assert.equal(m1.getLinks().includes('Library Altar Research'), true);
  m1.clickLink('Library Altar Research');
  m1.clickLink('Library Altar Forbidden');
  m1.clickLink('Library Altar Forbidden 2');
  m1.clickLink('Library Altar Forbidden Ask');
  m1.clickLink('Library Altar Forbidden Temple');
  assert.equal(m1.host.V.kylar_altar_research.includes('library'), true);
  m1.clickLink('School Library');
  assert.equal(m1.host.State.passage, 'School Library');
  assert.equal(m1.sandbox.exit().ok, true);
  assert.equal(m1.host.V.kylar_manor_secret, undefined);
  assert.equal(m1.host.V.kylar_altar_research, undefined);

  // Stage 2: Temple Scriptorium Altar -> recovers tape & letters -> returns to Temple Scriptorium
  const m2 = createDol05138MockHost();
  const res2 = m2.runner.launch(byId.get('dol-0.5.13.8:passage:temple-scriptorium-altar'), { mode: 'sandbox' });
  assert.equal(res2.ok, true, JSON.stringify(res2));
  assert.equal(m2.host.V.kylar_altar_research.includes('library'), true);
  m2.clickLink('Temple Scriptorium Altar 2');
  m2.clickLink('Temple Scriptorium Altar Letters');
  m2.clickLink('Temple Scriptorium Altar 3');
  m2.clickLink('Temple Scriptorium Altar 5');
  m2.clickLink('Temple Scriptorium Altar Silent');
  m2.clickLink('Temple Scriptorium');
  assert.equal(m2.host.V.kylar_altar_research.includes('temple'), true);
  assert.equal(m2.sandbox.exit().ok, true);
  assert.equal(m2.host.V.kylar_altar_research, undefined);

  // Stage 3: Manor Kylar Room -> Manor Tape Ask -> Manor Tape 1..6 -> Manor Hall -> Manor Parents Room
  const m3 = createDol05138MockHost();
  const res3 = m3.runner.launch(byId.get('dol-0.5.13.8:passage:manor-kylar-room'), { mode: 'sandbox' });
  assert.equal(res3.ok, true, JSON.stringify(res3));
  assert.equal(m3.getLinks().includes('Manor Tape Ask'), true);
  m3.clickLink('Manor Tape Ask');
  m3.clickLink('Manor Tape');
  m3.clickLink('Manor Tape Stay');
  m3.clickLink('Manor Tape 2');
  m3.clickLink('Manor Tape 3');
  m3.clickLink('Manor Tape 4');
  assert.equal(m3.host.V.feats.currentSave['Sancta Vexatio'], undefined, 'sandbox must suppress Sancta Vexatio feat');
  m3.clickLink('Manor Tape 5');
  m3.clickLink('Manor Tape Hand');
  m3.clickLink('Manor Tape Ask 2');
  m3.clickLink('Manor Tape 6');
  m3.clickLink('Manor Hall');
  m3.clickLink('Manor Parents Room');
  m3.clickLink('Manor Hall');
  assert.equal(m3.sandbox.exit().ok, true);
  assert.equal(m3.host.V.kylar_altar_research, undefined);
  assert.equal(m3.host.V.kylar_parents_trust, undefined);
  assert.equal(m3.host.C.npc.Kylar.init, 0);
  assert.equal(m3.host.State.passage, 'Bedroom');
});

test('Slice 3: Niki High-Street Flyers L2 recipes prepare kaiju costume/flags, pin all photo_high_events deterministically, suppress feats, and restore outfit/state on exit', () => {
  const events = loadCatalogEvents();
  const byId = new Map(events.map(e => [e.eventId, e]));

  const photoHighPoolIds = [
    'photo-high-1', 'photo-high-2', 'photo-high-3', 'photo-high-4', 'photo-high-5',
    'photo-high-6', 'photo-high-7', 'photo-high-8', 'photo-high-9', 'photo-high-10',
    'photo-rain-1', 'photo-snow-2',
    'photo-high-danger-1', 'photo-high-danger-2', 'photo-high-danger-3', 'photo-high-danger-4', 'photo-high-danger-5',
    'photo-high-forest', 'photo-high-park', 'photo-high-shopping-centre', 'photo-high-shop',
    'photo-high-bus-stop', 'photo-high-statue', 'photo-high-sea',
    'photo-high-model-1', 'photo-high-model-2', 'photo-high-model-3', 'photo-high-model-4', 'photo-high-model-5',
  ].map(slug => `dol-0.5.13.8:pool:photo-high-events:${slug}`);

  const flyerIds = [
    'dol-0.5.13.8:passage:photo',
    'dol-0.5.13.8:passage:photo-ask',
    'dol-0.5.13.8:passage:photo-high-start',
    'dol-0.5.13.8:pool:eventsstreet:streetphotohighcaught',
    ...photoHighPoolIds,
  ];
  for (const id of flyerIds) {
    const entry = byId.get(id);
    assert.ok(entry, `missing Niki Flyers L2 entry: ${id}`);
    assert.equal(entry.playabilityTier, 'L2', `${id} must be L2`);
  }
  assert.equal(byId.get('dol-0.5.13.8:passage:photo-ask').groupId, 'occupation:photography');

  // 1) Sandbox full playthrough: Photo Ask -> Photo High Start -> Kaiju Suit -> Flyers -> End -> Studio -> restore outfit & money
  const m1 = createDol05138MockHost();
  const res1 = m1.runner.launch(byId.get('dol-0.5.13.8:passage:photo-ask'), { mode: 'sandbox' });
  assert.equal(res1.ok, true, JSON.stringify(res1));
  assert.equal(m1.host.V.location, 'studio');
  assert.equal(m1.host.C.npc.Niki.init, 1);
  assert.equal(m1.getLinks().includes('Photo High Start'), true);

  m1.clickLink('Photo High Start');
  m1.clickLink('Photo High Suit');
  m1.clickLink('Photo High Suit 2');
  assert.equal(m1.host.V.worn.over_upper.name, 'kaiju costume');
  assert.equal(m1.host.V.worn.over_lower.name, 'kaiju bottoms');
  assert.equal(m1.host.V.worn.over_head.name, 'kaiju hood');

  m1.clickLink('Photo High Suit 3');
  m1.clickLink('Photo High Suit Start');
  m1.clickLink('Photo High Flyer');
  assert.equal(m1.executedPoolEvents.length, 1);
  assert.equal(m1.host.V.photo_flyers, 3);

  m1.host.V.photo_flyers = 260;
  m1.host.V.photo_timer = 0;
  m1.clickLink('Photo High End');
  assert.equal(m1.host.V.feats.currentSave['Stomping Down The Street'], undefined, 'sandbox must suppress Stomping Down The Street feat');
  assert.equal(m1.host.V.feats.currentSave['Hear Me Roar'], undefined, 'sandbox must suppress Hear Me Roar feat');
  m1.clickLink('Photo High End Studio');
  m1.clickLink('Photo');

  assert.equal(m1.sandbox.exit().ok, true);
  assert.equal(m1.host.V.worn.over_upper.name, 'naked');
  assert.equal(m1.host.V.worn.over_lower.name, 'naked');
  assert.equal(m1.host.V.worn.over_head.name, 'naked');
  assert.equal(m1.host.V.worn.upper.name, 't-shirt');
  assert.equal(m1.host.V.worn.lower.name, 'jeans');
  assert.equal(m1.host.V.photo, undefined);
  assert.equal(m1.host.V.photo_heat, undefined);
  assert.equal(m1.host.V.photo_timer, undefined);
  assert.equal(m1.host.V.photo_flyers, undefined);
  assert.equal(m1.host.V.photo_location, undefined);
  assert.equal(m1.host.V.location, 'home');
  assert.equal(m1.host.V.money, 500);
  assert.equal(m1.host.State.passage, 'Bedroom');

  // 2) Deterministic pool-pin coverage across conditional photo_high_events + streetPhotoHighCaught
  const pinCases = [
    'dol-0.5.13.8:pool:photo-high-events:photo-high-1',
    'dol-0.5.13.8:pool:photo-high-events:photo-rain-1',
    'dol-0.5.13.8:pool:photo-high-events:photo-snow-2',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-danger-1',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-danger-5',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-forest',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-park',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-shopping-centre',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-shop',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-bus-stop',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-statue',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-sea',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-model-1',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-model-5',
    'dol-0.5.13.8:pool:eventsstreet:streetphotohighcaught',
  ];
  for (const id of pinCases) {
    const entry = byId.get(id);
    const mock = createDol05138MockHost();
    const res = mock.runner.launch(entry, { mode: 'sandbox' });
    assert.equal(res.ok, true, `${id} pool-pin failed: ${JSON.stringify(res)}`);
    assert.equal(mock.executedPoolEvents.at(-1), entry.trigger.poolEventId);
    assert.equal(mock.host.V.eventPoolOverride, undefined);
    if (entry.trigger.pool === 'photo_high_events') {
      assert.equal(mock.host.V.worn.over_upper.name, 'kaiju costume', `${id} must equip kaiju costume`);
      assert.equal(mock.host.V.worn.over_lower.name, 'kaiju bottoms', `${id} must equip kaiju bottoms`);
      assert.equal(mock.host.V.worn.over_head.name, 'kaiju hood', `${id} must equip kaiju hood`);
    } else {
      assert.equal(mock.getLinks().includes('Street Photo High Alley'), true);
      mock.clickLink('Street Photo High Alley');
    }
    assert.equal(mock.sandbox.exit().ok, true);
    assert.equal(mock.host.V.worn.over_upper.name, 'naked');
    assert.equal(mock.host.V.weather, 'clear');
    assert.equal(mock.host.V.fame.model, 0);
    assert.equal(mock.host.V.photo, undefined);
    assert.equal(mock.host.V.photo_attention, undefined);
    assert.equal(mock.host.V.photo_high_caught, undefined);
  }

  // 3) Negative fail-closed guards: declined R2 confirmation & insufficient attention reject cleanly
  const mockNeg = createDol05138MockHost();
  const declinedDanger = mockNeg.runner.launch(byId.get('dol-0.5.13.8:pool:photo-high-events:photo-high-danger-5'), { mode: 'live' });
  assert.equal(declinedDanger.ok, false);
  assert.equal(declinedDanger.reason, 'confirmation-required');
  assert.equal(mockNeg.host.V.worn.over_upper.name, 'naked');

  const badDanger = structuredClone(byId.get('dol-0.5.13.8:pool:photo-high-events:photo-high-danger-5'));
  badDanger.setup.variables.photo_attention.shop = 0;
  const negRes = mockNeg.runner.launch(badDanger, { mode: 'sandbox' });
  assert.equal(negRes.ok, false);
  assert.equal(negRes.reason, 'launch-failed');
  assert.equal(negRes.detailReason, 'pool-pin-target-absent');
  assert.equal(mockNeg.sandbox.isActive(), false);
  assert.equal(mockNeg.host.V.worn.over_upper.name, 'naked');
  assert.equal(mockNeg.host.V.eventPoolOverride, undefined);
});

test('Slice 4: Catalog schema validation, unique eventIds, and CEStoryEventsTab facade filter/launch integration across T10 domains', () => {
  const events = loadCatalogEvents();
  const recipeJson = JSON.parse(fs.readFileSync(RECIPE_PATH, 'utf8'));

  // Validate full catalog schema & uniqueness
  const catalogCheck = schema.validateCatalog(events);
  assert.equal(catalogCheck.valid, true, JSON.stringify(catalogCheck.errors?.slice(0, 5)));
  const seenIds = new Set();
  for (const e of events) {
    assert.equal(seenIds.has(e.eventId), false, `duplicate eventId: ${e.eventId}`);
    seenIds.add(e.eventId);
  }

  // Verify every override and custom event declared in T10 recipe is L2 in the compiled catalog
  const byId = new Map(events.map(e => [e.eventId, e]));
  const declaredIds = [
    ...Object.keys(recipeJson.overrides || {}),
    ...(recipeJson.events || []).map(e => e.eventId),
  ];
  assert.ok(declaredIds.length >= 60);
  for (const id of declaredIds) {
    const compiled = byId.get(id);
    assert.ok(compiled, `declared T10 entry missing from compiled catalog: ${id}`);
    assert.equal(compiled.playabilityTier, 'L2', `${id} must compile as L2`);
  }

  // Wire catalog into CEStoryEventsTab facade and verify list() & sandbox launch across all 3 T10 groups
  const mock = createDol05138MockHost();
  delete require.cache[require.resolve('../scripts/CE_StoryCatalog.js')];
  mock.host.setup.CEStoryCatalog = require('../scripts/CE_StoryCatalog.js');
  const facade = tabMod.createBrowserFacade(mock.host);
  const listed = facade.list();
  const listedById = new Map(listed.map(item => [item.definition.eventId, item]));

  const l2ByGroup = {
    'encounter:street-thugs': listed.filter(item => item.definition.groupId === 'encounter:street-thugs' && item.definition.playabilityTier === 'L2'),
    'story:kylar-manor': listed.filter(item => item.definition.groupId === 'story:kylar-manor' && item.definition.playabilityTier === 'L2'),
    'occupation:photography': listed.filter(item => item.definition.groupId === 'occupation:photography' && item.definition.playabilityTier === 'L2'),
  };
  assert.ok(l2ByGroup['encounter:street-thugs'].length >= 16);
  assert.ok(l2ByGroup['story:kylar-manor'].length >= 15);
  assert.ok(l2ByGroup['occupation:photography'].length >= 32);

  for (const probeId of [
    'dol-0.5.13.8:passage:bus-seat',
    'dol-0.5.13.8:pool:eventsstreet:thugconfront',
    'dol-0.5.13.8:passage:school-library-altar',
    'dol-0.5.13.8:passage:manor-kylar-secret',
    'dol-0.5.13.8:passage:photo-ask',
    'dol-0.5.13.8:pool:photo-high-events:photo-high-danger-5',
  ]) {
    const inspected = listedById.get(probeId);
    assert.ok(inspected, `facade.list() missing ${probeId}`);
    assert.equal(inspected.definition.playabilityTier, 'L2');
    assert.equal(inspected.canLaunch, true, `${probeId} must be launchable in facade: ${JSON.stringify(inspected)}`);
    const res = facade.launch(probeId, { mode: 'sandbox' });
    assert.equal(res.ok, true, `facade.launch(${probeId}) failed: ${JSON.stringify(res)}`);
    assert.equal(mock.sandbox.exit().ok, true);
  }
  assert.equal(mock.host.State.passage, 'Bedroom');
});
