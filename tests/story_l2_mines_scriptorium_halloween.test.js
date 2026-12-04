const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const RECIPE_PATH = path.join(ROOT, 'data', 'story', '0.5.13.8', 'recipes', 'l2-mines-scriptorium-halloween.json');

const schema = require('../scripts/CE_StoryRecipeSchema.js');
const policy = require('../scripts/CE_StoryVersionPolicy.js');
const sandboxMod = require('../scripts/CE_StorySandbox.js');
const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');
const chastityMod = require('../scripts/CE_StoryChastityOverride.js');
const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
const direct = require('../scripts/CE_StoryDirectEntryAdapter.js');
const tab = require('../scripts/CE_StoryEventsTab.js');

function loadCatalogEvents() {
  delete require.cache[require.resolve('../scripts/CE_StoryCatalog.js')];
  return require('../scripts/CE_StoryCatalog.js').EVENTS;
}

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
    if (selector === '.passage') {
      return findAll(this, node => String(node.className || '').split(/\s+/).includes('passage'))[0] || null;
    }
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

function createMinePassages() {
  return {
    Bedroom: { render: () => ({ text: 'Bedroom', links: [] }) },
    'Barb Street': { render: () => ({ text: 'Barb Street', links: [] }) },
    'Residential Drain': { render: () => ({ text: 'Residential Drain', links: [] }) },
    Mine: {
      render: ({ V }) => ({
        text: "You're in the mines.",
        links: [
          { label: 'Explore (0:30)', target: 'Mine Explore' },
          { label: 'Leave', target: 'Barb Street', action: () => { V.outside = 1; } },
        ],
      }),
    },
    'Mine Job Mining Intro': {
      render: ({ V }) => {
        if (!V.NPCList[0]) throw new Error('missing NPCList[0]');
        return {
          text: 'Mining intro',
          links: [{ label: 'Next', target: 'Mine Job Mining' }],
        };
      },
    },
    'Mine Job Mining': {
      render: ({ V, Time }) => {
        if (Time.hour <= 5 || Time.hour >= 21) {
          return { text: 'Day over', links: [{ label: 'Next', target: 'Mine Job Mining End' }] };
        }
        if (V.mine.hope >= 20 && V.mine.song !== 1) {
          return {
            text: 'Slave song begins',
            links: [{ label: 'Join in', target: 'Mine Job Mining Song', action: () => { V.mine.song = 1; V.mine.hope = Math.min(50, V.mine.hope + 3); } }],
          };
        }
        if (V.mine.job.mining.shackle === undefined) throw new Error('missing shackle');
        const links = [
          { label: 'Focus on mining (1:00)', target: 'Mine Job Mining Event', action: () => { V.phase = 0; V.prof.pickaxe = Math.min(1000, (V.prof.pickaxe || 0) + 1); } },
          { label: 'Damage your shackles (1:00)', target: 'Mine Job Mining Event', action: () => { V.phase = 2; V.mine.job.mining.shackle -= 1; } },
        ];
        if (V.mine.favor.mining === 1) {
          links.push({ label: 'Ask for a distraction', target: 'Mine Job Mining Distraction' });
        }
        return { text: `Shackles: ${V.mine.job.mining.shackle}`, links };
      },
    },
    'Mine Job Mining Song': {
      render: ({ V }) => ({
        text: 'Everyone sings',
        links: [{ label: 'Next', target: 'Mine Job Mining', action: () => { V.mine.song = 1; } }],
      }),
    },
    'Mine Job Mining Distraction': {
      render: () => ({
        text: 'Choose distraction day',
        links: [{ label: 'Tomorrow', target: 'Mine Job Mining Distraction Set', action: () => { /* phase 1 */ } }],
      }),
    },
    'Mine Job Mining Distraction Set': {
      render: ({ V }) => {
        V.mine.distraction.mining = 0;
        delete V.mine.favor.mining;
        return { text: 'Distraction scheduled', links: [{ label: 'Next', target: 'Mine Job Mining' }] };
      },
    },
    'Mine Job Mining Event': {
      pool: ({ V, T }) => {
        if (V.mine.job.mining.shackle === 0) {
          return { skipPool: true, text: 'Shackles broke', links: [{ label: 'Attack the guard', target: 'Mine Revolt' }, { label: 'Run off into the tunnels', target: 'Mine Escape' }] };
        }
        const entries = [
          { name: 'scream', links: [{ label: 'Next', target: 'Mine Job Mining' }] },
          { name: 'explosion', links: [{ label: 'Next', target: 'Mine Job Mining' }] },
          { name: 'collapse', links: [{ label: 'Next', target: 'Mine Job Mining' }] },
          { name: 'mouth', links: [{ label: 'Next', target: 'Mine Job Mining' }] },
        ];
        if (V.mine.favor?.mining !== 1 && V.mine.distraction?.mining === undefined) {
          entries.push({
            name: 'favor',
            links: [{
              label: 'Take the blame',
              target: 'Mine Job Mining Favor',
              action: () => { V.phase = 0; V.mine.favor.mining = 1; },
            }],
          });
        }
        if (V.mine.favor?.job?.night === 'gem' && V.mine.favor?.night !== 1 && V.mine.distraction?.night === 'inprogress') {
          entries.push({
            name: 'favor_gem',
            run: () => {
              V.mine.favor.night = 1;
              V.mine.distraction.night = 'complete';
            },
            links: [{ label: 'Next', target: 'Mine Job Mining' }],
          });
        }
        T.eventpool = entries;
        return { entries };
      },
    },
    'Mine Job Mining Favor': {
      render: ({ V }) => ({
        text: 'Punished for friend',
        links: [{ label: 'Next', target: 'Mine Job Mining', action: () => { V.mine.hope = Math.min(50, V.mine.hope + 3); } }],
      }),
    },
    'Mine Job Mining End': {
      render: () => ({ text: 'Shift over', links: [{ label: 'Next', target: 'Mine Night' }] }),
    },
    'Mine Job Minecarts Intro': {
      render: ({ V }) => {
        if (!V.NPCList[0]) throw new Error('missing NPCList[0]');
        return { text: 'Minecarts intro', links: [{ label: 'Next', target: 'Mine Job Minecarts' }] };
      },
    },
    'Mine Job Minecarts': {
      render: ({ V, Time }) => {
        if (Time.hour <= 5 || Time.hour >= 21) {
          return { text: 'Day over', links: [{ label: 'Next', target: 'Mine Job Minecarts End' }] };
        }
        const links = [{ label: 'Focus on moving rocks (1:00)', target: 'Mine Job Minecarts Event', action: () => { V.phase = 0; } }];
        if (V.mine.favor?.job?.night === 'note' && !V.mine.favor?.night) {
          links.push({ label: 'Search for the person', target: 'Mine Job Minecarts Note' });
        }
        return { text: 'Minecarts tunnel', links };
      },
    },
    'Mine Job Minecarts Note': {
      render: ({ V }) => {
        V.mine.favor.night = 1;
        return { text: 'Found diamond boiler suit', links: [{ label: 'Next', target: 'Mine Job Minecarts' }] };
      },
    },
    'Mine Job Minecarts Event': {
      pool: ({ V, T }) => {
        const entries = [
          { name: 'scream', links: [{ label: 'Next', target: 'Mine Job Minecarts' }] },
          { name: 'explosion', links: [{ label: 'Next', target: 'Mine Job Minecarts' }] },
          { name: 'rock', links: [{ label: 'Throw a rock at the guard', target: 'Mine Job Minecarts Rock' }] },
          {
            name: 'dust',
            links: (V.rng >= 51)
              ? [{ label: 'Knock the pile off', target: 'Mine Job Minecarts Dust' }]
              : [{ label: 'Next', target: 'Mine Job Minecarts' }],
          },
          {
            name: 'bomb',
            run: () => {
              if (V.science >= 100) {
                if (!V.mine.bomb.progress) V.mine.bomb.progress = 0;
                V.mine.bomb.parts += 1;
              }
            },
            links: [{ label: 'Next', target: 'Mine Job Minecarts' }],
          },
          {
            name: 'control',
            links: [{ label: 'Climb in', target: 'Mine Job Minecarts Climb' }],
          },
        ];
        if (V.mine.favor?.minecarts !== 1 && V.mine.distraction?.minecarts === undefined) {
          entries.push({
            name: 'clothes',
            links: (V.exposed === 0 && (V.exhibitionism || 0) >= 35)
              ? [{ label: 'Give him your clothes', target: 'Mine Job Minecarts Clothes', action: () => { V.mine.favor.minecarts = 1; } }]
              : [{ label: 'Ignore him', target: 'Mine Job Minecarts' }],
          });
        }
        if (V.mine.setup?.weapons !== 1) {
          entries.push({
            name: 'weapons',
            links: [{ label: 'Open the crate', target: 'Mine Job Minecarts Weapons' }],
          });
        }
        T.eventpool = entries;
        return { entries };
      },
    },
    'Mine Job Minecarts Weapons': {
      render: () => ({
        text: 'Crate of guns',
        links: [{ label: 'Try to sabotage them', target: 'Mine Job Minecarts Weapons Sabotage' }],
      }),
    },
    'Mine Job Minecarts Weapons Sabotage': {
      render: ({ V }) => {
        if ((V.skulduggery || 0) >= 100) V.mine.setup.weapons = 1;
        return { text: 'Sabotage result', links: [{ label: 'Leave', target: 'Mine Job Minecarts' }] };
      },
    },
    'Mine Job Minecarts Dust': {
      render: ({ V }) => {
        V.mine.setup.dust = 5;
        return { text: 'Kicked dust', links: [{ label: 'Leave', target: 'Mine Job Minecarts' }] };
      },
    },
    'Mine Job Minecarts Clothes': {
      render: () => ({ text: 'Clothes given', links: [{ label: 'Next', target: 'Mine Job Minecarts' }] }),
    },
    'Mine Job Minecarts Rock': {
      render: () => ({ text: 'Rock thrown', links: [{ label: 'Next', target: 'Mine Job Minecarts' }] }),
    },
    'Mine Job Minecarts Climb': {
      render: () => ({
        text: 'In cart',
        links: [{ label: 'Let it continue', target: 'Mine Job Minecarts Cart Free' }],
      }),
    },
    'Mine Job Minecarts Cart Free': {
      render: () => ({ text: 'Shackles broken', links: [{ label: 'Next', target: 'Mine Job Minecarts Escape' }] }),
    },
    'Mine Job Minecarts Escape': {
      render: () => ({ text: 'Escape chance', links: [{ label: 'Run off into the tunnels', target: 'Mine Escape' }] }),
    },
    'Mine Job Minecarts End': {
      render: () => ({ text: 'Shift over', links: [{ label: 'Next', target: 'Mine Night' }] }),
    },
    'Mine Job Cleaning Intro': {
      render: ({ V }) => {
        if (!V.NPCList[0]) throw new Error('missing NPCList[0]');
        return { text: 'Cleaning intro', links: [{ label: 'Next', target: 'Mine Job Cleaning' }] };
      },
    },
    'Mine Job Cleaning': {
      render: ({ Time }) => {
        if (Time.hour <= 5 || Time.hour >= 21) {
          return { text: 'Day over', links: [{ label: 'Next', target: 'Mine Job Cleaning End' }] };
        }
        return {
          text: 'Guards quarters',
          links: [{ label: 'Focus on cleaning (1:00)', target: 'Mine Job Cleaning Events' }],
        };
      },
    },
    'Mine Job Cleaning Events': {
      pool: ({ V, T }) => {
        const entries = [
          {
            name: 'dress_up',
            links: !V.mine.job?.cleaning?.chemical
              ? [{ label: 'Steal the bottle', target: 'Mine Job Cleaning Sundress', action: () => { V.phase = 0; } }]
              : [{ label: 'Just put it on', target: 'Mine Job Cleaning Sundress', action: () => { V.phase = 1; } }],
          },
          { name: 'corner', links: [{ label: 'Pull away', target: 'Mine Job Cleaning' }] },
          { name: 'kiss', links: [{ label: 'Pull away', target: 'Mine Job Cleaning' }] },
          { name: 'beer', links: [{ label: 'Next', target: 'Mine Job Cleaning' }] },
          { name: 'scream', links: [{ label: 'Next', target: 'Mine Job Cleaning' }] },
          { name: 'explosion', links: [{ label: 'Next', target: 'Mine Job Cleaning' }] },
        ];
        if (!V.mine.setup?.food) {
          entries.push({
            name: 'food_sabotage',
            links: V.mine.job?.cleaning?.chemical === 1
              ? [{ label: 'Pour the chemicals in', target: 'Mine Job Cleaning Pot', action: () => { V.phase = 0; } }]
              : [{ label: 'Fill a bowl', target: 'Mine Job Cleaning Pot', action: () => { V.phase = 1; } }],
          });
        }
        if (!V.mine.setup?.map) {
          entries.push({
            name: 'map',
            run: () => { if ((V.history || 0) >= 300) V.mine.setup.map = 1; },
            links: [{ label: 'Next', target: 'Mine Job Cleaning' }],
          });
        }
        if (V.mine.favor?.job?.night === 'firework' && V.mine.favor?.night !== 1) {
          entries.push({
            name: 'firework',
            links: [{ label: 'Set off the fireworks', target: 'Mine Job Cleaning Firework', action: () => { V.mine.favor.night = 1; } }],
          });
        }
        T.eventpool = entries;
        return { entries };
      },
    },
    'Mine Job Cleaning Sundress': {
      render: ({ V }) => {
        if (V.phase === 0 && (V.skulduggery || 0) >= 400) {
          V.mine.job.cleaning.chemical = 1;
        }
        return { text: 'Sundress', links: [{ label: 'Climb', target: 'Mine Job Cleaning Sundress Climb' }] };
      },
    },
    'Mine Job Cleaning Sundress Climb': {
      render: () => ({ text: 'Spanked', links: [{ label: 'Next', target: 'Mine Job Cleaning' }] }),
    },
    'Mine Job Cleaning Pot': {
      render: ({ V }) => {
        if (V.phase === 0) {
          V.mine.job.cleaning.chemical = 0;
          V.mine.setup.food = 5;
        }
        return { text: 'Soup served', links: [{ label: 'Next', target: 'Mine Job Cleaning' }] };
      },
    },
    'Mine Job Cleaning Firework': {
      render: () => ({ text: 'Fireworks set off', links: [{ label: 'Next', target: 'Mine Job Cleaning' }] }),
    },
    'Mine Job Cleaning End': {
      render: () => ({ text: 'Shift over', links: [{ label: 'Next', target: 'Mine Night' }] }),
    },
    'Mine Explore': {
      pool: ({ V, T }) => {
        const dangerPass = (T.danger || 0) >= 9000 - (V.allure || 0);
        const entries = [];
        if (dangerPass) {
          if (V.settings?.tentaclesEnabled && (V.hallucinations || 0) >= 2) {
            entries.push({ name: 'tentacles', links: [{ label: 'Struggle', target: 'Mine' }] });
          }
          if (V.settings?.slimesEnabled && (V.hallucinations || 0) >= 1) {
            entries.push({ name: 'slimes', links: [{ label: 'Struggle', target: 'Mine' }] });
          }
          if (V.settings?.lurkersEnabled) {
            entries.push({ name: 'lurkers', links: [{ label: 'Struggle', target: 'Mine' }] });
          }
          entries.push({ name: 'creature', links: [{ label: 'Next', target: 'Mine' }] });
        } else {
          entries.push({ name: 'gem', links: [{ label: 'Attempt to mine it (0:30)', target: 'Mine Gem' }] });
          entries.push({ name: 'antique', links: [{ label: 'Take it', target: 'Mine Antique' }] });
          if (!V.mine.tunnel?.intro) {
            entries.push({ name: 'collapsed', links: [{ label: 'Recover', target: 'Mine Collapse Intro' }] });
          }
        }
        T.eventpool = entries;
        return { entries };
      },
    },
    'Mine Gem': { render: () => ({ text: 'Gem mined', links: [{ label: 'Return to the entrance', target: 'Mine' }] }) },
    'Mine Antique': { render: () => ({ text: 'Antique taken', links: [{ label: 'Return to the entrance', target: 'Mine' }] }) },
    'Mine Collapse Intro': {
      render: ({ V }) => {
        V.mine.tunnel.intro = 1;
        V.mine.tunnel.collapse = 0;
        return { text: 'Collapsed tunnel', links: [{ label: 'Leave', target: 'Mine' }] };
      },
    },
    'Mine Night': {
      render: ({ V, Time }) => {
        if (Time.hour >= 6 && Time.hour <= 20) {
          return { text: 'Morning', links: [{ label: 'Next', target: 'Mine Job Intro' }] };
        }
        const links = [{ label: 'Converse with other slaves (0:20)', target: 'Mine Night Talk' }];
        if ((V.mine.bomb.progress || 0) < 10 && V.mine.bomb.progress !== undefined && V.mine.bomb.parts > 0) {
          links.push({ label: 'Work on the bomb (0:20)', target: 'Mine Bomb Work', action: () => { V.mine.bomb.parts -= 1; } });
        }
        if (V.mine.distraction?.night === 'complete' || V.mine.favor?.night === 1) {
          links.push({ label: 'Ask for a distraction', target: 'Mine Night Distraction' });
        }
        return { text: 'Night cave', links };
      },
    },
    'Mine Bomb Work': {
      render: ({ V }) => {
        if ((V.science || 0) >= 200) {
          V.mine.bomb.progress = (V.mine.bomb.progress || 0) + 1;
        }
        return { text: `Bomb progress: ${V.mine.bomb.progress}`, links: [{ label: 'Next', target: 'Mine Night' }] };
      },
    },
    'Mine Night Distraction': {
      render: ({ V }) => {
        V.mine.distraction.night = 0;
        delete V.mine.favor.night;
        return { text: 'Night distraction set', links: [{ label: 'Next', target: 'Mine Night' }] };
      },
    },
    'Mine Night Talk': {
      pool: ({ V, T }) => {
        const entries = [
          { name: 'out_of_towner', links: [{ label: 'Next', target: 'Mine Night' }] },
          { name: 'cheer', links: [{ label: 'Flirt', target: 'Mine Night Flirt' }] },
          { name: 'escape_plan', run: () => { V.mine.hope = Math.min(50, V.mine.hope + 2); }, links: [{ label: 'Next', target: 'Mine Night' }] },
          { name: 'gems', links: [{ label: 'Next', target: 'Mine Night' }] },
        ];
        if (!['complete', 'inprogress'].includes(V.mine.favor?.night) && V.mine.distraction?.night === undefined) {
          entries.push({
            name: 'request',
            run: () => {
              V.mine.distraction.night = 'inprogress';
              V.mine.favor.job.night = 'gem';
            },
            links: [{ label: 'Next', target: 'Mine Night' }],
          });
        }
        if (!V.weekly?.mine_eavesdrop) {
          entries.push({
            name: 'eavesdrop',
            run: () => { V.weekly.mine_eavesdrop = true; },
            links: [{ label: 'Listen in', target: 'Mine Night Eavesdrop' }],
          });
        }
        T.eventpool = entries;
        return { entries };
      },
    },
    'Mine Night Flirt': { render: ({ V }) => { V.mine.hope = Math.min(50, V.mine.hope + 2); return { text: 'Flirted', links: [{ label: 'Next', target: 'Mine Night' }] }; } },
    'Mine Night Eavesdrop': { render: () => ({ text: 'Eavesdropped', links: [{ label: 'Next', target: 'Mine Night' }] }) },
    'Mine Revolt': {
      render: ({ V }) => {
        if (!V.NPCList[0]) throw new Error('missing NPCList[0]');
        const dist = ['minecarts', 'mining', 'night'].filter(k => V.mine.distraction?.[k] === 0).length;
        if (dist === 3) {
          return { text: 'Shovel KO', links: [{ label: 'Next', target: 'Mine Revolt Fight Victory' }] };
        }
        if (dist === 0) {
          return { text: 'Overwhelmed', links: [{ label: 'Next', target: 'Mine Punishment' }] };
        }
        return { text: `Fight ${dist === 1 ? 4 : 2} guards`, links: [{ label: 'Next', target: 'Mine Revolt Fight Victory' }] };
      },
    },
    'Mine Revolt Fight Victory': {
      render: ({ V }) => {
        if (!V.mine.song) return { text: 'Tackled', links: [{ label: 'Next', target: 'Mine Punishment' }] };
        return { text: 'Dodged tackle', links: [{ label: 'Next', target: 'Mine Revolt Free' }] };
      },
    },
    'Mine Revolt Free': {
      render: ({ V }) => {
        const links = [];
        if (V.mine.setup?.weapons) links.push({ label: 'Step forward', target: 'Mine Revolt Gun Forward' });
        links.push({ label: 'Surrender', target: 'Mine Punishment' });
        return { text: 'Guns aimed', links };
      },
    },
    'Mine Revolt Gun Forward': {
      render: () => ({ text: 'Guns jammed', links: [{ label: 'Follow them', target: 'Mine Revolt Follow' }] }),
    },
    'Mine Revolt Follow': {
      render: ({ V }) => {
        if (!V.mine.setup?.map) return { text: 'Lost', links: [{ label: 'Next', target: 'Mine Punishment' }] };
        return { text: 'Guided by map', links: [{ label: 'Find the exit', target: 'Mine Revolt Gate' }] };
      },
    },
    'Mine Revolt Gate': {
      render: ({ V }) => {
        const links = [];
        if ((V.mine.bomb?.progress || 0) >= 10) links.push({ label: 'Use the bomb', target: 'Mine Revolt Bomb' });
        links.push({ label: 'Wait', target: 'Mine Punishment' });
        return { text: 'Fortified gate', links };
      },
    },
    'Mine Revolt Bomb': {
      render: ({ V, host }) => {
        host.earnFeat('Down Below');
        host.earnFeat('The Time is Now');
        const last = Array.isArray(V.badEndStats) ? V.badEndStats[V.badEndStats.length - 1] : null;
        if (!last || typeof last.trackedStart !== 'number') throw new Error('missing badEndStats');
        last.trackedEnd = V.timeStamp;
        V.mine.freed = 1;
        V.location = 'town';
        V.outside = 1;
        return { text: 'Gate blown open', links: [{ label: 'Next', target: 'Barb Street' }] };
      },
    },
    'Mine Escape Maze': {
      render: ({ V, host }) => {
        if (!V.mine.maze) {
          const guards = Object.values(V.NPCList || {});
          if (guards.length < 6) throw new Error('MineMaze requires 6 guards');
          V.mine.maze = {
            PC: { x: 2, y: 2 },
            Exit: { x: 5, y: 2 },
            Guards: guards.map((_, idx) => ({ Location: { x: 3, y: idx === 0 ? 2 : 0 }, Stun: 0 })),
          };
        }
        const dustHint = (V.mine.setup?.dust || 0) > 0 && V.mine.maze.Guards.some(g =>
          Math.abs(g.Location.x - V.mine.maze.PC.x) + Math.abs(g.Location.y - V.mine.maze.PC.y) === 1
        );
        const lanternDir = V.mine.setup?.lantern ? 'eastwards' : null;
        const atExit = V.mine.maze.PC.x === V.mine.maze.Exit.x && V.mine.maze.PC.y === V.mine.maze.Exit.y;
        const links = atExit
          ? [{ label: 'Climb the ladder', target: 'Mine Escape Victory', action: () => { delete V.mine.maze; } }]
          : [{ label: 'Move East', target: 'Mine Escape Maze', action: () => { V.mine.maze.PC.x = Math.min(8, V.mine.maze.PC.x + 1); } }];
        return {
          text: `Maze(${V.mine.maze.PC.x},${V.mine.maze.PC.y}) dust=${dustHint} lantern=${lanternDir}`,
          links,
        };
      },
    },
    'Mine Escape Victory': {
      render: ({ V, host }) => {
        host.earnFeat('Down Below');
        V.mine.hope = Math.min(50, V.mine.hope + 3);
        return { text: 'Emerged in drains', links: [{ label: 'Next', target: 'Residential Drain' }] };
      },
    },
    'Mine Punishment': { render: () => ({ text: 'Punished', links: [] }) },
  };
}

