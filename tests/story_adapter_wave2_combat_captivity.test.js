const test = require('node:test');
const assert = require('node:assert/strict');
const adapter = require('../scripts/CE_StoryAdapter_Wave2_CombatCaptivity.js');
const combat = require('../scripts/CE_StoryCombatAdapter.js');

function host() {
  let combatState = { combat: 0, enemyno: 0, enemytype: '', enemyanger: 0, enemytrust: 0, enemylove: 0, combatTEMP: {} };
  let npcList = [{ name: 'Robin', trust: 10 }];
  let overlay = { active: false, mode: null };
  let captivity = { captured: 0, captor: null };
  return {
    readCombatState: () => structuredClone(combatState),
    readNPCList: () => structuredClone(npcList),
    readOverlayState: () => ({ ...overlay }), readCaptivityState: () => ({ ...captivity }),
    initializeCombat: config => { combatState.combat = 1; combatState.enemytype = config.enemytype; combatState.enemyno = config.enemyno; },
    restoreCombatState: snapshot => { combatState = structuredClone(snapshot); },
    restoreNPCList: snapshot => { npcList = structuredClone(snapshot); },
    cleanupCombat: () => { combatState.combat = 0; combatState.enemyno = 0; combatState.enemytype = ''; },
    cleanupOverlay: () => { overlay = { active: false, mode: null }; },
    restoreCaptivityState: snapshot => { captivity = { ...snapshot }; },
    state: () => ({ combatState, npcList, overlay, captivity }),
  };
}

test('Wave 2 exposes the two condition-planned node contracts', () => {
  assert.equal(adapter.node('docks').storyStart, 'Docks Start');
  assert.equal(adapter.node('brothel').storyStart, 'Brothel Raid');
  assert.equal(adapter.inspect('docks', { robindebtevent: 1, docksrobinintro: 0, robinmissing: 'docks' }).ok, true);
  assert.equal(adapter.inspect('brothel', { brothel_escortjob: {}, brothelshowdata: { intro: true } }).ok, true);
});

test('Wave 2 fails closed when source gates are incomplete', () => {
  assert.equal(adapter.inspect('docks', {}).ok, false);
  assert.equal(adapter.inspect('brothel', { brothel_escortjob: {} }).ok, false);
});

test('Docks transaction initializes only native combat and compensates atomically', () => {
  const value = host();
  const tx = adapter.createTransaction('docks', value);
  assert.equal(tx.ok, true);
  const before = structuredClone(value.state().combatState);
  tx.apply();
  assert.equal(value.state().combatState.enemytype, 'kidnapper');
  value.state().combatState.enemyanger = 99;
  tx.compensate();
  assert.deepEqual(value.state().combatState, before);
});

test('Brothel transaction does not invent a capture or raid result', () => {
  const value = host();
  const tx = adapter.createTransaction('brothel', value);
  assert.equal(tx.ok, true);
  tx.apply();
  assert.equal(value.state().captivity.captured, 0);
  tx.compensate();
  assert.equal(value.state().combatState.combat, 0);
});

test('transaction remains fail-closed without the approved combat adapter', () => {
  assert.equal(adapter.createTransaction('docks', {}).ok, false);
  assert.equal(typeof combat.createTransaction, 'function');
});
