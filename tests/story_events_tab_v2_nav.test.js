const test = require('node:test');
const assert = require('node:assert/strict');

const tab = require('../scripts/CE_StoryEventsTab.js');
const schema = require('../scripts/CE_StoryRecipeSchema.js');

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.id = '';
    this.className = '';
    this.textContent = '';
    this.type = '';
    this.value = '';
    this.placeholder = '';
    this.selected = false;
    this.disabled = false;
    this.open = false;
    this.onclick = null;
    this.onchange = null;
    this.oninput = null;
    this.attributes = {};
    this.children = [];
    this.parentNode = null;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name)
      ? this.attributes[name]
      : null;
  }

  appendChild(child) {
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

  set innerHTML(value) {
    assert.equal(value, '');
    for (const child of this.children) child.parentNode = null;
    this.children = [];
  }
}

function createFakeDocument() {
  const body = new FakeElement('body');
  return {
    body,
    createElement: tag => new FakeElement(tag),
    getElementById: id => findAll(body, n => n.id === id)[0] || null,
  };
}

function findAll(node, predicate) {
  if (!node) return [];
  const out = predicate(node) ? [node] : [];
  for (const child of node.children || []) out.push(...findAll(child, predicate));
  return out;
}

function hasClass(node, cls) {
  return String(node?.className || '').split(/\s+/).includes(cls);
}

function collectText(node) {
  return findAll(node, () => true)
    .map(n => n.textContent)
    .filter(Boolean)
    .join('\n');
}

function sampleSevenFormCatalog() {
  return [
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:npc:whitney-pier',
      title: 'Fishing Pier Whitney Bet',
      titleZhCN: 'Whitney 码头钓鱼打赌',
      interactionForm: 'named-npc',
      groupId: 'npc:whitney',
      groupTitle: 'Whitney',
      groupTitleZhCN: 'Whitney',
      tags: ['chastity', 'fishing'],
      playabilityTier: 'L1',
      defaultMode: 'sandbox',
      riskLevel: 'R1',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Fishing Pier Whitney Arrive' },
      setup: { location: 'pier', npcs: ['Whitney'], chastity: { required: true } },
      allowCommit: true,
    },
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:street:thug-ambush',
      title: 'Thug Ambush',
      titleZhCN: 'Bailey 打手伏击',
      interactionForm: 'random-encounter',
      groupId: 'loc:street',
      groupTitle: 'Town Street',
      groupTitleZhCN: '城镇街道',
      tags: ['bailey-thugs'],
      playabilityTier: 'L1',
      defaultMode: 'sandbox',
      riskLevel: 'R2',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'pool-pin', pool: 'eventsstreet', poolEventId: 'thugAmbush' },
      setup: { location: 'domus' },
      allowCommit: true,
    },
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:story:kylar-tape',
      title: 'Manor Tape Investigation',
      titleZhCN: 'Kylar 庄园录像带调查',
      interactionForm: 'storyline',
      groupId: 'story:kylar-manor',
      groupTitle: 'Kylar Manor',
      groupTitleZhCN: 'Kylar 庄园线',
      tags: ['kylar'],
      playabilityTier: 'L1',
      defaultMode: 'live',
      riskLevel: 'R1',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Manor Tape' },
      setup: {},
      allowCommit: true,
    },
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.10.12:dance-studio:dancing-lesson',
      title: 'Dancing Lesson',
      titleZhCN: '舞蹈课',
      interactionForm: 'occupation-activity',
      groupId: 'occupation:dance-studio',
      groupTitle: 'Dance Studio',
      groupTitleZhCN: '舞蹈工作室',
      tags: [],
      playabilityTier: 'L2',
      defaultMode: 'live',
      riskLevel: 'R1',
      gameVersion: '0.5.10.12',
      trigger: { kind: 'chain', adapterKey: 'CEStoryB1DancingLesson', entryPassage: 'Dance Studio', storyStart: 'Dancing Lesson' },
      setup: {},
      allowCommit: true,
    },
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:state:ear-slime-obey',
      title: 'Ear Slime Sleep Command',
      titleZhCN: '耳史莱姆睡前指令',
      interactionForm: 'physiology-supernatural',
      groupId: 'state:ear-slime',
      groupTitle: 'Ear Slime',
      groupTitleZhCN: '耳史莱姆',
      tags: ['ear-slime'],
      playabilityTier: 'L1',
      defaultMode: 'sandbox',
      riskLevel: 'R1',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'widget', widget: 'setSlimeSleepEvents' },
      setup: {},
      allowCommit: false,
    },
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:festival:pumpkin-contest',
      title: 'Park Pumpkin Contest',
      titleZhCN: '万圣节南瓜大赛',
      interactionForm: 'time-weather-festival',
      groupId: 'festival:halloween',
      groupTitle: 'Halloween',
      groupTitleZhCN: '万圣节',
      tags: ['halloween', '贞操带'],
      playabilityTier: 'L1',
      defaultMode: 'live',
      riskLevel: 'R0',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Park Pumpkin Contest' },
      setup: {},
      allowCommit: true,
    },
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:ending:hopeless-cycle-s',
      title: 'Hopeless Cycle Ending S',
      titleZhCN: '绝望循环 S 结局',
      interactionForm: 'captivity-ending',
      groupId: 'ending:hopeless-cycle',
      groupTitle: 'Hopeless Cycle',
      groupTitleZhCN: '绝望循环',
      tags: ['ending'],
      playabilityTier: 'L1',
      defaultMode: 'sandbox',
      riskLevel: 'R3',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Hopeless Cycle Ending S' },
      setup: {},
      allowCommit: false,
    },
  ];
}