function createScriptoriumPassages() {
  const scriptoriumOptions = ({ V }) => {
    const links = [];
    if (V.daily.temple_calligraphy === undefined) {
      if (V.temple_calligraphy === undefined) {
        links.push({ label: 'Sit at a desk', target: 'Temple Calligraphy Intro', action: () => { V.temple_calligraphy = 1; } });
      } else if (V.temple_calligraphy >= 11) {
        links.push({ label: 'Practise calligraphy (1:00)', target: 'Temple Scribe', action: () => { V.handskill += 5; V.daily.temple_calligraphy = 1; } });
      } else {
        links.push({ label: 'Practise calligraphy (1:00)', target: 'Temple Calligraphy', action: () => { V.handskill += 5; V.daily.temple_calligraphy = 1; } });
      }
    }
    if (V.temple_rank === 'monk' || V.temple_rank === 'priest') {
      links.push({ label: 'Exit to the cloister', target: 'Temple Cloister' });
      links.push({ label: 'Exit to the public hall', target: 'Temple' });
    } else {
      links.push({ label: 'Leave', target: 'Temple' });
    }
    return links;
  };

  return {
    Temple: { render: () => ({ text: 'Temple hall', links: [] }) },
    'Temple Cloister': { render: () => ({ text: 'Temple cloister', links: [] }) },
    'Temple Scriptorium': {
      render: ({ V }) => {
        if (V.temple_scriptorium_known === undefined || V.temple_scriptorium_known < 2) {
          V.temple_scriptorium_known = 2;
        }
        return { text: `Scriptorium rank=${V.temple_rank} grace=${V.grace}`, links: scriptoriumOptions({ V }) };
      },
    },
    'Temple Scriptorium Sneak': {
      render: ({ V }) => ({ text: 'Sneaked into scriptorium', links: scriptoriumOptions({ V }) }),
    },
    'Temple Scriptorium Search': {
      render: ({ V }) => {
        if (V.temple_scriptorium_known === undefined || V.temple_scriptorium_known < 2) {
          V.temple_scriptorium_known = 2;
        }
        if (!V.NPCList[0]) throw new Error('missing NPCList[0]');
        return {
          text: `Searched rank=${V.temple_rank}`,
          links: [{ label: 'Next', target: 'Temple' }],
        };
      },
    },
    'Temple Scriptorium Lock': {
      render: ({ V }) => {
        V.lock = 600;
        const armsBound = V.leftarm === 'bound' && V.rightarm === 'bound';
        const links = [];
        if ((V.skulduggery || 0) >= V.lock && !armsBound) {
          links.push({ label: 'Break in (0:05)', target: 'Temple Scriptorium Sneak' });
        }
        links.push({ label: 'Leave', target: 'Temple' });
        return { text: `Lock rank=${V.temple_rank}`, links };
      },
    },
    'Temple Calligraphy Intro': {
      render: ({ V }) => {
        V.temple_calligraphy_difficulty = 100;
        return {
          text: 'Calligraphy intro',
          links: [
            { label: 'Make a copy (1:00)', target: 'Temple Calligraphy 2', action: () => { V.daily.temple_calligraphy = 1; } },
            { label: 'Just leave', target: 'Temple Scriptorium', action: () => { delete V.temple_calligraphy_difficulty; } },
          ],
        };
      },
    },
    'Temple Calligraphy': {
      render: ({ V }) => {
        const lvl = Math.min(Math.max(V.temple_calligraphy || 1, 1), 10);
        V.temple_calligraphy_difficulty = lvl * 100;
        return {
          text: `Calligraphy level ${lvl} diff=${V.temple_calligraphy_difficulty}`,
          links: [
            { label: 'Lick the tip of your quill', target: 'Temple Calligraphy Lick', action: () => { V.oralskill += 5; } },
            { label: 'Begin', target: 'Temple Calligraphy 2' },
          ],
        };
      },
    },
    'Temple Calligraphy Lick': {
      render: ({ V }) => {
        if ((V.oralskill || 0) >= 500) {
          V.temple_calligraphy_difficulty = Math.max(0, (V.temple_calligraphy_difficulty || 100) - 300);
        }
        const target = (V.temple_calligraphy || 1) >= 11 ? 'Temple Scribe 2' : 'Temple Calligraphy 2';
        return { text: `Ink diff=${V.temple_calligraphy_difficulty}`, links: [{ label: 'Begin', target }] };
      },
    },
    'Temple Calligraphy 2': {
      render: ({ V }) => {
        const diff = V.temple_calligraphy_difficulty || 100;
        const pass = (V.handskill || 0) >= diff;
        if (!pass) {
          return { text: 'Failed copy', links: [{ label: 'Next', target: 'Temple Scriptorium', action: () => { delete V.temple_calligraphy_difficulty; } }] };
        }
        const lvl = V.temple_calligraphy || 1;
        if (lvl >= 10) {
          return { text: 'Shifting text', links: [{ label: 'Ask the text to stay put', target: 'Temple Calligraphy Ask' }] };
        }
        if (lvl === 9) {
          return { text: 'Alluring arcane text', links: [{ label: 'Resist', target: 'Temple Calligraphy Resist' }] };
        }
        if (lvl === 6) {
          return { text: 'Historian text', links: [{ label: 'Agree', target: 'Temple Calligraphy Agree', action: () => { V.temple_calligraphy = 7; delete V.temple_calligraphy_difficulty; } }] };
        }
        return {
          text: `Copied level ${lvl}`,
          links: [{ label: 'Next', target: 'Temple Scriptorium', action: () => { V.temple_calligraphy = lvl + 1; delete V.temple_calligraphy_difficulty; } }],
        };
      },
    },
    'Temple Calligraphy Agree': {
      render: () => ({ text: 'Monk nods', links: [{ label: 'Next', target: 'Temple Scriptorium' }] }),
    },
    'Temple Calligraphy Resist': {
      render: ({ V }) => {
        if ((V.willpower || 0) < 600) throw new Error('insufficient willpower');
        return { text: 'Resisted', links: [{ label: 'Next', target: 'Temple Scriptorium', action: () => { V.temple_calligraphy = 10; delete V.temple_calligraphy_difficulty; } }] };
      },
    },
    'Temple Calligraphy Ask': {
      render: ({ V, host }) => {
        host.earnFeat('Nothing Copied');
        V.handskill += 30;
        return { text: 'Gained Temple Calligrapher', links: [{ label: 'Next', target: 'Temple Scriptorium', action: () => { V.temple_calligraphy = 11; delete V.temple_calligraphy_difficulty; } }] };
      },
    },
    'Temple Scribe': {
      render: ({ V }) => {
        V.temple_calligraphy_difficulty = 1000;
        return {
          text: 'Scribe desk',
          links: [
            { label: 'Lick the tip of your quill', target: 'Temple Calligraphy Lick', action: () => { V.oralskill += 5; } },
            { label: 'Begin', target: 'Temple Scribe 2' },
          ],
        };
      },
    },
    'Temple Scribe 2': {
      render: ({ V }) => {
        const pass = (V.handskill || 0) >= (V.temple_calligraphy_difficulty || 1000);
        return { text: pass ? 'Scribe success' : 'Scribe fail', links: [{ label: 'Next', target: 'Temple Scriptorium', action: () => { delete V.temple_calligraphy_difficulty; } }] };
      },
    },
  };
}

