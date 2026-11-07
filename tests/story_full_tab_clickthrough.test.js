const test = require('node:test');
const assert = require('node:assert/strict');
const tab = require('../scripts/CE_StoryEventsTab.js');
const direct = require('../scripts/CE_StoryDirectEntryAdapter.js');

function browser() {
  const played=[];
  const existing=new Set([...tab.EVENT_DEFINITIONS.map(event=>event.storyStart), 'Mine Intro 2', 'Mine Explore', 'Barb Street', 'Mine Escape Maze']);
  const root={
    setup:{ CEStoryDirectEntry: direct },
    StartConfig:{version:'0.5.10.12'},
    Story:{has:title=>existing.has(title)},
    Engine:{play:title=>{played.push(title);return true;}},
    State:{variables:{mine:{hope:0,setup:{dust:0},tunnel:{}},NPCList:{}}},
    confirm:()=>true,
  };
  root.setup.CEStoryMineAdapter = {
    adapterFor: eventId => ({
      inspect: () => ({ ok: true, diagnostics: [], writes: [] }),
      launch: () => {
        const event = tab.EVENT_DEFINITIONS.find(row => row.eventId === eventId);
        const entryPassage = event.title === 'Mines' ? 'Mine Return' : event.storyStart;
        played.push(entryPassage);
        return { ok: true, storyStart: event.storyStart, entryPassage };
      },
    }),
  };
  root.setup.CEStoryW2MathsProject = {
    inspect: () => ({ ok: true, diagnostics: [], writes: [] }),
    launch: () => { played.push('School Library'); return { ok: true, storyStart: 'Maths Project Work', entryPassage: 'School Library' }; },
  };
  return {root,played};
}

test('real Story tab facade exposes all 453 direct-entry nodes',()=>{
  const {root}=browser();
  for(const event of tab.EVENT_DEFINITIONS.filter(item=>!item.directEntry)) {
    root.setup[event.adapterKey]={inspect:()=>({ok:true,diagnostics:[],writes:[]}),launch:()=>({ok:true,storyStart:event.storyStart})};
  }
  const facade=tab.createBrowserFacade(root);
  const listed=facade.list();
  assert.equal(listed.length,453);
  assert.equal(listed.every(item=>item.canLaunch),true);
  assert.equal(new Set(listed.map(item=>item.definition.seriesId)).size,99);
});

test('real Story tab click path enters every R0/R1 storyStart',()=>{
  const {root,played}=browser();
  const facade=tab.createBrowserFacade(root);
  const safe=tab.EVENT_DEFINITIONS.filter(event=>event.directEntry&&['R0','R1'].includes(event.riskLevel));
  for(const event of safe){
    const before=played.length;
    const result=facade.launch(event.eventId);
    assert.equal(result.ok,true,event.eventId);
    assert.deepEqual(played.slice(before),[result.entryPassage || event.storyStart],event.eventId);
  }
});

test('real Story tab click path confirms and enters every R2/R3 storyStart',()=>{
  const {root,played}=browser();
  let confirmations=0;
  root.confirm=()=>{confirmations+=1;return true;};
  const facade=tab.createBrowserFacade(root);
  const risky=tab.EVENT_DEFINITIONS.filter(event=>event.directEntry&&['R2','R3'].includes(event.riskLevel));
  for(const event of risky){
    const before=played.length;
    const result=facade.launch(event.eventId);
    assert.equal(result.ok,true,event.eventId);
    assert.deepEqual(played.slice(before),[result.entryPassage || event.storyStart],event.eventId);
  }
  assert.equal(confirmations,risky.length);
});

test('declined R2/R3 confirmation never navigates',()=>{
  const {root,played}=browser();
  root.confirm=()=>false;
  const facade=tab.createBrowserFacade(root);
  const event=tab.EVENT_DEFINITIONS.find(item=>item.riskLevel==='R3');
  assert.equal(facade.launch(event.eventId).reason,'confirmation-required');
  assert.deepEqual(played,[]);
});