test('Slice 1: renders 3-level taxonomy across all 7 interaction forms with canonical badges, sandbox bar, and zero avoided terms', () => {
  const doc = createFakeDocument();
  const target = new FakeElement('div');
  const events = sampleSevenFormCatalog();
  let uiState = tab.normalizeUiState();
  let sandboxActive = true;
  let exitCalls = 0;

  const mockSandbox = {
    isActive: () => sandboxActive,
    getState: () => ({
      active: sandboxActive,
      eventId: 'dol-0.5.13.8:npc:whitney-pier',
      title: 'Whitney 码头钓鱼打赌',
      allowCommit: true,
    }),
    exit: () => {
      exitCalls += 1;
      sandboxActive = false;
      return { ok: true };
    },
    renderBar: () => null,
  };

  const deps = {
    events,
    gameVersion: '0.5.13.8',
    sandbox: mockSandbox,
    recipeRunner: {
      inspect: recipe => ({
        ok: true,
        recipe,
        mode: recipe.defaultMode,
        targetPassage: recipe.trigger.passage || recipe.trigger.pool || recipe.trigger.widget || 'Dance Studio',
        diagnostics: [],
        writes: [],
      }),
      launch: () => ({ ok: true }),
    },
    get uiState() { return uiState; },
    saveUiState: next => { uiState = next; },
  };

  assert.equal(tab.render(doc, target, deps), true);

  // Level 1: 7 canonical interaction form nav buttons with L2 / total counts
  const formTabs = findAll(target, n => hasClass(n, 'CE-story-form-tab'));
  const formIds = formTabs
    .map(n => n.getAttribute('data-interaction-form'))
    .filter(id => id && id !== 'all');
  assert.deepEqual(formIds, schema.INTERACTION_FORM_IDS);

  const occupationTab = formTabs.find(n => n.getAttribute('data-interaction-form') === 'occupation-activity');
  assert.match(occupationTab.textContent, /职业活动/);
  assert.match(occupationTab.textContent, /1\s*\/\s*1/);

  // Sandbox status banner rendered when CEStorySandbox is active
  const sandboxStatus = findAll(target, n => hasClass(n, 'CE-story-sandbox-status'));
  assert.equal(sandboxStatus.length, 1);
  assert.match(collectText(sandboxStatus[0]), /沙盒试玩中/);
  assert.match(collectText(sandboxStatus[0]), /Whitney 码头钓鱼打赌/);

  // Click Level 1 form tab -> Level 2 groups appear (collapsed initially)
  const namedNpcTab = formTabs.find(n => n.getAttribute('data-interaction-form') === 'named-npc');
  namedNpcTab.onclick();
  assert.equal(uiState.interactionForm, 'named-npc');

  const groupsAfterFormSelect = findAll(target, n => hasClass(n, 'CE-story-group'));
  assert.equal(groupsAfterFormSelect.length, 1);
  assert.equal(hasClass(groupsAfterFormSelect[0], 'CE-story-series'), false);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-series')).length, 0);
  assert.equal(groupsAfterFormSelect[0].open, false);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 0);

  // Expand Level 2 group -> Level 3 event entry card appears with canonical badges
  const groupSummary = findAll(groupsAfterFormSelect[0], n => hasClass(n, 'CE-story-group-summary'))[0];
  groupSummary.onclick();
  assert.deepEqual(uiState.expandedGroups, ['npc:whitney']);

  const cards = findAll(target, n => hasClass(n, 'CE-story-event'));
  assert.equal(cards.length, 1);
  const cardText = collectText(cards[0]);
  assert.match(cardText, /Whitney 码头钓鱼打赌/);
  assert.match(cardText, /L1/);
  assert.match(cardText, /沙盒试玩/);
  assert.match(cardText, /R1/);
  assert.match(cardText, /贞操带/);

  // Occupation L2 group shows L2 badge and 就地触发 mode badge
  findAll(target, n => hasClass(n, 'CE-story-form-tab') && n.getAttribute('data-interaction-form') === 'occupation-activity')[0].onclick();
  findAll(target, n => hasClass(n, 'CE-story-group-summary'))[0].onclick();
  const l2CardText = collectText(findAll(target, n => hasClass(n, 'CE-story-event'))[0]);
  assert.match(l2CardText, /L2/);
  assert.match(l2CardText, /就地触发/);

  // Sandbox exit button delegates to sandbox.exit() and removes banner on re-render
  const exitBtn = findAll(target, n => hasClass(n, 'CE-story-sandbox-exit-btn'))[0];
  exitBtn.onclick();
  assert.equal(exitCalls, 1);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-sandbox-status')).length, 0);

  // Zero avoided glossary terms in rendered UI text
  const fullRenderedText = collectText(target);
  for (const avoided of ['剧情大类', '系列分类', '剧情节点', '事件卡片', '适配器脚本', '实档模式', '预览模式', 'Scene Viewer', '适配成熟度', 'candidate', 'verified']) {
    assert.equal(fullRenderedText.includes(avoided), false, `avoided term rendered: ${avoided}`);
  }
});

function buildLargeSyntheticCatalog(groupsPerForm = 11, itemsPerGroup = 20) {
  const recipes = [];
  for (const form of schema.INTERACTION_FORMS) {
    for (let g = 0; g < groupsPerForm; g += 1) {
      const groupId = `${form.id}:group-${g}`;
      for (let i = 0; i < itemsPerGroup; i += 1) {
        recipes.push({
          schemaVersion: 2,
          eventId: `dol-0.5.13.8:${groupId}:entry-${i}`,
          title: `Synthetic ${form.id} ${g}-${i}`,
          titleZhCN: `合成事件 ${form.titleZhCN} ${g}-${i}`,
          interactionForm: form.id,
          groupId,
          groupTitle: `Group ${g}`,
          groupTitleZhCN: `${form.titleZhCN} 分组 ${g}`,
          tags: i % 15 === 0 ? ['chastity'] : ['synthetic'],
          playabilityTier: i === 0 && g === 0 ? 'L2' : 'L1',
          defaultMode: i % 3 === 0 ? 'sandbox' : 'live',
          riskLevel: ['R0', 'R1', 'R2', 'R3'][i % 4],
          gameVersion: '0.5.13.8',
          trigger: { kind: 'passage', passage: `Passage ${form.id} ${g} ${i}` },
          setup: {},
          allowCommit: true,
        });
      }
    }
  }
  return recipes; // 7 * 11 * 20 = 1540 recipes
}

test('Slice 2: lazy inspection triggers 0 inspect calls on 1,540-recipe initial render and form switching, and caps search slice', () => {
  const doc = createFakeDocument();
  const target = new FakeElement('div');
  const events = buildLargeSyntheticCatalog(11, 20);
  assert.equal(events.length, 1540);

  let inspectCalls = 0;
  const inspectedIds = [];
  let uiState = tab.normalizeUiState();

  const deps = {
    events,
    gameVersion: '0.5.13.8',
    recipeRunner: {
      inspect: recipe => {
        inspectCalls += 1;
        inspectedIds.push(recipe.eventId);
        return { ok: true, recipe, mode: recipe.defaultMode, targetPassage: recipe.trigger.passage, diagnostics: [], writes: [] };
      },
      launch: () => ({ ok: true }),
    },
    get uiState() { return uiState; },
    saveUiState: next => { uiState = next; },
  };

  const t0 = performance.now();
  assert.equal(tab.render(doc, target, deps), true);
  for (const form of schema.INTERACTION_FORMS) {
    const formBtn = findAll(target, n => hasClass(n, 'CE-story-form-tab') && n.getAttribute('data-interaction-form') === form.id)[0];
    formBtn.onclick();
  }
  const elapsedMs = performance.now() - t0;

  assert.equal(inspectCalls, 0, 'collapsed groups must trigger 0 inspect calls across initial render and all 7 form switches');
  assert.ok(elapsedMs < 1500, `expected fast lazy render + 7 switches, took ${elapsedMs}ms`);

  // Expanding a single Level 2 group (20 entries) inspects ONLY those 20 entries
  const firstGroupSummary = findAll(target, n => hasClass(n, 'CE-story-group-summary'))[0];
  firstGroupSummary.onclick();
  assert.equal(inspectCalls, 20);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 20);
  assert.equal(inspectedIds.every(id => id.startsWith('dol-0.5.13.8:captivity-ending:group-0:')), true);

  // Broad search matching > 50 entries inspects at most sliceLimit (50) and renders load-more button
  inspectCalls = 0;
  uiState = tab.normalizeUiState({ query: '合成事件', sliceLimit: 50 });
  assert.equal(tab.render(doc, target, deps), true);
  assert.ok(inspectCalls > 0 && inspectCalls <= 50, `expected capped inspection <= 50, got ${inspectCalls}`);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-load-more')).length, 1);

  // Exact group-boundary truncation (2 groups * 25 = 50 === sliceLimit out of 75 matched) still shows load-more
  const boundaryEvents = buildLargeSyntheticCatalog(1, 25).slice(0, 75);
  uiState = tab.normalizeUiState({ query: '合成事件', sliceLimit: 50 });
  assert.equal(tab.render(doc, target, { ...deps, events: boundaryEvents }), true);
  const loadMoreBtn = findAll(target, n => hasClass(n, 'CE-story-load-more'));
  assert.equal(loadMoreBtn.length, 1);
  loadMoreBtn[0].onclick();
  assert.equal(uiState.sliceLimit, 100);
});