function createHalloweenPassages() {
  const getKylarLocation = ({ V, C, Time }) => {
    if (C.npc.Kylar.state !== 'active') return { area: 'unknown' };
    if (Time.hour >= 9 && Time.hour < 18 && V.weather === 'clear') {
      if (V.kylar.fountain === undefined) throw new Error('V.kylar is required');
      return { area: 'park', state: V.kylar.fountain === 1 ? 'fountain' : 'bench' };
    }
    return { area: 'unknown' };
  };
  const kylarInLove = ({ C }) => (C.npc.Kylar.love || 0) >= 50;
  const givePumpkin = (V, count) => {
    if (!V.foodstuff.pumpkin) V.foodstuff.pumpkin = { name: 'pumpkin', amount: 0 };
    V.foodstuff.pumpkin.amount += count;
  };

  return {
    Moor: { render: () => ({ text: 'Moor', links: [] }) },
    'School Library': { render: () => ({ text: 'School Library', links: [] }) },
    'Domus Street': { render: () => ({ text: 'Domus Street', links: [] }) },
    Park: {
      render: ({ V, Time }) => {
        const links = [];
        if (V.halloween === 1 && Time.monthDay === 30 && Time.hour >= 6 && !V.halloween_pumpkin_competition) {
          links.push({ label: 'Compete (1:00)', target: 'Park Pumpkin Competition' });
        } else if (V.halloween === 1 && Time.dayState !== 'night' && (V.exposed || 0) <= 0) {
          links.push({ label: 'Pumpkin carving', target: 'Park Pumpkin' });
        }
        return { text: `Park month=${Time.month} day=${Time.monthDay}`, links };
      },
    },
    'Moor Pumpkin': {
      render: ({ V }) => {
        if (V.tendingSuccess) {
          givePumpkin(V, 1);
          if (!V.plants_known.includes('pumpkin')) V.plants_known.push('pumpkin');
        }
        return { text: 'Moor pumpkin harvested', links: [{ label: 'Next', target: 'Moor' }] };
      },
    },
    'Park Pumpkin': {
      render: ({ V, C, Time }) => {
        const kylarLoc = getKylarLocation({ V, C, Time });
        if (!V.halloween_pumpkin) {
          V.halloween_pumpkin = 1;
          V.halloween_pumpkins_bought = 0;
          V.pumpkin_carving = 0;
          V.pumpkin_carving_knowledge = [];
          const links = [];
          if ((V.money || 0) >= 10000) {
            links.push({ label: 'Buy pumpkin', target: 'Park Pumpkin Buy', action: () => { V.money -= 10000; V.halloween_pumpkins_bought += 1; givePumpkin(V, 1); } });
          }
          if ((V.promiscuity || 0) >= 55) {
            links.push({ label: 'Give oral in return for a pumpkin', target: 'Park Pumpkin Oral', action: () => { V.sexstart = 1; } });
          }
          links.push({ label: 'Grab the pumpkin and run', target: 'Park Pumpkin Athletics' });
          links.push({ label: 'Steal a pumpkin (0:05)', target: 'Park Pumpkin Skulduggery' });
          links.push({ label: 'Walk away', target: 'Park' });
          return { text: 'First pumpkin table visit', links };
        }
        const links = [];
        if ((V.foodstuff?.pumpkin?.amount || 0) >= 1 && (V.pumpkin_carving || 0) < 10) {
          links.push({
            label: 'Practice pumpkin carving (1:00)',
            target: 'Park Pumpkin Practise',
            action: () => { givePumpkin(V, -1); V.pumpkin_carving += 1; },
          });
        }
        links.push({ label: 'Find a pumpkin seller (0:10)', target: 'Park Pumpkin Seller' });
        if (kylarLoc.area === 'park' && !V.halloween_pumpkin_kylar) {
          links.push({ label: 'Call Kylar over', target: 'Park Pumpkin Kylar' });
        }
        links.push({ label: 'Leave', target: 'Park' });
        return { text: `Pumpkin hub pumpkins=${V.foodstuff.pumpkin.amount}`, links };
      },
    },
    'Park Pumpkin Buy': { render: () => ({ text: 'Bought pumpkin', links: [{ label: 'Next', target: 'Park' }] }) },
    'Park Pumpkin Seller': {
      render: ({ V }) => {
        const price = Math.min(Math.max(10000 + ((V.halloween_pumpkins_bought || 0) * 10000), 10000), 100000);
        const links = [];
        if ((V.money || 0) >= price) {
          links.push({ label: 'Buy a pumpkin', target: 'Park Pumpkin Buy', action: () => { V.money -= price; V.halloween_pumpkins_bought = (V.halloween_pumpkins_bought || 0) + 1; givePumpkin(V, 1); } });
        }
        if ((V.promiscuity || 0) >= 55) {
          links.push({ label: 'Give oral in return for a pumpkin', target: 'Park Pumpkin Oral', action: () => { V.sexstart = 1; } });
        }
        links.push({ label: 'Grab the pumpkin and run', target: 'Park Pumpkin Athletics' });
        links.push({ label: 'Steal a pumpkin (0:05)', target: 'Park Pumpkin Skulduggery' });
        links.push({ label: 'Walk away', target: 'Park' });
        return { text: `Seller price=${price}`, links };
      },
    },
    'Park Pumpkin Oral': {
      render: ({ V }) => {
        if (V.sexstart !== 1) throw new Error('sexstart must be 1');
        V.sexstart = 0;
        return { text: 'Oral sex encounter', links: [{ label: 'Next', target: 'Park Pumpkin Oral Finish' }] };
      },
    },
    'Park Pumpkin Oral Finish': {
      render: ({ V }) => {
        givePumpkin(V, 1);
        return { text: 'Received pumpkin', links: [{ label: 'Next', target: 'Park' }] };
      },
    },
    'Park Pumpkin Athletics': {
      render: ({ V }) => {
        if (!V.NPCList[0]) throw new Error('missing NPCList[0]');
        if (V.athleticsSuccess) {
          givePumpkin(V, 1);
          return { text: 'Outran seller', links: [{ label: 'Next', target: 'Park' }] };
        }
        return { text: 'Caught', links: [{ label: 'Next', target: 'Park' }] };
      },
    },
    'Park Pumpkin Skulduggery': {
      render: ({ V }) => {
        if (!V.NPCList[0]) throw new Error('missing NPCList[0]');
        if ((V.skulduggery || 0) >= 600) {
          givePumpkin(V, 1);
          return { text: 'Stole pumpkin', links: [{ label: 'Next', target: 'Park' }] };
        }
        return { text: 'Caught stealing', links: [{ label: 'Next', target: 'Park' }] };
      },
    },
    'Park Pumpkin Practise': {
      render: ({ V, C, Time }) => {
        getKylarLocation({ V, C, Time });
        return { text: `Practice Progress: ${(V.pumpkin_carving || 0) * 10}%`, links: [{ label: 'Next', target: 'Park' }] };
      },
    },
    'Library Pumpkin': {
      render: ({ V }) => {
        if (!Array.isArray(V.pumpkin_carving_knowledge)) throw new Error('pumpkin_carving_knowledge must be array');
        if (!V.pumpkin_carving_knowledge.includes('library')) V.pumpkin_carving_knowledge.push('library');
        return { text: 'Studied library pumpkin tips', links: [{ label: 'Next', target: 'School Library' }] };
      },
    },
    'Temple Scriptorium Pumpkin': {
      render: ({ V }) => {
        const score = (V.pumpkin_carving || 0) + ((V.pumpkin_carving_knowledge?.length || 0) * 5);
        return { text: `Turnip lore score=${score}`, links: [{ label: 'Next', target: 'Temple Scriptorium' }] };
      },
    },
    'Domus Pumpkins': {
      render: () => ({ text: 'Decorated orphanage with pumpkins', links: [{ label: 'Next', target: 'Domus Street' }] }),
    },
    'Park Pumpkin Kylar': {
      render: ({ V, C }) => ({
        text: `Kylar love=${C.npc.Kylar.love}`,
        links: [
          { label: 'Say you want to win the pumpkin carving competition', target: 'Park Pumpkin Kylar Win', action: () => { V.halloween_pumpkin_kylar = 'win'; } },
          { label: "Say you'd be impressed if Kylar won", target: 'Park Pumpkin Kylar Kylar Win', action: () => { V.halloween_pumpkin_kylar = 'kylar'; } },
        ],
      }),
    },
    'Park Pumpkin Kylar Win': {
      render: ({ C }) => {
        if (!kylarInLove({ C })) return { text: 'Kylar nods silently', links: [{ label: 'Next', target: 'Park Pumpkin' }] };
        return { text: 'Kylar offers pumpkins', links: [{ label: 'Ask for pumpkins (0:03)', target: 'Park Pumpkin Kylar Need' }] };
      },
    },
    'Park Pumpkin Kylar Need': {
      render: ({ V }) => {
        givePumpkin(V, 5);
        return { text: 'Kylar brought 5 pumpkins', links: [{ label: 'Thank him', target: 'Park Pumpkin Kylar Thank' }] };
      },
    },
    'Park Pumpkin Kylar Thank': {
      render: ({ C }) => {
        C.npc.Kylar.love += 1;
        return { text: 'Kylar runs off happy', links: [{ label: 'Next', target: 'Park Pumpkin' }] };
      },
    },
    'Park Pumpkin Kylar Kylar Win': {
      render: () => ({ text: 'Kylar gathers pumpkins', links: [{ label: 'Ask him to share', target: 'Park Pumpkin Kylar Ask' }] }),
    },
    'Park Pumpkin Kylar Ask': {
      render: ({ V }) => {
        givePumpkin(V, 5);
        return { text: 'Kylar shared 5 pumpkins', links: [{ label: 'Next', target: 'Park' }] };
      },
    },
    'Park Pumpkin Competition': {
      render: () => ({ text: 'Annual Halloween competition', links: [{ label: 'Begin', target: 'Park Pumpkin Competition 2' }] }),
    },
    'Park Pumpkin Competition 2': {
      render: ({ V, C }) => {
        V.pumpkin_win_chance = ((V.pumpkin_carving || 0) + ((V.pumpkin_carving_knowledge?.length || 0) * 5)) / 15 * 100;
        if (C.npc.Kylar.state !== 'prison' && V.halloween_pumpkin_kylar === 'win') V.pumpkin_win_chance += 10;
        else if (C.npc.Kylar.state !== 'prison' && V.halloween_pumpkin_kylar === 'kylar') V.pumpkin_win_chance -= 1000;
        return { text: `Chance=${Math.trunc(V.pumpkin_win_chance)}%`, links: [{ label: 'Next', target: 'Park Pumpkin Competition 3' }] };
      },
    },
    'Park Pumpkin Competition 3': {
      render: ({ V, C }) => {
        if (C.npc.Kylar.state !== 'prison' && V.halloween_pumpkin_kylar === 'kylar') {
          return { text: 'Judge inspects Kylar', links: [{ label: 'Next', target: 'Park Pumpkin Competition Kylar' }] };
        }
        if (V.pumpkin_win_chance >= 100) {
          return { text: 'Judge admires your pumpkin', links: [{ label: 'Next', target: 'Park Pumpkin Competition Won' }] };
        }
        return { text: 'Judge passes', links: [{ label: 'Next', target: 'Park' }] };
      },
    },
    'Park Pumpkin Competition Won': {
      render: ({ V, host }) => {
        host.earnFeat('Pumpkin Master');
        V.halloween_pumpkin_competition = 'won';
        V.money += 100000;
        const links = [{ label: 'Be coy', target: 'Park Pumpkin Competition Coy' }];
        if (V.pumpkin_carving_knowledge?.includes('library')) {
          links.push({ label: 'Say reading about the subject is important', target: 'Park Pumpkin Competition Library' });
        }
        if (V.pumpkin_carving_knowledge?.includes('scriptorium')) {
          links.push({ label: 'Say knowing history is important', target: 'Park Pumpkin Competition Scriptorium' });
        }
        return { text: 'We have our winner!', links };
      },
    },
    'Park Pumpkin Competition Coy': { render: ({ V }) => { delete V.pumpkin_win_chance; return { text: 'Done', links: [{ label: 'Next', target: 'Park' }] }; } },
    'Park Pumpkin Competition Library': { render: ({ V }) => { delete V.pumpkin_win_chance; return { text: 'Done', links: [{ label: 'Next', target: 'Park' }] }; } },
    'Park Pumpkin Competition Scriptorium': { render: ({ V }) => { delete V.pumpkin_win_chance; return { text: 'Done', links: [{ label: 'Next', target: 'Park' }] }; } },
    'Park Pumpkin Competition Kylar': {
      render: ({ V }) => {
        if (!V.NPCList[0] || !V.NPCList[2]) throw new Error('missing competition NPC slots');
        V.halloween_pumpkin_competition = 'kylar';
        return { text: 'Kylar reveals likeness', links: [{ label: 'Next', target: 'Park Pumpkin Competition Kylar 2' }] };
      },
    },
    'Park Pumpkin Competition Kylar 2': {
      render: () => ({ text: 'Kylar wins', links: [{ label: 'Next', target: 'Park Pumpkin Competition Kylar 3' }] }),
    },
    'Park Pumpkin Competition Kylar 3': {
      render: ({ V, C, host }) => {
        host.earnFeat('Pumpkin Master');
        V.money += 100000;
        if (kylarInLove({ C })) {
          return { text: 'Kylar declares love', links: [{ label: 'Next', target: 'Park Pumpkin Competition Kylar High' }] };
        }
        return { text: 'Kylar smiles shyly', links: [{ label: 'Next', target: 'Park Pumpkin Competition Kylar Low' }] };
      },
    },
    'Park Pumpkin Competition Kylar High': {
      render: () => ({ text: 'Did I impress you?', links: [{ label: 'Say yes', target: 'Park Pumpkin Competition Yes' }] }),
    },
    'Park Pumpkin Competition Yes': {
      render: ({ V, C }) => {
        C.npc.Kylar.love += 1;
        delete V.pumpkin_win_chance;
        return { text: 'Kylar thrilled', links: [{ label: 'Next', target: 'Park' }] };
      },
    },
    'Park Pumpkin Competition Kylar Low': {
      render: ({ V }) => {
        delete V.pumpkin_win_chance;
        return { text: 'Kylar slinks away', links: [{ label: 'Next', target: 'Park' }] };
      },
    },
  };
}

function createDoLMockHost(passageTable, overrides = {}) {
  const played = [];
  const listeners = new Map();
  const oneListeners = new Map();
  const renderedLog = [];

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
    get weekDay() { return new Date(Date.UTC(this.year, this.month - 1, this.day)).getUTCDay() + 1; }
    get dayState() {
      if (this.hour < 6) return 'night';
      if (this.hour < 9) return 'dawn';
      if (this.hour < 18) return 'day';
      if (this.hour < 21) return 'dusk';
      return 'night';
    }
  }

  const baseNpcNames = ['Bailey', 'Kylar', 'Jordan', 'Sydney'];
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
    stress: 0,
    exposed: 0,
    allure: 0,
    hallucinations: 0,
    science: 0,
    history: 0,
    skulduggery: 0,
    athletics: 0,
    physique: 0,
    tending: 0,
    handskill: 0,
    oralskill: 0,
    willpower: 0,
    promiscuity: 0,
    exhibitionism: 0,
    rng: 50,
    prof: { pickaxe: 0 },
    fame: { good: 0 },
    daily: {},
    weekly: {},
    settings: { tentaclesEnabled: false, slimesEnabled: false, lurkersEnabled: false },
    player: { penisExist: false, vaginaExist: true },
    worn: {
      upper: { name: 't-shirt', type: ['normal'], integrity: 100, exposed: 0 },
      lower: { name: 'jeans', type: ['normal'], integrity: 100, exposed: 0 },
      under_lower: { name: 'plain panties', type: ['normal'], integrity: 100, exposed: 0 },
      feet: { name: 'naked', type: ['naked'], integrity: 0 },
      handheld: { name: 'naked', type: ['naked'], integrity: 0 },
      genitals: { name: 'naked', type: ['naked'], integrity: 0 },
    },
    wardrobe: { upper: [], lower: [], genitals: [], handheld: [] },
    outfit: [],
    NPCNameList: [...baseNpcNames],
    NPCName: baseNpcNames.map(nam => ({
      nam, description: nam, init: 0, love: 0, lust: 0, rage: 0, dom: 0, trust: 0, state: '',
    })),
    NPCList: [],
    foodstuff: {},
    plants_known: [],
    badEndStats: [],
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
  for (let i = 0; i < baseNpcNames.length; i += 1) {
    const npcName = baseNpcNames[i];
    Object.defineProperty(C.npc, npcName, {
      enumerable: true,
      get: () => state.variables.NPCName[i],
      set: val => { state.variables.NPCName[i] = val; },
    });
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
    },
    setDate(dt) { Time.set(dt); },
    setTime(hour, minute = 0) {
      Time.setDate(new DateTime(currentDate.year, currentDate.month, currentDate.day, hour, minute, 0));
    },
  };
  Time.set(variables.timeStamp);

  const body = new FakeElement('body');
  const passagesContainer = new FakeElement('div');
  passagesContainer.id = 'passages';
  const activePassageEl = new FakeElement('div');
  activePassageEl.className = 'passage';
  passagesContainer.appendChild(activePassageEl);
  body.appendChild(passagesContainer);

  const doc = {
    body,
    createElement: tag => new FakeElement(tag),
    createDocumentFragment: () => new FakeElement('FRAGMENT'),
    getElementById: id => findAll(body, node => node.id === id)[0] || null,
  };

  const jQuery = () => ({
    off(evt, handler) {
      if (!handler) {
        for (const k of [...listeners.keys()]) if (k === evt || k.startsWith(`${evt}.`)) listeners.delete(k);
        for (const k of [...oneListeners.keys()]) if (k === evt || k.startsWith(`${evt}.`)) oneListeners.delete(k);
      } else {
        listeners.set(evt, (listeners.get(evt) || []).filter(fn => fn !== handler));
        oneListeners.set(evt, (oneListeners.get(evt) || []).filter(fn => fn !== handler));
      }
      return this;
    },
    on(evt, handler) {
      const list = listeners.get(evt) || [];
      list.push(handler);
      listeners.set(evt, list);
      return this;
    },
    one(evt, handler) {
      const list = oneListeners.get(evt) || [];
      list.push(handler);
      oneListeners.set(evt, list);
      return this;
    },
  });

  const emit = (evt, payload) => {
    const evtObj = { type: evt, ...(payload && typeof payload === 'object' ? payload : {}) };
    for (const [k, handlers] of [...listeners.entries()]) {
      if (k === evt || k.startsWith(`${evt}.`)) for (const fn of [...handlers]) fn(evtObj, payload);
    }
    for (const [k, handlers] of [...oneListeners.entries()]) {
      if (k === evt || k.startsWith(`${evt}.`)) {
        oneListeners.delete(k);
        for (const fn of [...handlers]) fn(evtObj, payload);
      }
    }
  };

  const macros = new Map();
  let lastView = { text: '', links: [] };

  const host = {
    StartConfig: { version: '0.5.13.8' },
    DateTime,
    Time,
    C,
    document: doc,
    jQuery,
    setup: {
      NPCNameList: [...baseNpcNames],
      CEStoryVersionPolicy: policy,
      CEStoryRecipeSchema: schema,
      CEStoryDirectEntry: direct,
      CEStoryPoolPin: poolPinMod,
      CEStoryWidgetTrigger: widgetMod,
      CEStoryChastityOverride: chastityMod,
    },
    State: state,
    V: state.variables,
    T: state.temporary,
    confirm: () => true,
    earnFeat(name) {
      if (!state.variables.feats.locked) state.variables.feats.currentSave[name] = 'earned';
    },
    rollWeightedRandomFromArray(items) {
      return (Array.isArray(items) && items[0]) || null;
    },
    Macro: {
      has: name => macros.has(name),
      get: name => macros.get(name) || null,
    },
    Story: {
      has: title => Object.prototype.hasOwnProperty.call(passageTable, title),
      get: title => (passageTable[title] ? { title, text: `__passage__:${title}` } : null),
    },
  };

  macros.set('runeventpool', {
    name: 'runeventpool',
    handler() {
      const pool = state.temporary.eventpool || [];
      let pick = null;
      if (state.variables.eventPoolOverride !== undefined) {
        pick = pool.find(e => e.name === state.variables.eventPoolOverride) || null;
        delete state.variables.eventPoolOverride;
      }
      if (!pick) pick = host.rollWeightedRandomFromArray(pool);
      if (!pick) throw new Error('Event pool is empty');
      if (typeof pick.run === 'function') pick.run({ V: state.variables, T: state.temporary, Time, C, host });
      lastView = { text: pick.name, links: pick.links || [] };
      renderedLog.push({ passage: state.active.title, poolPick: pick.name, links: lastView.links.map(l => l.label) });
    },
  });

  function runPool(def) {
    state.temporary.eventpool = [];
    const res = def.pool({ V: state.variables, T: state.temporary, Time, C, host });
    if (res?.skipPool) {
      lastView = { text: res.text || '', links: res.links || [] };
      renderedLog.push({ passage: state.active.title, links: lastView.links.map(l => l.label) });
      return;
    }
    macros.get('runeventpool').handler.apply({ output: activePassageEl });
  }

  host.Wikifier = Object.assign(
    function MockWikifier(_output, expr) {
      const match = String(expr || '').match(/^__passage__:(.+)$/);
      if (match) {
        const def = passageTable[match[1]];
        if (def?.pool) def.pool({ V: state.variables, T: state.temporary, Time, C, host });
      }
    },
    { wikifyEval: () => doc.createDocumentFragment() }
  );

  host.Engine = {
    play(rawTitle) {
      const passageArgs = { name: rawTitle };
      emit(':passageoverride', passageArgs);
      const title = passageArgs.name;
      const def = passageTable[title];
      if (!def) return false;
      played.push(title);
      state.active.title = title;
      state.variables.passage = title;
      for (const k of Object.keys(state.temporary)) delete state.temporary[k];
      emit(':passageinit', { passage: { title } });
      emit(':passagestart', { passage: { title } });
      if (def.pool) {
        runPool(def);
      } else {
        lastView = def.render({ V: state.variables, T: state.temporary, Time, C, host });
        renderedLog.push({ passage: title, text: lastView.text, links: (lastView.links || []).map(l => l.label) });
      }
      emit(':passagedisplay', { passage: { title } });
      return true;
    },
  };

  host.SugarCube = {
    Story: host.Story,
    Engine: host.Engine,
    State: host.State,
    Macro: host.Macro,
    Wikifier: host.Wikifier,
  };

  const sandbox = sandboxMod.createSandbox(host);
  const runner = runnerMod.createRunner(host, { sandbox });
  host.setup.CEStorySandbox = sandbox;
  host.setup.CEStoryRecipeRunner = runner;

  function clickLink(label) {
    const link = (lastView.links || []).find(item => item.label === label);
    assert.ok(link, `link "${label}" not available in "${state.active.title}"; available=${(lastView.links || []).map(l => l.label).join(', ')}`);
    if (typeof link.action === 'function') link.action({ V: state.variables, T: state.temporary, Time, C, host });
    assert.equal(host.Engine.play(link.target), true, `failed to play ${link.target}`);
    return lastView;
  }

  return {
    host,
    sandbox,
    runner,
    facade: tab.createBrowserFacade(host),
    played,
    renderedLog,
    getView: () => lastView,
    clickLink,
  };
}