test('Slice 3: global search and combinable filters work across data helpers and UI controls', () => {
  const events = sampleSevenFormCatalog();
  const items = events.map(def => ({ definition: def }));

  // Global search across titleZhCN, title, eventId, NPC/group labels, and passages/pools/widgets
  assert.deepEqual(tab.filterItems(items, { query: '南瓜大赛' }).map(x => x.definition.eventId), ['dol-0.5.13.8:festival:pumpkin-contest']);
  assert.deepEqual(tab.filterItems(items, { query: 'Manor Tape Investigation' }).map(x => x.definition.eventId), ['dol-0.5.13.8:story:kylar-tape']);
  assert.deepEqual(tab.filterItems(items, { query: 'dol-0.5.13.8:ending:hopeless-cycle-s' }).map(x => x.definition.eventId), ['dol-0.5.13.8:ending:hopeless-cycle-s']);
  assert.deepEqual(tab.filterItems(items, { query: 'Whitney' }).map(x => x.definition.eventId), ['dol-0.5.13.8:npc:whitney-pier']);
  assert.deepEqual(tab.filterItems(items, { query: 'eventsstreet' }).map(x => x.definition.eventId), ['dol-0.5.13.8:street:thug-ambush']);
  assert.deepEqual(tab.filterItems(items, { query: 'setSlimeSleepEvents' }).map(x => x.definition.eventId), ['dol-0.5.13.8:state:ear-slime-obey']);

  // Combinable filters: interactionForm + playabilityTier + mode + risk + chastity
  assert.deepEqual(
    tab.filterItems(items, { interactionForm: 'occupation-activity', playabilityTier: 'L2', mode: 'live', risk: 'R1' }).map(x => x.definition.eventId),
    ['dol-0.5.10.12:dance-studio:dancing-lesson'],
  );
  // Chastity quick-filter matches both tag:'chastity' and tag:'贞操带'
  assert.deepEqual(
    tab.filterItems(items, { tag: '贞操带' }).map(x => x.definition.eventId),
    ['dol-0.5.13.8:npc:whitney-pier', 'dol-0.5.13.8:festival:pumpkin-contest'],
  );
  // Combining chastity + mode + risk narrows down to single match
  assert.deepEqual(
    tab.filterItems(items, { chastityOnly: true, mode: 'sandbox', risk: 'R1' }).map(x => x.definition.eventId),
    ['dol-0.5.13.8:npc:whitney-pier'],
  );

  // Recent list preserves order and caps at RECENT_LIMIT = 10
  let recentState = tab.normalizeUiState();
  for (let i = 0; i < 12; i += 1) {
    recentState = tab.recordRecent(recentState, `evt-${i}`);
  }
  assert.equal(recentState.recent.length, 10);
  assert.equal(recentState.recent[0], 'evt-11');
  assert.equal(recentState.recent[9], 'evt-2');

  // UI controls drive combinable filters, favorites, and recent views interactively
  const doc = createFakeDocument();
  const target = new FakeElement('div');
  let uiState = tab.normalizeUiState();
  const deps = {
    events,
    gameVersion: '0.5.13.8',
    recipeRunner: {
      inspect: recipe => ({ ok: true, recipe, mode: recipe.defaultMode, targetPassage: 'P', diagnostics: [], writes: [] }),
      launch: () => ({ ok: true }),
    },
    get uiState() { return uiState; },
    saveUiState: next => { uiState = next; },
  };
  assert.equal(tab.render(doc, target, deps), true);

  // Toggle 贞操带 quick-filter button
  findAll(target, n => hasClass(n, 'CE-story-chastity-filter'))[0].onclick();
  assert.equal(uiState.chastityOnly, true);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 2);

  // Combine with mode select = 'live' -> narrows to Halloween contest
  const modeSelect = findAll(target, n => hasClass(n, 'CE-story-mode-filter'))[0];
  modeSelect.value = 'live';
  modeSelect.onchange();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 1);
  assert.match(collectText(findAll(target, n => hasClass(n, 'CE-story-event'))[0]), /万圣节南瓜大赛/);

  // Favorite it, clear chastity + mode filters, switch to favorites view
  findAll(target, n => hasClass(n, 'CE-story-favorite'))[0].onclick();
  assert.deepEqual(uiState.favorites, ['dol-0.5.13.8:festival:pumpkin-contest']);
  findAll(target, n => hasClass(n, 'CE-story-chastity-filter'))[0].onclick();
  const modeReset = findAll(target, n => hasClass(n, 'CE-story-mode-filter'))[0];
  modeReset.value = 'all';
  modeReset.onchange();
  const favBtn = findAll(target, n => hasClass(n, 'CE-story-view') && n.textContent === '收藏')[0];
  favBtn.onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 1);
  assert.match(collectText(findAll(target, n => hasClass(n, 'CE-story-event'))[0]), /万圣节南瓜大赛/);

  // Search box oninput + tier filter onchange
  findAll(target, n => hasClass(n, 'CE-story-view') && n.textContent === '全部')[0].onclick();
  const searchInput = findAll(target, n => hasClass(n, 'CE-story-search'))[0];
  searchInput.value = '舞蹈课';
  searchInput.oninput();
  const tierSelect = findAll(target, n => hasClass(n, 'CE-story-tier-filter'))[0];
  tierSelect.value = 'L2';
  tierSelect.onchange();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 1);
  assert.match(collectText(findAll(target, n => hasClass(n, 'CE-story-event'))[0]), /舞蹈课/);
});

test('Slice 4: migrates legacy V.CE_storyEventsUI favorites and recent items without data loss or stale v1 status lockout', () => {
  const catalogV2 = [
    ...sampleSevenFormCatalog(),
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:renamed:robin-cuddle',
      legacyEventIds: ['dol-0.5.10.12:robin:hug-cuddle'],
      title: 'Robin Hug Cuddle',
      titleZhCN: 'Robin 拥抱依偎',
      interactionForm: 'named-npc',
      groupId: 'npc:robin',
      groupTitleZhCN: 'Robin',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: 'live',
      riskLevel: 'R0',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Robin Hug Cuddle' },
      setup: {},
      allowCommit: true,
    },
  ];

  const legacyUi = {
    query: '',
    status: 'candidate',
    risk: 'all',
    importance: 'minor',
    view: 'favorites',
    favorites: [
      'dol-0.5.10.12:robin:hug-cuddle',
      'dol-0.5.10.12:dance-studio:dancing-lesson',
      'dol-0.5.10.12:custom:kept-history',
    ],
    recent: [
      'dol-0.5.10.12:dance-studio:dancing-lesson',
      'dol-0.5.10.12:robin:hug-cuddle',
      'dol-0.5.10.12:robin:hug-cuddle',
      'extra-1', 'extra-2', 'extra-3', 'extra-4', 'extra-5', 'extra-6', 'extra-7', 'extra-8', 'extra-9',
    ],
  };

  const migrated = tab.migrateUiState(legacyUi, catalogV2);
  assert.equal(migrated.uiVersion, 2);
  assert.equal(migrated.status, undefined);
  assert.equal(migrated.importance, undefined);
  assert.equal(migrated.playabilityTier, 'all');
  assert.deepEqual(migrated.favorites, [
    'dol-0.5.13.8:renamed:robin-cuddle',
    'dol-0.5.10.12:dance-studio:dancing-lesson',
    'dol-0.5.10.12:custom:kept-history',
  ]);
  assert.equal(migrated.recent.length, 10);
  assert.deepEqual(migrated.recent.slice(0, 2), [
    'dol-0.5.10.12:dance-studio:dancing-lesson',
    'dol-0.5.13.8:renamed:robin-cuddle',
  ]);

  // Legacy deprecated v1 status/importance keys are stripped without preserving stale filters
  const strippedLegacy = tab.migrateUiState({ status: 'verified', importance: 'minor', favorites: ['dol-0.5.10.12:dance-studio:dancing-lesson'] }, catalogV2);
  assert.equal(strippedLegacy.playabilityTier, 'all');
  assert.equal(strippedLegacy.status, undefined);
  assert.equal(strippedLegacy.importance, undefined);

  // Browser facade renders migrated favorites immediately without losing history
  const doc = createFakeDocument();
  const container = new FakeElement('div');
  container.id = 'CE_settingsDiv';
  doc.body.appendChild(container);
  const root = {
    document: doc,
    StartConfig: { version: '0.5.13.8' },
    Story: { has: () => true },
    Engine: { play: () => true },
    State: {
      variables: {
        CE_storyEventsUI: structuredClone(legacyUi),
      },
    },
    setup: {
      CEStoryCatalog: { EVENTS: catalogV2 },
      CEStoryRecipeSchema: schema,
      CEStoryRecipeRunner: {
        inspect: recipe => ({ ok: true, recipe, mode: recipe.defaultMode, targetPassage: 'P', diagnostics: [], writes: [] }),
        launch: () => ({ ok: true }),
      },
    },
  };

  const facade = tab.createBrowserFacade(root);
  assert.equal(facade.render(container), true);
  const renderedCards = findAll(container, n => hasClass(n, 'CE-story-event'));
  assert.equal(renderedCards.length, 2);
  const renderedText = collectText(container);
  assert.match(renderedText, /Robin 拥抱依偎/);
  assert.match(renderedText, /舞蹈课/);

  // Toggling a new favorite persists migrated history AND keeps unmatched custom history intact
  const viewAllBtn = findAll(container, n => hasClass(n, 'CE-story-view') && n.textContent === '全部')[0];
  viewAllBtn.onclick();
  assert.equal(root.State.variables.CE_storyEventsUI.favorites.includes('dol-0.5.10.12:custom:kept-history'), true);
  assert.equal(root.State.variables.CE_storyEventsUI.favorites.includes('dol-0.5.13.8:renamed:robin-cuddle'), true);
});