test('Slice 1: Reworked Mines L2 recipes run jobs, event pools, bomb revolt, and maze escape in sandbox with full restoration', () => {
  assert.equal(fs.existsSync(RECIPE_PATH), true, 'l2-mines-scriptorium-halloween.json must exist');
  const events = loadCatalogEvents();
  const byId = new Map(events.map(e => [e.eventId, e]));

  // Legacy 3 Mine CEStoryMineAdapter IDs remain untouched
  for (const legacyId of [
    'dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-intro',
    'dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines',
    'dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-escape',
  ]) {
    const legacy = byId.get(legacyId);
    assert.ok(legacy);
    assert.equal(legacy.playabilityTier, 'L2');
    assert.equal(legacy.adapterKey, 'CEStoryMineAdapter');
    assert.equal(legacy.trigger.kind, 'chain');
  }

  // All new/overridden Reworked Mines entries upgraded to L2
  const mineL2Ids = [
    'dol-0.5.13.8:passage:mine-job-mining-intro',
    'dol-0.5.13.8:passage:mine-job-mining',
    'dol-0.5.13.8:passage:mine-job-minecarts-intro',
    'dol-0.5.13.8:passage:mine-job-minecarts',
    'dol-0.5.13.8:passage:mine-job-cleaning-intro',
    'dol-0.5.13.8:passage:mine-job-cleaning',
    'dol-0.5.13.8:passage:mine-night',
    'dol-0.5.13.8:passage:mine-bomb-work',
    'dol-0.5.13.8:passage:mine-revolt',
    'dol-0.5.13.8:passage:mine-revolt-bomb',
    'dol-0.5.13.8:passage:mine-escape-maze',
    'dol-0.5.13.8:pool:mine-job-mining-event:favor',
    'dol-0.5.13.8:pool:mine-job-mining-event:favor-gem',
    'dol-0.5.13.8:pool:mine-job-minecarts-event:weapons',
    'dol-0.5.13.8:pool:mine-job-minecarts-event:dust',
    'dol-0.5.13.8:pool:mine-job-minecarts-event:bomb',
    'dol-0.5.13.8:pool:mine-job-minecarts-event:clothes',
    'dol-0.5.13.8:pool:mine-job-cleaning-events:dress-up',
    'dol-0.5.13.8:pool:mine-job-cleaning-events:food-sabotage',
    'dol-0.5.13.8:pool:mine-job-cleaning-events:map',
    'dol-0.5.13.8:pool:mine-job-cleaning-events:firework',
    'dol-0.5.13.8:pool:mine-night-talk:request',
    'dol-0.5.13.8:pool:mine-night-talk:eavesdrop',
    'dol-0.5.13.8:pool:mine-explore:tentacles',
    'dol-0.5.13.8:pool:mine-explore:gem',
    'dol-0.5.13.8:pool:mine-explore:collapsed',
  ];
  for (const id of mineL2Ids) {
    const entry = byId.get(id);
    assert.ok(entry, `missing mine entry ${id}`);
    assert.equal(entry.playabilityTier, 'L2', `${id} must be L2`);
  }

  const h = createDoLMockHost(createMinePassages());
  const baselineV = structuredClone(h.host.V);
  const baselineHour = h.host.Time.hour;

  // 1) Mining job + favor + favor_gem pool-pins
  let res = h.facade.launch('dol-0.5.13.8:pool:mine-job-mining-event:favor-gem');
  assert.equal(res.ok, true);
  assert.equal(h.host.V.mine.favor.night, 1);
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Mine Job Mining');
  h.sandbox.exit();
  assert.deepEqual(h.host.V, baselineV);

  // 2) Minecarts weapons sabotage + Cleaning chemical food sabotage & map
  res = h.facade.launch('dol-0.5.13.8:pool:mine-job-minecarts-event:weapons');
  assert.equal(res.ok, true);
  h.clickLink('Open the crate');
  h.clickLink('Try to sabotage them');
  assert.equal(h.host.V.mine.setup.weapons, 1);
  h.clickLink('Leave');
  h.sandbox.exit();

  res = h.facade.launch('dol-0.5.13.8:pool:mine-job-cleaning-events:food-sabotage');
  assert.equal(res.ok, true);
  h.clickLink('Pour the chemicals in');
  assert.equal(h.host.V.mine.setup.food, 5);
  h.clickLink('Next');
  h.sandbox.exit();

  // 3) Mine Bomb Work -> Bomb Revolt full path -> Barb Street
  res = h.facade.launch('dol-0.5.13.8:passage:mine-bomb-work');
  assert.equal(res.ok, true);
  assert.equal(h.host.Time.hour, 22);
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Mine Night');
  h.sandbox.exit();

  res = h.facade.launch('dol-0.5.13.8:passage:mine-revolt');
  assert.equal(res.ok, true);
  h.clickLink('Next'); // Mine Revolt Fight Victory
  h.clickLink('Next'); // Mine Revolt Free
  h.clickLink('Step forward'); // Mine Revolt Gun Forward
  h.clickLink('Follow them'); // Mine Revolt Follow
  h.clickLink('Find the exit'); // Mine Revolt Gate
  h.clickLink('Use the bomb'); // Mine Revolt Bomb
  assert.equal(h.host.V.mine.freed, 1);
  assert.equal(h.host.V.feats.currentSave['The Time is Now'], undefined); // suppressed in sandbox
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Barb Street');
  h.sandbox.exit();
  assert.deepEqual(h.host.V, baselineV);
  assert.equal(h.host.Time.hour, baselineHour);

  // 4) Mine Escape Maze (6 guards + dust/lantern) -> Residential Drain
  res = h.facade.launch('dol-0.5.13.8:passage:mine-escape-maze');
  assert.equal(res.ok, true);
  assert.match(h.getView().text, /dust=true lantern=eastwards/);
  h.clickLink('Move East');
  h.clickLink('Move East');
  h.clickLink('Move East');
  h.clickLink('Climb the ladder');
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Residential Drain');
  h.sandbox.exit();
  assert.deepEqual(h.host.V, baselineV);
});

test('Slice 2: Temple Scriptorium & Calligraphy L2 recipes run search, lockpick, levels 1-10, and scribe cleanly while leaving Temple Scriptorium Altar to T10', () => {
  const events = loadCatalogEvents();
  const byId = new Map(events.map(e => [e.eventId, e]));

  // Temple Scriptorium Altar is left to T10 (not touched by T9's recipe overlay)
  const t9Recipe = JSON.parse(fs.readFileSync(RECIPE_PATH, 'utf8'));
  assert.equal(Object.prototype.hasOwnProperty.call(t9Recipe.overrides || {}, 'dol-0.5.13.8:passage:temple-scriptorium-altar'), false);
  assert.equal((t9Recipe.events || []).some(e => e.eventId === 'dol-0.5.13.8:passage:temple-scriptorium-altar'), false);
  assert.ok(byId.get('dol-0.5.13.8:passage:temple-scriptorium-altar'));

  const scriptoriumIds = [
    'dol-0.5.13.8:passage:temple-scriptorium',
    'dol-0.5.13.8:passage:temple-scriptorium-search',
    'dol-0.5.13.8:passage:temple-scriptorium-lock',
    'dol-0.5.13.8:passage:temple-calligraphy-intro',
    'dol-0.5.13.8:passage:temple-calligraphy',
    'dol-0.5.13.8:passage:temple-scribe',
  ];
  for (const id of scriptoriumIds) {
    const entry = byId.get(id);
    assert.ok(entry, `missing scriptorium entry ${id}`);
    assert.equal(entry.playabilityTier, 'L2', `${id} must be L2`);
  }

  const h = createDoLMockHost({ ...createMinePassages(), ...createScriptoriumPassages() });
  h.host.V.temple_rank = 'prospective';
  h.host.V.grace = -10;
  h.host.V.temple_scriptorium_known = 0;
  h.host.V.handskill = 10;
  const baselineV = structuredClone(h.host.V);

  // 1) Temple Scriptorium Search -> unlocks known=2 -> Temple
  let res = h.facade.launch('dol-0.5.13.8:passage:temple-scriptorium-search');
  assert.equal(res.ok, true);
  assert.equal(h.host.V.temple_scriptorium_known, 2);
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Temple');
  h.sandbox.exit();
  assert.deepEqual(h.host.V, baselineV);

  // 2) Temple Scriptorium Lock -> Break in -> Sneak -> Exit to Temple
  res = h.facade.launch('dol-0.5.13.8:passage:temple-scriptorium-lock');
  assert.equal(res.ok, true);
  h.clickLink('Break in (0:05)');
  assert.equal(h.host.State.passage, 'Temple Scriptorium Sneak');
  h.clickLink('Leave');
  assert.equal(h.host.State.passage, 'Temple');
  h.sandbox.exit();

  // 3) Temple Calligraphy Intro -> Copy -> Temple Scriptorium -> Cloister
  res = h.facade.launch('dol-0.5.13.8:passage:temple-calligraphy-intro');
  assert.equal(res.ok, true);
  h.clickLink('Make a copy (1:00)');
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Temple Scriptorium');
  assert.equal(h.host.V.temple_calligraphy, 2);
  h.clickLink('Exit to the cloister');
  assert.equal(h.host.State.passage, 'Temple Cloister');
  h.sandbox.exit();

  // 4) Temple Calligraphy levels 1..10 (including level 6 Agree, level 9 Resist, level 10 Ask -> 11)
  res = h.facade.launch('dol-0.5.13.8:passage:temple-calligraphy');
  assert.equal(res.ok, true);
  for (let lvl = 1; lvl <= 10; lvl += 1) {
    assert.equal(h.host.V.temple_calligraphy, lvl);
    if (lvl >= 9) {
      h.clickLink('Lick the tip of your quill');
      h.clickLink('Begin');
    } else {
      h.clickLink('Begin');
    }
    if (lvl === 6) h.clickLink('Agree');
    else if (lvl === 9) h.clickLink('Resist');
    else if (lvl === 10) h.clickLink('Ask the text to stay put');
    if (lvl < 10) delete h.host.V.daily.temple_calligraphy; // simulate advancing to next day
    h.clickLink('Next');
    assert.equal(h.host.State.passage, 'Temple Scriptorium');
    assert.equal(h.host.V.temple_calligraphy, lvl + 1);
    if (lvl < 10) {
      h.clickLink('Practise calligraphy (1:00)');
    }
  }
  assert.equal(h.host.V.feats.currentSave['Nothing Copied'], undefined); // suppressed in sandbox
  h.sandbox.exit();
  assert.deepEqual(h.host.V, baselineV);

  // 5) Temple Scribe -> Temple Scribe 2 -> Temple Scriptorium -> Temple
  res = h.facade.launch('dol-0.5.13.8:passage:temple-scribe');
  assert.equal(res.ok, true);
  assert.equal(h.host.V.temple_calligraphy, 11);
  h.clickLink('Lick the tip of your quill');
  h.clickLink('Begin');
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Temple Scriptorium');
  h.clickLink('Exit to the public hall');
  assert.equal(h.host.State.passage, 'Temple');
  h.sandbox.exit();
  assert.deepEqual(h.host.V, baselineV);
});