test('Slice 5: delegates v2 recipes to CEStoryRecipeRunner with per-entry mode toggle and keeps legacy adapter fallback intact', () => {
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  const doc = createFakeDocument();
  const container = new FakeElement('div');
  container.id = 'CE_settingsDiv';
  doc.body.appendChild(container);

  const played = [];
  const passages = new Set(['Bedroom', 'Manor Tape', 'Dance Studio', 'Dancing Lesson']);
  const variables = { passage: 'Bedroom', location: 'home', money: 300, timeStamp: 36000 };
  const temporary = {};
  const state = {
    active: { title: 'Bedroom' },
    get passage() { return state.active.title; },
    variables,
    temporary,
  };
  let confirmResult = false;
  let confirmCalls = 0;

  const root = {
    document: doc,
    StartConfig: { version: '0.5.13.8' },
    Story: { has: title => passages.has(title) },
    Engine: {
      play: title => {
        played.push(title);
        state.active.title = title;
        return true;
      },
    },
    State: state,
    V: variables,
    T: temporary,
    confirm: () => {
      confirmCalls += 1;
      return confirmResult;
    },
    setup: {
      CEStoryVersionPolicy: policy,
      CEStoryRecipeSchema: schema,
    },
  };
  root.SugarCube = { Story: root.Story, Engine: root.Engine, State: state };

  const sandbox = sandboxMod.createSandbox(root);
  const runner = runnerMod.createRunner(root, { sandbox });
  root.setup.CEStorySandbox = sandbox;
  root.setup.CEStoryRecipeRunner = runner;

  const v2Recipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:story:kylar-tape',
    title: 'Manor Tape Investigation',
    titleZhCN: 'Kylar 庄园录像带调查',
    interactionForm: 'storyline',
    groupId: 'story:kylar-manor',
    groupTitleZhCN: 'Kylar 庄园线',
    tags: ['kylar'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R2',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Manor Tape' },
    setup: { location: 'manor', variables: { kylarTapeWatched: 1 } },
    allowCommit: true,
  };
  root.setup.CEStoryCatalog = { EVENTS: [v2Recipe] };

  const facade = tab.createBrowserFacade(root);
  assert.equal(facade.render(container), true);

  // Expand storyline -> kylar-manor
  findAll(container, n => hasClass(n, 'CE-story-form-tab') && n.getAttribute('data-interaction-form') === 'storyline')[0].onclick();
  findAll(container, n => hasClass(n, 'CE-story-group-summary'))[0].onclick();

  // Launch in default sandbox mode -> enters sandbox, mutates inside sandbox, records recent, restores on exit
  const launchBtn = findAll(container, n => hasClass(n, 'CE-story-launch'))[0];
  assert.equal(launchBtn.disabled, false);
  const sandboxLaunch = launchBtn.onclick();
  assert.equal(sandboxLaunch.ok, true);
  assert.equal(sandboxLaunch.mode, 'sandbox');
  assert.equal(sandbox.isActive(), true);
  assert.equal(variables.kylarTapeWatched, 1);
  assert.equal(variables.location, 'manor');
  assert.deepEqual(variables.CE_storyEventsUI.recent, [v2Recipe.eventId]);
  assert.equal(findAll(container, n => hasClass(n, 'CE-story-sandbox-status')).length, 1);

  // Exit sandbox via in-tab button -> restores original state cleanly
  findAll(container, n => hasClass(n, 'CE-story-sandbox-exit-btn'))[0].onclick();
  assert.equal(sandbox.isActive(), false);
  assert.equal(variables.kylarTapeWatched, undefined);
  assert.equal(variables.location, 'home');

  // Toggle entry mode to 'live' -> persisted in entryModes & enforces R2 confirmRisk
  findAll(container, n => hasClass(n, 'CE-story-mode-toggle'))[0].onclick();
  assert.equal(variables.CE_storyEventsUI.entryModes[v2Recipe.eventId], 'live');
  assert.match(collectText(findAll(container, n => hasClass(n, 'CE-story-event'))[0]), /就地触发/);

  confirmResult = false;
  const declinedLive = findAll(container, n => hasClass(n, 'CE-story-launch'))[0].onclick();
  assert.equal(declinedLive.ok, false);
  assert.equal(declinedLive.reason, 'confirmation-required');
  assert.equal(confirmCalls, 1);
  assert.equal(variables.kylarTapeWatched, undefined);

  confirmResult = true;
  const acceptedLive = findAll(container, n => hasClass(n, 'CE-story-launch'))[0].onclick();
  assert.equal(acceptedLive.ok, true);
  assert.equal(acceptedLive.mode, 'live');
  assert.equal(sandbox.isActive(), false);
  assert.equal(variables.kylarTapeWatched, 1);

  // Legacy specialized adapter fallback when CEStoryRecipeRunner is absent
  let legacyB1Calls = 0;
  const b1Def = tab.EVENT_DEFINITIONS.find(e => e.eventId === 'dol-0.5.10.12:dance-studio:dancing-lesson');
  const legacyRoot = {
    StartConfig: { version: '0.5.10.12' },
    Story: { has: title => passages.has(title) },
    Engine: { play: title => { played.push(title); return true; } },
    setup: {
      CEStoryCatalog: { EVENTS: [b1Def] },
      CEStoryB1DancingLesson: {
        inspect: () => ({ ok: true, diagnostics: [], writes: [] }),
        launch: () => { legacyB1Calls += 1; return { ok: true, source: 'legacy-b1' }; },
      },
    },
    confirm: () => true,
  };
  const legacyFacade = tab.createBrowserFacade(legacyRoot);
  const b1Res = legacyFacade.launch('dol-0.5.10.12:dance-studio:dancing-lesson');
  assert.equal(b1Res.ok, true);
  assert.equal(b1Res.source, 'legacy-b1');
  assert.equal(legacyB1Calls, 1);
});