test('Slice 3: Halloween Pumpkin Competition L2 recipes isolate October date, pumpkin inventory, Kylar branches, and Oct 30 competition', () => {
  const events = loadCatalogEvents();
  const byId = new Map(events.map(e => [e.eventId, e]));
  const pumpkinIds = [
    'dol-0.5.13.8:passage:moor-pumpkin',
    'dol-0.5.13.8:passage:park-pumpkin',
    'dol-0.5.13.8:passage:park-pumpkin-seller',
    'dol-0.5.13.8:passage:park-pumpkin-oral',
    'dol-0.5.13.8:passage:park-pumpkin-athletics',
    'dol-0.5.13.8:passage:park-pumpkin-skulduggery',
    'dol-0.5.13.8:passage:park-pumpkin-practise',
    'dol-0.5.13.8:passage:library-pumpkin',
    'dol-0.5.13.8:passage:temple-scriptorium-pumpkin',
    'dol-0.5.13.8:passage:park-pumpkin-kylar',
    'dol-0.5.13.8:passage:domus-pumpkins',
    'dol-0.5.13.8:passage:park-pumpkin-competition',
    'dol-0.5.13.8:passage:park-pumpkin-competition-kylar',
  ];
  for (const id of pumpkinIds) {
    const entry = byId.get(id);
    assert.ok(entry, `missing pumpkin entry ${id}`);
    assert.equal(entry.playabilityTier, 'L2', `${id} must be L2`);
  }

  const h = createDoLMockHost({ ...createMinePassages(), ...createScriptoriumPassages(), ...createHalloweenPassages() });
  const baselineV = structuredClone(h.host.V);
  const baselineMonth = h.host.Time.month;
  const baselineMonthDay = h.host.Time.monthDay;
  const baselineHour = h.host.Time.hour;

  // 1) Moor Pumpkin -> learns pumpkin seed -> Moor
  let res = h.facade.launch('dol-0.5.13.8:passage:moor-pumpkin');
  assert.equal(res.ok, true);
  assert.equal(h.host.Time.month, 10);
  assert.equal(h.host.V.plants_known.includes('pumpkin'), true);
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Moor');
  assert.equal(h.sandbox.exit().ok, true);
  assert.equal(h.host.Time.month, baselineMonth);
  assert.deepEqual(h.host.V, baselineV);

  // 2) Park Pumpkin -> Buy -> Park -> Pumpkin carving -> Call Kylar over -> Need 5 pumpkins -> Practise
  res = h.facade.launch('dol-0.5.13.8:passage:park-pumpkin');
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(h.host.V.halloween, 1);
  h.clickLink('Buy pumpkin');
  h.clickLink('Next'); // Park
  assert.equal(h.host.State.passage, 'Park');
  h.clickLink('Pumpkin carving'); // Park Pumpkin hub
  h.clickLink('Call Kylar over');
  h.clickLink('Say you want to win the pumpkin carving competition');
  h.clickLink('Ask for pumpkins (0:03)');
  h.clickLink('Thank him');
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Park Pumpkin');
  assert.equal(h.host.V.foodstuff.pumpkin.amount >= 8, true);
  h.clickLink('Practice pumpkin carving (1:00)');
  assert.match(h.getView().text, /Practice Progress: 10%/);
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Park');
  assert.equal(h.sandbox.exit().ok, true);
  assert.deepEqual(h.host.V, baselineV);

  // 3) Seller / Oral / Athletics / Skulduggery + Library + Temple Scriptorium Pumpkin + Domus Pumpkins
  for (const [id, linkLabel, expectedEnd] of [
    ['dol-0.5.13.8:passage:park-pumpkin-seller', 'Buy a pumpkin', 'Park'],
    ['dol-0.5.13.8:passage:park-pumpkin-oral', 'Next', 'Park'],
    ['dol-0.5.13.8:passage:park-pumpkin-athletics', 'Next', 'Park'],
    ['dol-0.5.13.8:passage:park-pumpkin-skulduggery', 'Next', 'Park'],
    ['dol-0.5.13.8:passage:library-pumpkin', 'Next', 'School Library'],
    ['dol-0.5.13.8:passage:temple-scriptorium-pumpkin', 'Next', 'Temple Scriptorium'],
    ['dol-0.5.13.8:passage:domus-pumpkins', 'Next', 'Domus Street'],
  ]) {
    res = h.facade.launch(id);
    assert.equal(res.ok, true, `${id}: ${JSON.stringify(res)}`);
    h.clickLink(linkLabel);
    if (h.host.State.passage === 'Park Pumpkin Buy' || h.host.State.passage === 'Park Pumpkin Oral Finish') {
      h.clickLink('Next');
    }
    assert.equal(h.host.State.passage, expectedEnd);
    assert.equal(h.sandbox.exit().ok, true);
  }
  assert.deepEqual(h.host.V, baselineV);

  // 4) Oct 30 Competition Win branch (feat suppressed in sandbox, money & date restored)
  res = h.facade.launch('dol-0.5.13.8:passage:park-pumpkin-competition');
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(h.host.Time.month, 10);
  assert.equal(h.host.Time.monthDay, 30);
  assert.equal(h.host.Time.hour >= 6, true);
  h.clickLink('Begin');
  h.clickLink('Next');
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Park Pumpkin Competition Won');
  assert.equal(h.host.V.feats.currentSave['Pumpkin Master'], undefined); // suppressed in sandbox
  h.clickLink('Say knowing history is important');
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Park');
  assert.equal(h.sandbox.exit().ok, true);
  assert.equal(h.host.Time.month, baselineMonth);
  assert.equal(h.host.Time.monthDay, baselineMonthDay);
  assert.equal(h.host.Time.hour, baselineHour);
  assert.deepEqual(h.host.V, baselineV);

  // 5) Oct 30 Competition Kylar branch
  res = h.facade.launch('dol-0.5.13.8:passage:park-pumpkin-competition-kylar');
  assert.equal(res.ok, true, JSON.stringify(res));
  h.clickLink('Next');
  h.clickLink('Next');
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Park Pumpkin Competition Kylar High');
  h.clickLink('Say yes');
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Park');
  assert.equal(h.sandbox.exit().ok, true);
  assert.deepEqual(h.host.V, baselineV);
});