test('Slice 6 (#52): browser-mode CEStoryCatalog and CEStoryEventsTab defer :storyready / :passagedisplay mounting and read catalog lazily', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const ROOT = path.resolve(__dirname, '..');
  const catalogSource = fs.readFileSync(path.join(ROOT, 'scripts', 'CE_StoryCatalog.js'), 'utf8');
  const eventsTabSource = fs.readFileSync(path.join(ROOT, 'scripts', 'CE_StoryEventsTab.js'), 'utf8');
  const policySource = fs.readFileSync(path.join(ROOT, 'scripts', 'CE_StoryVersionPolicy.js'), 'utf8');
  const schemaSource = fs.readFileSync(path.join(ROOT, 'scripts', 'CE_StoryRecipeSchema.js'), 'utf8');
  const chastitySource = fs.readFileSync(path.join(ROOT, 'scripts', 'CE_StoryChastityOverride.js'), 'utf8');

  const createDelayedBrowserRoot = () => {
    const listeners = new Map();
    const doc = {
      body: new FakeElement('body'),
      createElement: tag => new FakeElement(tag),
      createDocumentFragment: () => new FakeElement('FRAGMENT'),
      getElementById: () => null,
    };
    const jQuery = target => {
      assert.equal(target, doc);
      return {
        off(event, handler) {
          if (!handler) {
            for (const key of [...listeners.keys()]) {
              if (key === event || key.startsWith(event + '.')) listeners.delete(key);
            }
          } else {
            listeners.set(event, (listeners.get(event) || []).filter(fn => fn !== handler));
          }
          return this;
        },
        on(event, handler) {
          const list = listeners.get(event) || [];
          list.push(handler);
          listeners.set(event, list);
          return this;
        },
      };
    };
    const root = {
      document: doc,
      jQuery,
      StartConfig: { version: '0.5.13.8' },
      State: { variables: {} },
      Story: { has: () => true },
      Engine: { play: () => true },
      Object,
      Array,
      Map,
      Set,
      WeakMap,
      Error,
      JSON,
      Math,
      Number,
      String,
      Boolean,
      console,
      emit(event, payload) {
        for (const [key, handlers] of [...listeners.entries()]) {
          if (key === event || key.startsWith(event + '.')) {
            for (const fn of [...handlers]) fn(payload);
          }
        }
      },
      listeners,
    };
    root.window = root;
    root.globalThis = root;
    return root;
  };

  // Scenario A: setup is undefined at eval, becomes available at :storyready, CE_TabManager becomes available at :passagedisplay
  const rootA = createDelayedBrowserRoot();
  const ctxA = vm.createContext(rootA);
  new vm.Script(policySource, { filename: 'scripts/CE_StoryVersionPolicy.js' }).runInContext(ctxA);
  new vm.Script(schemaSource, { filename: 'scripts/CE_StoryRecipeSchema.js' }).runInContext(ctxA);
  new vm.Script(chastitySource, { filename: 'scripts/CE_StoryChastityOverride.js' }).runInContext(ctxA);
  new vm.Script(catalogSource, { filename: 'scripts/CE_StoryCatalog.js' }).runInContext(ctxA);
  new vm.Script(eventsTabSource, { filename: 'scripts/CE_StoryEventsTab.js' }).runInContext(ctxA);

  assert.equal(rootA.setup, undefined);

  rootA.setup = {};
  rootA.setup.CEStoryVersionPolicy = rootA.setup.CEStoryVersionPolicy || require('../scripts/CE_StoryVersionPolicy.js');
  rootA.emit(':storyready');

  assert.ok(rootA.setup.CEStoryCatalog, 'CEStoryCatalog must mount on :storyready');
  assert.ok(Array.isArray(rootA.setup.CEStoryCatalog.EVENTS) && rootA.setup.CEStoryCatalog.EVENTS.length > 0);
  assert.ok(rootA.setup.CEStoryEvents, 'CEStoryEvents must mount on :storyready');
  assert.equal(rootA.setup.CEStoryEvents.list().length, rootA.setup.CEStoryCatalog.EVENTS.length);

  const container = new FakeElement('div');
  assert.equal(rootA.setup.CEStoryEvents.render(container), true);
  assert.ok(findAll(container, n => hasClass(n, 'CE-story-events')).length === 1);

  const tabs = [];
  rootA.CE_TabManager = {
    tabs,
    register(tabDef) {
      tabs.push(tabDef);
    },
  };
  rootA.emit(':passagedisplay');
  rootA.emit(':passagedisplay');
  assert.equal(tabs.filter(t => t.id === 'storyEvents').length, 1, 'CE_TabManager tab must mount lazily and remain idempotent');

  // Scenario B: non-extensible setup initially blocks mounting until replaced with extensible setup before :storyready
  const rootB = createDelayedBrowserRoot();
  rootB.setup = Object.preventExtensions({});
  const ctxB = vm.createContext(rootB);
  new vm.Script(catalogSource, { filename: 'scripts/CE_StoryCatalog.js' }).runInContext(ctxB);
  new vm.Script(eventsTabSource, { filename: 'scripts/CE_StoryEventsTab.js' }).runInContext(ctxB);
  rootB.setup = {};
  const tabsB = [];
  rootB.CE_TabManager = { tabs: tabsB, register(t) { tabsB.push(t); } };
  rootB.emit(':storyready');
  assert.ok(rootB.setup.CEStoryCatalog);
  assert.ok(rootB.setup.CEStoryEvents);
  assert.equal(tabsB.filter(t => t.id === 'storyEvents').length, 1);
});

test('Slice 7 (#57 AC2): entrySearchHaystack extracts object-form setup.npcs and setup.location tokens across all 313 NPC and 145 location entries without [object Object]', () => {
  const synthetic = [
    {
      schemaVersion: 2,
      eventId: 'test:obj-npc-secondary',
      title: 'Farm Birth',
      interactionForm: 'named-npc',
      groupId: 'npc:alex',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: 'sandbox',
      riskLevel: 'R1',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Farm Birth' },
      setup: { npcs: { Alex: { init: 1 }, Bailey: { init: 1 } } },
    },
    {
      schemaVersion: 2,
      eventId: 'test:obj-npc-slots',
      title: 'Slot Event',
      interactionForm: 'time-weather-festival',
      groupId: 'festival:pumpkin',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: 'live',
      riskLevel: 'R0',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Slot Event' },
      setup: { npcs: { '0': { name: 'Gwylan', type: 'human' }, '2': { nam: 'Kylar', description: 'pumpkin seller' } } },
    },
    {
      schemaVersion: 2,
      eventId: 'test:obj-npc-list',
      title: 'Fisher Event',
      interactionForm: 'occupation-activity',
      groupId: 'occupation:fishing',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: 'live',
      riskLevel: 'R0',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Fisher Event' },
      setup: { npcs: { NPCList: { '0': { name: 'Morgan', fullDescription: 'middle-aged fisher' } } } },
    },
    {
      schemaVersion: 2,
      eventId: 'test:obj-location',
      title: 'Hawk Hunt',
      interactionForm: 'random-encounter',
      groupId: 'loc:moor',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: 'sandbox',
      riskLevel: 'R1',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Hawk Hunt' },
      setup: { location: { location: 'moor', bus: 'fishingMoor', outside: 1, weather: 'clear' } },
    },
  ].map(def => ({ definition: def }));

  assert.deepEqual(tab.filterItems(synthetic, { query: 'Bailey' }).map(x => x.definition.eventId), ['test:obj-npc-secondary']);
  assert.deepEqual(tab.filterItems(synthetic, { query: 'Gwylan' }).map(x => x.definition.eventId), ['test:obj-npc-slots']);
  assert.deepEqual(tab.filterItems(synthetic, { query: 'pumpkin seller' }).map(x => x.definition.eventId), ['test:obj-npc-slots']);
  assert.deepEqual(tab.filterItems(synthetic, { query: 'Morgan' }).map(x => x.definition.eventId), ['test:obj-npc-list']);
  assert.deepEqual(tab.filterItems(synthetic, { query: 'middle-aged fisher' }).map(x => x.definition.eventId), ['test:obj-npc-list']);
  assert.deepEqual(tab.filterItems(synthetic, { query: 'fishingMoor' }).map(x => x.definition.eventId), ['test:obj-location']);
  assert.deepEqual(tab.filterItems(synthetic, { query: 'clear' }).map(x => x.definition.eventId), ['test:obj-location']);
  assert.deepEqual(tab.filterItems(synthetic, { query: '[object object]' }), []);

  // Verify against full shipped catalog (313 object NPCs, 145 object locations)
  const realItems = tab.EVENT_DEFINITIONS.map(def => ({ definition: def }));
  assert.deepEqual(tab.filterItems(realItems, { query: '[object object]' }), []);

  const objNpcDefs = tab.EVENT_DEFINITIONS.filter(e => e.setup?.npcs && !Array.isArray(e.setup.npcs) && typeof e.setup.npcs === 'object');
  const objLocDefs = tab.EVENT_DEFINITIONS.filter(e => e.setup?.location && typeof e.setup.location === 'object');
  assert.ok(objNpcDefs.length >= 313, `expected at least 313 object NPC defs, got ${objNpcDefs.length}`);
  assert.ok(objLocDefs.length >= 145, `expected at least 145 object location defs, got ${objLocDefs.length}`);

  const missedLocs = objLocDefs.filter(def => {
    const locToken = def.setup.location.bus || def.setup.location.location;
    const hits = tab.filterItems([{ definition: def }], { query: locToken });
    return hits.length !== 1;
  });
  assert.deepEqual(missedLocs.map(d => d.eventId), []);

  const missedNpcs = objNpcDefs.filter(def => {
    const tokens = [];
    for (const [k, v] of Object.entries(def.setup.npcs)) {
      if (k === 'NPCList' && v && typeof v === 'object') {
        for (const inner of Object.values(v)) {
          if (inner?.name) tokens.push(inner.name);
        }
      } else {
        if (!/^\d+$/.test(k)) tokens.push(k);
        if (v?.name) tokens.push(v.name);
        if (v?.nam) tokens.push(v.nam);
        if (v?.description) tokens.push(v.description);
      }
    }
    if (!tokens.length) return false;
    return !tokens.every(tok => tab.filterItems([{ definition: def }], { query: tok }).length === 1);
  });
  assert.deepEqual(missedNpcs.map(d => d.eventId), []);
});

test('Slice 8 (#57 AC3): auto-expanded forms and groups can be manually folded and unfolded via summary clicks', () => {
  const doc = createFakeDocument();
  const target = new FakeElement('div');
  const events = sampleSevenFormCatalog();
  let inspectCalls = 0;
  let uiState = tab.normalizeUiState();

  const deps = {
    events,
    gameVersion: '0.5.13.8',
    searchDebounceMs: 0,
    recipeRunner: {
      inspect: recipe => {
        inspectCalls += 1;
        return { ok: true, recipe, mode: recipe.defaultMode, targetPassage: 'P', diagnostics: [], writes: [] };
      },
      launch: () => ({ ok: true }),
    },
    get uiState() { return uiState; },
    saveUiState: next => { uiState = next; },
  };

  assert.equal(tab.render(doc, target, deps), true);

  // 1) Query auto-expands form + group
  const search = findAll(target, n => hasClass(n, 'CE-story-search'))[0];
  search.value = 'Whitney';
  search.oninput();

  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form'))[0].open, true);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-group'))[0].open, true);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 1);

  // Fold group manually
  inspectCalls = 0;
  findAll(target, n => hasClass(n, 'CE-story-group-summary'))[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form'))[0].open, true);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-group'))[0].open, false);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 0);
  assert.equal(inspectCalls, 0);

  // Unfold group manually
  findAll(target, n => hasClass(n, 'CE-story-group-summary'))[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-group'))[0].open, true);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 1);

  // Fold form manually
  inspectCalls = 0;
  findAll(target, n => hasClass(n, 'CE-story-form-summary'))[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form'))[0].open, false);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-group')).length, 0);
  assert.equal(inspectCalls, 0);

  // Unfold form manually
  findAll(target, n => hasClass(n, 'CE-story-form-summary'))[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form'))[0].open, true);

  // Clear search -> returns to collapsed idle view
  search.value = '';
  search.oninput();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form')).every(n => n.open === false), true);

  // 2) Small-view chastity filter auto-expands, allows manual fold, preserves fold across filter tweaks, resets when exited
  findAll(target, n => hasClass(n, 'CE-story-chastity-filter'))[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form')).every(n => n.open === true), true);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-group')).every(n => n.open === true), true);

  // Fold first form ('named-npc')
  const namedFormSummary = findAll(target, n => hasClass(n, 'CE-story-form-summary'))[0];
  namedFormSummary.onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form') && n.getAttribute('data-interaction-form') === 'named-npc')[0].open, false);

  // Changing mode filter to 'sandbox' keeps 'named-npc' folded while still in chastity auto-expand mode
  const modeSelect = findAll(target, n => hasClass(n, 'CE-story-mode-filter'))[0];
  modeSelect.value = 'sandbox';
  modeSelect.onchange();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form') && n.getAttribute('data-interaction-form') === 'named-npc')[0].open, false);

  // Exit chastity filter -> reset mode -> re-enable chastity filter -> auto-expands freshly
  findAll(target, n => hasClass(n, 'CE-story-chastity-filter'))[0].onclick();
  const modeSelectAfter = findAll(target, n => hasClass(n, 'CE-story-mode-filter'))[0];
  modeSelectAfter.value = 'all';
  modeSelectAfter.onchange();
  findAll(target, n => hasClass(n, 'CE-story-chastity-filter'))[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form') && n.getAttribute('data-interaction-form') === 'named-npc')[0].open, true);

  // 3) Selecting a specific form tab also allows manual fold & unfold via formSummary
  findAll(target, n => hasClass(n, 'CE-story-chastity-filter'))[0].onclick();
  findAll(target, n => hasClass(n, 'CE-story-form-tab') && n.getAttribute('data-interaction-form') === 'named-npc')[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form'))[0].open, true);
  findAll(target, n => hasClass(n, 'CE-story-form-summary'))[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form'))[0].open, false);
  findAll(target, n => hasClass(n, 'CE-story-form-summary'))[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-form'))[0].open, true);
});

test('Slice 9 (#57 AC1): search input stays persistently mounted outside results container with IME composition, debounce, and haystack cache', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  const doc = createFakeDocument();
  const target = new FakeElement('div');
  const deepFreeze = val => {
    if (!val || typeof val !== 'object' || Object.isFrozen(val)) return val;
    for (const v of Object.values(val)) deepFreeze(v);
    return Object.freeze(val);
  };
  const events = sampleSevenFormCatalog().map(e => deepFreeze(structuredClone(e)));

  let resolveTargetCalls = 0;
  const spySchema = {
    ...schema,
    resolveTriggerTarget(entry) {
      resolveTargetCalls += 1;
      return schema.resolveTriggerTarget(entry);
    },
  };

  let uiState = tab.normalizeUiState();
  let saveCount = 0;
  const deps = {
    events,
    gameVersion: '0.5.13.8',
    recipeSchema: spySchema,
    recipeRunner: {
      inspect: recipe => ({ ok: true, recipe, mode: recipe.defaultMode, targetPassage: 'P', diagnostics: [], writes: [] }),
      launch: () => ({ ok: true }),
    },
    get uiState() { return uiState; },
    saveUiState: next => {
      saveCount += 1;
      uiState = next;
    },
  };

  assert.equal(tab.render(doc, target, deps), true);

  const searchInput = findAll(target, n => hasClass(n, 'CE-story-search'))[0];
  const resultsEl = findAll(target, n => hasClass(n, 'CE-story-results'))[0];
  assert.ok(searchInput, 'CE-story-search must exist');
  assert.ok(resultsEl, 'CE-story-results dynamic container must exist');
  assert.equal(findAll(resultsEl, n => n === searchInput).length, 0, 'search input must live outside dynamic results container');

  // 1) IME composition: intermediate pinyin inputs do not trigger search or replace input DOM node
  searchInput.oncompositionstart({ type: 'compositionstart' });
  searchInput.value = 'n';
  searchInput.oninput({ type: 'input', isComposing: true });
  searchInput.value = 'nan';
  searchInput.oninput({ type: 'input', isComposing: true });
  t.mock.timers.tick(500);
  assert.equal(uiState.query, '');
  assert.equal(saveCount, 0);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-search'))[0], searchInput);

  // Composition end commits immediately with Chinese text while preserving the exact input node
  searchInput.value = '南瓜大赛';
  searchInput.oncompositionend({ type: 'compositionend' });
  assert.equal(uiState.query, '南瓜大赛');
  assert.equal(saveCount, 1);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-search'))[0], searchInput);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 1);
  assert.match(collectText(findAll(target, n => hasClass(n, 'CE-story-event'))[0]), /万圣节南瓜大赛/);

  // 2) Debounce coalesces rapid non-IME keystrokes and preserves input element across results redraw & filter clicks
  saveCount = 0;
  searchInput.value = 'Whit';
  searchInput.oninput({ type: 'input' });
  t.mock.timers.tick(40);
  assert.equal(saveCount, 0, 'rapid keystroke must debounce before firing');

  searchInput.value = 'Whitn';
  searchInput.oninput({ type: 'input' });
  t.mock.timers.tick(40);
  assert.equal(saveCount, 0);

  searchInput.value = 'Whitney';
  searchInput.oninput({ type: 'input' });
  assert.equal(saveCount, 0);

  t.mock.timers.tick(300);
  assert.equal(saveCount, 1, 'debounced keystrokes coalesce into one render');
  assert.equal(uiState.query, 'Whitney');
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-search'))[0], searchInput);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-event')).length, 1);
  assert.match(collectText(findAll(target, n => hasClass(n, 'CE-story-event'))[0]), /Whitney 码头钓鱼打赌/);

  // Toggling favorite or re-rendering target externally still preserves the mounted searchInput
  findAll(target, n => hasClass(n, 'CE-story-favorite'))[0].onclick();
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-search'))[0], searchInput);
  assert.equal(tab.render(doc, target, deps), true);
  assert.equal(findAll(target, n => hasClass(n, 'CE-story-search'))[0], searchInput);

  // 3) Search haystack cache avoids recomputing haystacks across repeated searches on frozen items
  const freshFrozen = sampleSevenFormCatalog().map(e => deepFreeze(structuredClone(e)));
  const wrappedItems = freshFrozen.map(def => ({ definition: def }));
  resolveTargetCalls = 0;
  assert.equal(tab.filterItems(wrappedItems, { query: 'whit' }, { recipeSchema: spySchema }).length, 1);
  const firstSearchCalls = resolveTargetCalls;
  assert.equal(firstSearchCalls, freshFrozen.length);
  assert.equal(tab.filterItems(wrappedItems, { query: 'whitn' }, { recipeSchema: spySchema }).length, 1);
  assert.equal(tab.filterItems(wrappedItems, { query: 'whitney' }, { recipeSchema: spySchema }).length, 1);
  assert.equal(resolveTargetCalls, firstSearchCalls, 'cached frozen haystacks must not recompute on subsequent queries');
});