test('Slice 4: All Mine sub-pools, Park Pumpkin Kylar, fail-closed guards, and cross-domain sequential sandbox isolation', () => {
  const h = createDoLMockHost({ ...createMinePassages(), ...createScriptoriumPassages(), ...createHalloweenPassages() });
  const baselineV = structuredClone(h.host.V);
  const baselineMonth = h.host.Time.month;
  const baselineMonthDay = h.host.Time.monthDay;

  // 1) Mine job intros + pool-pin branches across mining/minecarts/cleaning/night/explore
  const mineSteps = [
    ['dol-0.5.13.8:passage:mine-job-mining-intro', [['Next', 'Mine Job Mining']]],
    ['dol-0.5.13.8:passage:mine-job-minecarts-intro', [['Next', 'Mine Job Minecarts']]],
    ['dol-0.5.13.8:passage:mine-job-cleaning-intro', [['Next', 'Mine Job Cleaning']]],
    ['dol-0.5.13.8:pool:mine-job-mining-event:favor', [['Take the blame', 'Mine Job Mining Favor'], ['Next', 'Mine Job Mining']]],
    ['dol-0.5.13.8:pool:mine-job-minecarts-event:dust', [['Knock the pile off', 'Mine Job Minecarts Dust'], ['Leave', 'Mine Job Minecarts']]],
    ['dol-0.5.13.8:pool:mine-job-minecarts-event:bomb', [['Next', 'Mine Job Minecarts']]],
    ['dol-0.5.13.8:pool:mine-job-minecarts-event:clothes', [['Give him your clothes', 'Mine Job Minecarts Clothes'], ['Next', 'Mine Job Minecarts']]],
    ['dol-0.5.13.8:pool:mine-job-minecarts-event:control', [['Climb in', 'Mine Job Minecarts Climb'], ['Let it continue', 'Mine Job Minecarts Cart Free'], ['Next', 'Mine Job Minecarts Escape']]],
    ['dol-0.5.13.8:pool:mine-job-cleaning-events:dress-up', [['Steal the bottle', 'Mine Job Cleaning Sundress'], ['Climb', 'Mine Job Cleaning Sundress Climb'], ['Next', 'Mine Job Cleaning']]],
    ['dol-0.5.13.8:pool:mine-job-cleaning-events:map', [['Next', 'Mine Job Cleaning']]],
    ['dol-0.5.13.8:pool:mine-job-cleaning-events:firework', [['Set off the fireworks', 'Mine Job Cleaning Firework'], ['Next', 'Mine Job Cleaning']]],
    ['dol-0.5.13.8:pool:mine-night-talk:request', [['Next', 'Mine Night']]],
    ['dol-0.5.13.8:pool:mine-night-talk:eavesdrop', [['Listen in', 'Mine Night Eavesdrop'], ['Next', 'Mine Night']]],
    ['dol-0.5.13.8:pool:mine-night-talk:cheer', [['Flirt', 'Mine Night Flirt'], ['Next', 'Mine Night']]],
    ['dol-0.5.13.8:pool:mine-explore:tentacles', [['Struggle', 'Mine']]],
    ['dol-0.5.13.8:pool:mine-explore:gem', [['Attempt to mine it (0:30)', 'Mine Gem'], ['Return to the entrance', 'Mine']]],
    ['dol-0.5.13.8:pool:mine-explore:collapsed', [['Recover', 'Mine Collapse Intro'], ['Leave', 'Mine']]],
  ];

  for (const [id, clicks] of mineSteps) {
    const res = h.facade.launch(id);
    assert.equal(res.ok, true, `${id}: ${JSON.stringify(res)}`);
    for (const [label, expectedPassage] of clicks) {
      h.clickLink(label);
      assert.equal(h.host.State.passage, expectedPassage, `${id} -> ${label}`);
    }
    assert.equal(h.sandbox.exit().ok, true, `${id} sandbox exit`);
    assert.deepEqual(h.host.V, baselineV, `${id} leaked state`);
  }

  // 2) Direct Park Pumpkin Kylar -> Kylar Win -> Ask him to share -> Park
  let res = h.facade.launch('dol-0.5.13.8:passage:park-pumpkin-kylar');
  assert.equal(res.ok, true, JSON.stringify(res));
  h.clickLink("Say you'd be impressed if Kylar won");
  h.clickLink('Ask him to share');
  assert.equal(h.host.V.halloween_pumpkin_kylar, 'kylar');
  assert.equal(h.host.V.foodstuff.pumpkin.amount, 6);
  h.clickLink('Next');
  assert.equal(h.host.State.passage, 'Park');
  assert.equal(h.sandbox.exit().ok, true);
  assert.equal(h.host.Time.month, baselineMonth);
  assert.deepEqual(h.host.V, baselineV);

  // 3) Sequential cross-domain sandbox transitions: Mines -> Temple Scriptorium -> Halloween
  for (const [id, firstLink] of [
    ['dol-0.5.13.8:passage:mine-revolt', 'Next'],
    ['dol-0.5.13.8:passage:temple-calligraphy', 'Lick the tip of your quill'],
    ['dol-0.5.13.8:passage:park-pumpkin-competition', 'Begin'],
  ]) {
    res = h.facade.launch(id);
    assert.equal(res.ok, true, id);
    h.clickLink(firstLink);
    assert.equal(h.sandbox.exit().ok, true, id);
    assert.equal(h.host.State.passage, 'Bedroom');
    assert.equal(h.host.Time.month, baselineMonth);
    assert.equal(h.host.Time.monthDay, baselineMonthDay);
    assert.deepEqual(h.host.V, baselineV);
  }

  // 4) Fail-closed: R2 live confirmation declined leaves live state & passage untouched
  h.host.confirm = () => false;
  res = h.facade.launch('dol-0.5.13.8:passage:park-pumpkin-oral', { mode: 'live' });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'confirmation-required');
  assert.equal(h.host.State.passage, 'Bedroom');
  assert.equal(h.host.V.sexstart, undefined);
  assert.deepEqual(h.host.V, baselineV);
  h.host.confirm = () => true;

  // 5) Fail-closed: absent pool-pin guard fails with pool-pin-target-absent and restores state
  const events = loadCatalogEvents();
  const cleaningFood = structuredClone(events.find(e => e.eventId === 'dol-0.5.13.8:pool:mine-job-cleaning-events:food-sabotage'));
  cleaningFood.trigger = { ...cleaningFood.trigger, pinId: 'nonexistent_guard_target', event: 'nonexistent_guard_target', target: 'nonexistent_guard_target' };
  res = h.runner.launch(cleaningFood, { mode: 'sandbox' });
  assert.equal(res.ok, false);
  assert.equal(res.rolledBack, true);
  assert.equal(h.sandbox.getState().active, false);
  assert.equal(h.host.State.passage, 'Bedroom');
  assert.deepEqual(h.host.V, baselineV);

  // 6) Fail-closed: missing target passage returns conditions-unresolved with zero mutation
  const noPassageHost = createDoLMockHost({ Bedroom: { render: () => ({ text: 'Bedroom', links: [] }) } });
  const baseNoPassage = structuredClone(noPassageHost.host.V);
  res = noPassageHost.facade.launch('dol-0.5.13.8:passage:temple-scriptorium-lock');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'conditions-unresolved');
  assert.equal(noPassageHost.host.State.passage, 'Bedroom');
  assert.deepEqual(noPassageHost.host.V, baseNoPassage);
});