test('Slice 10 (#57 AC4): sandbox exit preserves favorites, recent, and entryModes written during Scene Sandbox while atomically restoring game state', () => {
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  const doc = createFakeDocument();
  const container = new FakeElement('div');
  container.id = 'CE_settingsDiv';
  doc.body.appendChild(container);

  const passages = new Set(['Bedroom', 'Manor Tape', 'Pier Bet']);
  let history = [
    { title: 'Town', variables: { passage: 'Town', location: 'town', money: 250 } },
    {
      title: 'Bedroom',
      variables: {
        passage: 'Bedroom',
        location: 'home',
        money: 300,
        timeStamp: 36000,
        CE_storyEventsUI: tab.normalizeUiState({
          favorites: ['dol-0.5.13.8:npc:whitney-pier'],
          recent: ['dol-0.5.13.8:npc:whitney-pier'],
        }),
      },
    },
  ];
  let activeIdx = 1;
  let variables = sandboxMod.cloneValue(history[activeIdx].variables);
  const temporary = {};
  const state = {
    get active() { return history[activeIdx]; },
    get passage() { return state.active?.title; },
    get variables() { return variables; },
    get temporary() { return temporary; },
    get history() { return history; },
    get activeIndex() { return activeIdx; },
    turns: 2,
    marshalForSave: () => ({ index: activeIdx, history: sandboxMod.cloneValue(history), expired: [], turns: state.turns }),
    unmarshalForSave: saved => {
      history = sandboxMod.cloneValue(saved.history);
      activeIdx = saved.index;
      state.turns = saved.turns;
      variables = sandboxMod.cloneValue(history[activeIdx].variables);
    },
  };

  const root = {
    document: doc,
    StartConfig: { version: '0.5.13.8' },
    Story: { has: title => passages.has(title) },
    Engine: {
      play(title) {
        variables.passage = title;
        history.splice(activeIdx + 1);
        history.push({ title, variables: sandboxMod.cloneValue(variables) });
        activeIdx = history.length - 1;
        state.turns += 1;
        return true;
      },
      show: () => true,
    },
    State: state,
    setup: {
      CEStoryVersionPolicy: policy,
      CEStoryRecipeSchema: schema,
    },
  };
  Object.defineProperty(root, 'V', { get: () => state.variables, enumerable: true });
  Object.defineProperty(root, 'T', { get: () => state.temporary, enumerable: true });
  root.SugarCube = { Story: root.Story, Engine: root.Engine, State: state };

  const sandbox = sandboxMod.createSandbox(root);
  const runner = runnerMod.createRunner(root, { sandbox });
  root.setup.CEStorySandbox = sandbox;
  root.setup.CEStoryRecipeRunner = runner;

  const events = [
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:story:kylar-tape',
      title: 'Manor Tape',
      titleZhCN: 'Kylar 庄园录像带',
      interactionForm: 'storyline',
      groupId: 'story:kylar-manor',
      groupTitleZhCN: 'Kylar 庄园线',
      tags: ['kylar'],
      playabilityTier: 'L1',
      defaultMode: 'sandbox',
      riskLevel: 'R2',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Manor Tape' },
      setup: { location: 'manor', variables: { kylarTapeWatched: 1, money: 9999 } },
      allowCommit: true,
    },
    {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:npc:whitney-pier',
      title: 'Pier Bet',
      titleZhCN: 'Whitney 码头打赌',
      interactionForm: 'named-npc',
      groupId: 'npc:whitney',
      groupTitleZhCN: 'Whitney',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: 'sandbox',
      riskLevel: 'R1',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Pier Bet' },
      setup: { location: 'pier' },
      allowCommit: true,
    },
  ];
  root.setup.CEStoryCatalog = { EVENTS: events };

  const facade = tab.createBrowserFacade(root);
  assert.equal(facade.render(container), true);

  // Expand storyline -> kylar-manor and launch in sandbox mode
  findAll(container, n => hasClass(n, 'CE-story-form-tab') && n.getAttribute('data-interaction-form') === 'storyline')[0].onclick();
  findAll(container, n => hasClass(n, 'CE-story-group-summary'))[0].onclick();
  const launchRes = findAll(container, n => hasClass(n, 'CE-story-launch'))[0].onclick();
  assert.equal(launchRes.ok, true);
  assert.equal(sandbox.isActive(), true);
  assert.equal(root.V.location, 'manor');
  assert.equal(root.V.money, 9999);
  assert.equal(root.V.kylarTapeWatched, 1);

  // Toggle favorite & entryMode while sandbox is active
  findAll(container, n => hasClass(n, 'CE-story-favorite'))[0].onclick();
  findAll(container, n => hasClass(n, 'CE-story-mode-toggle'))[0].onclick();
  assert.deepEqual(root.V.CE_storyEventsUI.favorites, [
    'dol-0.5.13.8:story:kylar-tape',
    'dol-0.5.13.8:npc:whitney-pier',
  ]);
  assert.deepEqual(root.V.CE_storyEventsUI.recent, [
    'dol-0.5.13.8:story:kylar-tape',
    'dol-0.5.13.8:npc:whitney-pier',
  ]);
  assert.equal(root.V.CE_storyEventsUI.entryModes['dol-0.5.13.8:story:kylar-tape'], 'live');

  // Exit via floating sandbox bar button -> restores gameplay variables & history, but preserves recent/favorites/entryModes
  const floatingExitBtn = doc.getElementById('CE-story-sandbox-bar')
    ? findAll(doc.getElementById('CE-story-sandbox-bar'), n => hasClass(n, 'CE-story-sandbox-exit'))[0]
    : null;
  assert.ok(floatingExitBtn, 'floating sandbox bar exit button must exist');
  floatingExitBtn.onclick();

  assert.equal(sandbox.isActive(), false);
  assert.equal(root.V.location, 'home');
  assert.equal(root.V.money, 300);
  assert.equal(root.V.kylarTapeWatched, undefined);
  assert.deepEqual(root.State.history.map(m => m.title), ['Town', 'Bedroom']);

  assert.deepEqual(root.V.CE_storyEventsUI.favorites, [
    'dol-0.5.13.8:story:kylar-tape',
    'dol-0.5.13.8:npc:whitney-pier',
  ]);
  assert.deepEqual(root.V.CE_storyEventsUI.recent, [
    'dol-0.5.13.8:story:kylar-tape',
    'dol-0.5.13.8:npc:whitney-pier',
  ]);
  assert.equal(root.V.CE_storyEventsUI.entryModes['dol-0.5.13.8:story:kylar-tape'], 'live');

  // Re-rendering tab shows preserved recent & favorites in UI
  assert.equal(facade.render(container), true);
  findAll(container, n => hasClass(n, 'CE-story-view') && n.textContent === '最近')[0].onclick();
  const recentTitles = findAll(container, n => hasClass(n, 'CE-story-entry-title')).map(n => n.textContent);
  assert.equal(recentTitles.some(t => t.includes('Kylar 庄园录像带')), true);
});

test('Slice 10 (#58 Objective 5): glossary alignment drops deprecated v1 filter/progress APIs and aligns confirmation prompts', () => {
  const catalog = require('../scripts/CE_StoryCatalog.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const chastityMod = require('../scripts/CE_StoryChastityOverride.js');

  assert.deepEqual(Object.keys(catalog.counts()).sort(), ['L1', 'L2', 'chastity', 'live', 'sandbox', 'total']);
  assert.equal('candidate' in catalog.counts(), false);
  assert.equal('verified' in catalog.counts(), false);
  assert.equal(catalog.seriesProgress, undefined);
  assert.equal(tab.seriesProgress, undefined);
  assert.equal(tab.enabledItems, undefined);
  assert.equal(tab.groupBySeries, undefined);

  const normalized = tab.normalizeUiState({ status: 'verified', importance: 'major', candidate: true });
  assert.equal('status' in normalized, false);
  assert.equal('importance' in normalized, false);
  assert.equal(normalized.playabilityTier, 'all');

  const prompts = [];
  const doc = createFakeDocument();
  const root = {
    document: doc,
    StartConfig: { version: '0.5.13.8' },
    Story: { has: () => true, get: () => ({ text: '' }) },
    Engine: { play: () => true },
    State: {
      passage: 'Town',
      variables: {
        location: 'town',
        worn: { genitals: { name: 'naked', type: ['naked'] } },
        wardrobe: { genitals: [{ name: 'gold chastity belt', type: ['chastity'], origin: 'temple' }] },
      },
      temporary: {},
      history: [{ title: 'Town', variables: { location: 'town' } }],
    },
    confirm(msg) {
      prompts.push(msg);
      return false;
    },
    setup: {
      CEStoryCatalog: { EVENTS: [] },
      CEStoryRecipeSchema: schema,
      CEStoryVersionPolicy: require('../scripts/CE_StoryVersionPolicy.js'),
      CEStorySandbox: require('../scripts/CE_StorySandbox.js'),
      CEStoryPoolPin: require('../scripts/CE_StoryPoolPin.js'),
      CEStoryWidgetTrigger: require('../scripts/CE_StoryWidgetTrigger.js'),
      CEStoryChastityOverride: chastityMod,
      CEStoryEvents: tab,
    },
  };
  const r2Recipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:confirm-glossary',
    title: 'Confirm Glossary',
    titleZhCN: '术语对齐测试入口',
    interactionForm: 'storyline',
    groupId: 'story:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R2',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Town' },
    setup: { location: 'manor', variables: { money: 100 } },
    allowCommit: true,
  };
  const chastityRecipe = {
    ...r2Recipe,
    eventId: 'dol-0.5.13.8:test:chastity-glossary',
    riskLevel: 'R1',
    tags: ['chastity'],
    setup: { chastity: { required: true, slot: 'genitals', itemType: 'chastity' } },
  };
  const runner = runnerMod.createRunner(root);
  root.setup.CEStoryRecipeRunner = runner;
  root.setup.CEStoryCatalog = { EVENTS: [r2Recipe, chastityRecipe] };

  const facade = tab.createBrowserFacade(root);
  assert.equal(facade.launch(r2Recipe.eventId, { mode: 'live' }).reason, 'confirmation-required');
  assert.equal(facade.launch(chastityRecipe.eventId, { mode: 'live' }).reason, 'chastity-confirmation-required');
  assert.equal(runner.launch(r2Recipe, { mode: 'live' }).reason, 'confirmation-required');

  const chPrep = chastityMod.createPreLaunchHook({ host: root })(chastityRecipe, { host: root, mode: 'live', options: {} });
  assert.equal(chPrep.ok, false);
  assert.equal(chPrep.reason, 'chastity-confirmation-required');

  assert.equal(prompts.length, 4);
  assert.match(prompts[0], /事件入口/);
  assert.match(prompts[0], /就地触发/);
  assert.match(prompts[1], /事件入口/);
  assert.match(prompts[1], /贞操带优先覆盖/);
  assert.match(prompts[1], /就地触发/);
  assert.match(prompts[2], /事件入口/);
  assert.match(prompts[2], /就地触发/);
  assert.match(prompts[3], /事件入口/);
  assert.match(prompts[3], /贞操带优先覆盖/);
  assert.match(prompts[3], /就地触发/);

  const avoided = ['事件配置', '跳过此前置条件', '剧情大类', '系列分类', '剧情节点', '事件卡片', '适配器脚本', '实档模式', '普通启动', '直接跳转', '预览模式', '回放模式', 'Scene Viewer', '强制随机', '池劫持', '强行抽取', '贞操带白名单', '贞操带补丁', '适配成熟度', 'candidate', 'verified'];
  for (const prompt of prompts) {
    assert.equal(prompt.includes('剧情。确认'), false, `unexpected non-canonical phrasing in prompt: ${prompt}`);
    for (const term of avoided) {
      assert.equal(prompt.includes(term), false, `avoided glossary term "${term}" in prompt: ${prompt}`);
    }
  }
});
