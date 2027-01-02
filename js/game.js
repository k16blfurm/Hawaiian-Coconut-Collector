import { createScene } from './scene.js';

// ---------------------------------------------------------------------------
// Hawaiian Clicker — game logic (v5)
// You are a character on the island. Click your character to forage ʻai by
// hand. Buildings are work sites: you HIRE WORKERS for them (each building
// holds a limited number) and visible worker figures appear to collect.
// Upgrades live in a tech TREE (in the menu): TIERED TOOLS (knife/hoe/net/
// sickle) you upgrade repeatedly to boost a resource's yield, plus global
// blessings and island expansion. Day/night cycle. Pause/reset via menu.
// ---------------------------------------------------------------------------

const SAVE_KEY = 'hawaiian-c…e-v1';

// --- buildings (work sites) ---------------------------------------------------
// baseCost      : ʻai to place one more
// workerCap     : how many workers a single building of this type can hold
// perWorker     : base ʻai / second each assigned worker collects
// workerBaseCost: ʻai to hire the first worker of this type (scales per hire)
const BUILDINGS = [
  { id: 'palm',     name: 'Coconut Palm',  haw: 'Niu',       baseCost: 15,     workerCap: 2, perWorker: 0.5, workerBaseCost: 20 },
  { id: 'taro',     name: 'Taro Patch',    haw: 'Loʻi Kalo', baseCost: 100,    workerCap: 3, perWorker: 1.2, workerBaseCost: 120 },
  { id: 'canoe',    name: 'Fishing Canoe', haw: 'Waʻa',      baseCost: 550,    workerCap: 2, perWorker: 6,   workerBaseCost: 600 },
  { id: 'fishpond', name: 'Fishpond',      haw: 'Loko Iʻa',  baseCost: 3200,   workerCap: 4, perWorker: 18,  workerBaseCost: 3000 },
  { id: 'farm',     name: 'Garden Farm',   haw: 'Māla ʻAi',  baseCost: 18000,  workerCap: 3, perWorker: 70,  workerBaseCost: 15000 },
  { id: 'village', name: 'Village', haw: 'Ahupuaʻa', baseCost: 120000, workerCap: 5, perWorker: 260, workerBaseCost: 100000 },
];
const COST_GROWTH = 1.15;

// --- defense units (muster them to repel the raiders) -------------------------
const DEFENSES = [
  { id: 'tower',    name: 'Watchtower', haw: 'Hale Kīʻi',  baseCost: 300,    power: 12 },
  { id: 'warrior',  name: 'Warrior',    haw: 'Lawaiʻa',    baseCost: 800,    power: 26 },
  { id: 'kahuna',   name: 'Kahuna',     haw: 'Kahuna',     baseCost: 2600,   power: 55 },
  { id: 'rifleman', name: 'Rifleman',   haw: 'Māʻa ʻIli',  baseCost: 8000,   power: 110 },
  { id: 'cannon',   name: 'Cannon',     haw: 'Pū',         baseCost: 26000,  power: 260 },
  { id: 'ship',     name: 'War Ship',   haw: 'Waʻa Hakā',  baseCost: 90000,  power: 560 },
];
const DEF_COST_GROWTH = 1.35;
// rival islands on the horizon — island wars: capture them for steady ʻai income
const RIVALS = [
  { name: 'Motu Ara',  haw: 'the little islet',  strength: 40,  cps: 6 },
  { name: 'Motu Noe',  haw: 'the eager one',     strength: 90,  cps: 14 },
  { name: 'Motu Hema', haw: 'the southern land', strength: 160, cps: 30 },
  { name: 'Motu Waʻa', haw: 'the timber isle',   strength: 260, cps: 60 },
  { name: 'Motu Lālā', haw: 'the slow one',      strength: 400, cps: 120 },
];
const WORKER_GROWTH = 1.4;
const EXPAND_BASE = 600, EXPAND_GROWTH = 1.7, EXPAND_RADIUS = 4, EXPAND_BOOST = 1.05;
// day/night clock — a long pleasant day and a short night. timeOfDay phase:
// night = [0.85,1) ∪ [0,0.20); day = [0.20,0.85). Piecewise speeds so the day
// lasts ~10 min and the night ~1 min.
const DAY_SECONDS = 600, NIGHT_SECONDS = 60;
const DAY_FRACTION = 0.65, NIGHT_FRACTION = 0.35;
const DAY_SPEED = DAY_FRACTION / DAY_SECONDS;
const NIGHT_SPEED = NIGHT_FRACTION / NIGHT_SECONDS;
function isNight(t) { return t < 0.20 || t >= 0.85; }

// --- tiered tools (upgrade repeatedly; each tier boosts its resource's yield) --
// A tool has 4 tiers. Buying tier N multiplies its target resources' worker
// yield. Tiers are strictly sequential — you must own tier N-1 first.
const TOOLS = [
  { id: 'knife', name: 'Knife', haw: 'Wuhu', targets: ['palm'],
    desc: 'Sharpens your harvesting — palm workers collect more ʻai.',
    tiers: [
      { name: 'Sharpened', mult: 1.3, cost: 150 },
      { name: 'Fine',      mult: 1.6, cost: 1200 },
      { name: 'Keen',      mult: 2.0, cost: 8000 },
      { name: 'Legendary', mult: 2.6, cost: 60000 },
    ] },
  { id: 'net', name: 'Fishing Net', haw: 'Muku', targets: ['canoe', 'fishpond'],
    desc: 'Better nets — canoe & fishpond workers land more ʻai.',
    tiers: [
      { name: 'Improved',  mult: 1.3, cost: 1500 },
      { name: 'Woven',     mult: 1.6, cost: 12000 },
      { name: 'Keen',      mult: 2.0, cost: 90000 },
      { name: 'Legendary', mult: 2.6, cost: 600000 },
    ] },
  { id: 'hoe', name: 'Hoe', haw: 'ʻOʻō', targets: ['taro', 'farm'],
    desc: 'Tills the soil — taro & farm workers grow more ʻai.',
    tiers: [
      { name: 'Sharpened', mult: 1.3, cost: 500 },
      { name: 'Fine',      mult: 1.6, cost: 4000 },
      { name: 'Keen',      mult: 2.0, cost: 30000 },
      { name: 'Legendary', mult: 2.6, cost: 220000 },
    ] },
  { id: 'sickle', name: 'Sickle', haw: 'Maʻa', targets: ['village'],
    desc: 'Harvests the village — village workers gather more ʻai.',
    tiers: [
      { name: 'Sharpened', mult: 1.3, cost: 5000 },
      { name: 'Fine',      mult: 1.6, cost: 45000 },
      { name: 'Keen',      mult: 2.0, cost: 350000 },
      { name: 'Legendary', mult: 2.6, cost: 2400000 },
    ] },
];

// --- upgrade tech-tree (hub + branches with dependencies) ---------------------
// Node kinds: a TOOL node (tiered, upgrade repeatedly), 'global' blessings, the
// repeatable 'expand', and the hub. x/y are layout coords in the SVG viewBox
// (0 0 460 640); hub at center.
const TREE = [
  { id: 'hub', hub: true, name: 'ʻĀina', desc: 'Place buildings, hire workers, and expand the island.', x: 230, y: 260 },

  // tiered tools — one branch each, hanging off the hub
  { id: 'knife',  tool: 'knife',  parent: 'hub', desc: 'Sharpen your knife — palm workers collect more.',   x: 115, y: 140 },
  { id: 'net',    tool: 'net',    parent: 'hub', desc: 'Improve your nets — canoe & fishpond workers land more.', x: 345, y: 140 },
  { id: 'hoe',    tool: 'hoe',    parent: 'hub', desc: 'Till the soil — taro & farm workers grow more.',    x: 115, y: 330 },
  { id: 'sickle', tool: 'sickle', parent: 'hub', desc: 'Sharpen the sickle — village workers gather more.', x: 345, y: 330 },

  // global blessings
  { id: 'chief', name: "Chief's Blessing", haw: 'Hoʻōnā', cost: 90000, parent: 'hub',
    desc: 'All workers +25% ʻai.', x: 230, y: 400 },
  { id: 'grove', name: 'Sacred Grove', haw: 'Ulu', cost: 150000, parent: 'chief',
    fx: 'grove', desc: 'All workers +25% ʻai; a sacred grove rises.', x: 380, y: 400 },
  { id: 'feast', name: 'Feast Day', haw: 'ʻAha ʻAi', cost: 400000, parent: 'chief',
    desc: 'All workers +20% ʻai.', x: 230, y: 480 },
  { id: 'guardian', name: 'Guardian Tides', cost: 900000, parent: 'feast',
    desc: 'All workers +20% ʻai.', x: 360, y: 540 },
  { id: 'ancestral', name: 'Ancestral Light', cost: 2000000, parent: 'guardian',
    desc: 'All workers +30% ʻai.', x: 230, y: 600 },

  // island growth (repeatable)
  { id: 'expand', name: 'Expand Island', haw: 'Hoʻanaʻa', repeatable: true, parent: 'hub',
    desc: 'The island grows · all workers +5% ʻai.', x: 230, y: 60 },
];

// --- defense tech tree (a second tree — all about protecting the island) ------
const DEFENSE_TREE = [
  { id: 'dhub', hub: true, name: 'Defenders', desc: 'Upgrades that protect the island from raiders.', x: 230, y: 70 },

  { id: 'watchtower', name: 'Watchtower', haw: 'Hale Kīʻi', cost: 250000, parent: 'dhub',
    desc: 'Lookouts spot raiders early — they are 40% less likely to come.', x: 115, y: 190 },
  { id: 'palisade', name: 'Palisade Walls', haw: 'Pā', cost: 600000, parent: 'watchtower',
    desc: 'Walls and trenches — raiders steal 45% less ʻai.', x: 115, y: 310 },
  { id: 'warparty', name: 'War Party', haw: 'Lawaiʻa', cost: 1500000, parent: 'palisade',
    desc: 'Your war party drives raiders off within 12s of landing.', x: 115, y: 430 },

  { id: 'training', name: 'Training Grounds', haw: 'ʻAʻau', cost: 400000, parent: 'dhub',
    desc: 'Drills and discipline — all defense power +25%.', x: 345, y: 190 },
  { id: 'bastion', name: 'Bastions', haw: 'Pā Hua', cost: 1000000, parent: 'training',
    desc: 'Fortified strongpoints — raiders are 20% weaker.', x: 345, y: 310 },
];
// merge tool data into their tree nodes
const toolById = {};
for (const t of TOOLS) toolById[t.id] = t;
for (const n of TREE) {
  if (n.tool) {
    const t = toolById[n.tool];
    n.name = t.name; n.haw = t.haw; n.tiers = t.tiers; n.targets = t.targets;
  }
}

// --- state ---------------------------------------------------------------------
const state = {
  food: 0, totalFood: 0, clicks: 0,
  clickBase: 1,
  owned: {},      // buildings placed, per type
  workers: {},    // workers hired, per type (capped by owned * workerCap)
  upgrades: {},   // tree upgrade id -> purchased (blessings, expand)
  tools: {},      // tiered tool id -> current tier (0 = not owned)
  defense: {},    // defense unit id -> count raised
  islandExpands: 0,
  placements: [], // { type, x, z }
  timeOfDay: 0.30, // 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
  day: 1,
  freeWorkers: 0,   // travelers with no open slot become free workers (+5% ʻai each)
  buffRemaining: 0, // seconds left of a temporary ×1.5 "blessed" multiplier
  won: false,       // endgame reached (lifetime ʻai milestone)
  weather: { kind: null, remaining: 0 },  // active weather event (storm / tsunami / volcano)
  washedOut: { id: null, remaining: 0 },  // a building knocked offline by a tsunami
  rivals: [],                             // island-war progress (filled in just below)
};
BUILDINGS.forEach(b => { state.owned[b.id] = 0; state.workers[b.id] = 0; });
DEFENSES.forEach(d => { state.defense[d.id] = 0; });
state.rivals = RIVALS.map(() => ({ captured: false }));

let placingType = null;    // building id currently being placed
let paused = false;
let resetting = false;     // true while a reset is tearing the save down

// --- derived values (computed from the purchased-upgrade/tool set) ------------
const has = (id) => !!state.upgrades[id];
function buildingById(id) { return BUILDINGS.find(b => b.id === id); }
function toolTier(id) { return state.tools[id] || 0; }
// yield multiplier from tiered tools that target a building type
function toolYield(id) {
  let m = 1;
  for (const n of TREE) {
    if (!n.tool || !n.targets || !n.targets.includes(id)) continue;
    const tier = toolTier(n.tool);
    if (tier > 0) m *= toolById[n.tool].tiers[tier - 1].mult;
  }
  return m;
}
// global multiplier from blessings + island expansions
function globalMult() {
  let m = 1;
  if (has('chief')) m *= 1.25;
  if (has('grove')) m *= 1.25;
  if (has('feast')) m *= 1.2;
  if (has('guardian')) m *= 1.2;
  if (has('ancestral')) m *= 1.3;
  m *= 1 + (state.freeWorkers || 0) * 0.05;  // travelers with no open slot: +5% each
  if (state.buffRemaining > 0) m *= 1.5;      // temporary blessing from the gods
  m *= Math.pow(EXPAND_BOOST, state.islandExpands); // each island expansion: +5% ʻai
  return m;
}
function assignedWorkers(id) {
  const b = buildingById(id);
  return Math.min(state.workers[id] || 0, (state.owned[id] || 0) * b.workerCap);
}
function clickPower() { return state.clickBase * globalMult(); }
function cps() {
  const g = globalMult();
  let sum = 0;
  for (const b of BUILDINGS) {
    if (state.washedOut.id === b.id && state.washedOut.remaining > 0) continue;  // washed out by a tsunami
    sum += assignedWorkers(b.id) * b.perWorker * toolYield(b.id);
  }
  return sum * g * weatherMult() + rivalIncome();   // storms slow ʻai; captured rivals pay steadily
}
function buildingCost(b) { return Math.ceil(b.baseCost * Math.pow(COST_GROWTH, state.owned[b.id])); }
function defenseCost(d) { return Math.ceil(d.baseCost * Math.pow(DEF_COST_GROWTH, state.defense[d.id] || 0)); }
function defensePower() {
  let p = 0;
  for (const d of DEFENSES) p += (state.defense[d.id] || 0) * d.power;
  if (has('training')) p *= 1.25;   // Training Grounds: +25% defense power
  return p;
}
function raiderStrength() {
  let s = 20 + state.day * 6;                      // raiders grow tougher each day
  if (has('bastion')) s *= 0.8;                    // Bastions: raiders 20% weaker
  return Math.round(s);
}
function expandCost() { return Math.ceil(EXPAND_BASE * Math.pow(EXPAND_GROWTH, state.islandExpands)); }
function workerCost(id) {
  const b = buildingById(id);
  return Math.ceil(b.workerBaseCost * Math.pow(WORKER_GROWTH, state.workers[id] || 0));
}
function workerRate(id) { // ʻai/s one worker at this building currently makes
  const b = buildingById(id);
  return b.perWorker * toolYield(id) * globalMult();
}
function fmtPct(m) { return Math.round((m - 1) * 100) + '%'; }
function fmt(n) {
  if (n < 1000) {
    const s = n < 10 ? n.toFixed(1) : Math.floor(n).toString();
    return s.replace(/\.0$/, '');
  }
  const units = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  let u = -1, v = n;
  while (v >= 999.5 && u < units.length - 1) { v /= 1000; u++; }   // epsilon: float-safe at exact power boundaries
  if (v >= 999.5) return n.toExponential(2).replace('e+', 'e');   // beyond Dc — scientific notation
  let s = v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s + units[u];
}

// --- save / load ---------------------------------------------------------------
function save() {
  if (resetting) return;   // don't re-write the save we just cleared on reset
  try {
    const data = {
      food: state.food, totalFood: state.totalFood, clicks: state.clicks, clickBase: state.clickBase,
      owned: state.owned, workers: state.workers,
      upgrades: state.upgrades, tools: state.tools, defense: state.defense, islandExpands: state.islandExpands, placements: state.placements,
      timeOfDay: state.timeOfDay, day: state.day,
      freeWorkers: state.freeWorkers, buffRemaining: state.buffRemaining, won: state.won,
      weather: state.weather, washedOut: state.washedOut, rivals: state.rivals,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) { /* storage unavailable — game keeps running */ }
}
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    Object.assign(state, data);
    // fill defaults for any building an older save didn't know about
    BUILDINGS.forEach(b => {
      if (state.owned[b.id] === undefined) state.owned[b.id] = 0;
      if (state.workers[b.id] === undefined) state.workers[b.id] = 0;
    });
    if (!state.upgrades || typeof state.upgrades !== 'object') state.upgrades = {};
    if (!state.tools || typeof state.tools !== 'object') state.tools = {};
    if (!state.defense || typeof state.defense !== 'object') state.defense = {};
    DEFENSES.forEach(d => { if (state.defense[d.id] === undefined) state.defense[d.id] = 0; });
    if (!Array.isArray(state.placements)) state.placements = [];
    // day/night clock defaults (older saves won't have these)
    if (typeof state.timeOfDay !== 'number' || state.timeOfDay < 0 || state.timeOfDay >= 1) state.timeOfDay = 0.30;
    if (typeof state.day !== 'number' || state.day < 1) state.day = 1;
    if (typeof state.freeWorkers !== 'number' || state.freeWorkers < 0) state.freeWorkers = 0;
    if (typeof state.buffRemaining !== 'number' || state.buffRemaining < 0) state.buffRemaining = 0;
    if (typeof state.won !== 'boolean') state.won = false;
    // weather / island-war state (older saves won't have these)
    if (!state.weather || typeof state.weather !== 'object') state.weather = { kind: null, remaining: 0 };
    if (typeof state.weather.kind !== 'string') state.weather.kind = null;
    if (typeof state.weather.remaining !== 'number' || state.weather.remaining < 0) state.weather.remaining = 0;
    if (!state.washedOut || typeof state.washedOut !== 'object') state.washedOut = { id: null, remaining: 0 };
    if (typeof state.washedOut.id !== 'string') state.washedOut.id = null;
    if (typeof state.washedOut.remaining !== 'number' || state.washedOut.remaining < 0) state.washedOut.remaining = 0;
    if (!Array.isArray(state.rivals)) state.rivals = [];
    for (let i = 0; i < RIVALS.length; i++) {
      if (!state.rivals[i] || typeof state.rivals[i] !== 'object') state.rivals[i] = { captured: false };
      if (typeof state.rivals[i].captured !== 'boolean') state.rivals[i].captured = false;
    }
    // migrate legacy islandUpgrades into the unified upgrades map
    if (state.islandUpgrades) {
      for (const id of ['fertile', 'grove', 'chief', 'net', 'hoe', 'knife', 'oil']) {
        if (state.islandUpgrades[id]) state.upgrades[id] = true;
      }
      delete state.islandUpgrades;
    }
    // v5: tiered tools replace the old one-shot speed/yield upgrades. Keep only
    // the global blessings; drop retired node ids (players re-buy tools).
    const keep = new Set(['chief', 'grove', 'feast', 'guardian', 'ancestral', 'watchtower', 'palisade', 'warparty', 'training', 'bastion']);
    for (const id of Object.keys(state.upgrades)) if (!keep.has(id)) delete state.upgrades[id];
    // clamp tool tiers to a valid range
    for (const t of TOOLS) {
      const tier = state.tools[t.id] || 0;
      state.tools[t.id] = Math.max(0, Math.min(t.tiers.length, tier));
    }
    // drop fields retired in v4
    delete state.buildMult; delete state.globalMult; delete state.clickMult;
  } catch (e) { /* fresh start */ }
}

// --- UI ------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
function svgEl(name, attrs) {
  const e = document.createElementNS(SVG_NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}

function renderShop() {
  const shop = $('shop');
  shop.innerHTML = '';
  for (const b of BUILDINGS) {
    const cost = buildingCost(b);
    const row = document.createElement('button');
    row.className = 'shop-row' + (placingType === b.id ? ' placing' : '');
    row.disabled = (state.food < cost && placingType !== b.id) || paused;
    const owned = state.owned[b.id] || 0;
    row.innerHTML = `
      <span class="row-name">${b.name} <em>${b.haw}</em></span>
      <span class="row-meta">${owned} placed${owned ? ' · hire workers below' : ''}</span>
      <span class="row-cost">${fmt(cost)} ʻai</span>`;
    row.addEventListener('click', () => startPlacementFor(b));
    shop.appendChild(row);
  }
}

function renderWorkers() {
  const el = $('workersShop');
  el.innerHTML = '';
  let anyOwned = false;
  for (const b of BUILDINGS) {
    const owned = state.owned[b.id] || 0;
    if (owned <= 0) continue;
    anyOwned = true;
    const cap = owned * b.workerCap;
    const hired = state.workers[b.id] || 0;
    const atCap = hired >= cap;
    const row = document.createElement('button');
    row.className = 'shop-row';
    const cost = workerCost(b.id);
    row.disabled = atCap || state.food < cost || paused;
    row.innerHTML = `
      <span class="row-name">${b.name} workers <em>${hired}/${cap}</em></span>
      <span class="row-meta">${atCap ? 'all hired' : '+' + fmt(workerRate(b.id)) + '/s each'}</span>
      <span class="row-cost">${atCap ? '—' : fmt(cost) + ' ʻai'}</span>`;
    if (!atCap) row.addEventListener('click', () => hireWorker(b.id));
    el.appendChild(row);
  }
  if (!anyOwned) {
    const d = document.createElement('div');
    d.className = 'row-meta';
    d.style.padding = '4px 2px';
    d.textContent = 'Place a building first, then hire workers for it.';
    el.appendChild(d);
  }
}

function renderDefense() {
  const el = $('defenseShop');
  if (!el) return;
  el.innerHTML = '';
  const power = defensePower();
  const strength = raiderStrength();
  for (const d of DEFENSES) {
    const cost = defenseCost(d);
    const owned = state.defense[d.id] || 0;
    const row = document.createElement('button');
    row.className = 'shop-row';
    row.disabled = state.food < cost || paused;
    row.innerHTML = `
      <span class="row-name">${d.name} <em>${d.haw}</em></span>
      <span class="row-meta">${owned ? owned + ' raised' : '+' + d.power + ' power'}</span>
      <span class="row-cost">${fmt(cost)} ʻai</span>`;
    row.addEventListener('click', () => buyDefense(d.id));
    el.appendChild(row);
  }
  const summary = document.createElement('div');
  summary.className = 'row-meta';
  summary.style.padding = '4px 2px';
  summary.textContent = state.day >= 3
    ? 'Power ' + fmt(power) + (power >= strength ? ' — raiders will be repelled' : ' — raiders (strength ' + fmt(strength) + ') may loot!')
    : 'Raiders come from day 3 — muster defenses now.';
  el.appendChild(summary);
}

// --- weather & island wars -----------------------------------------------------
function weatherMult() {
  // a storm keeps the workers sheltering — half ʻai while it rages
  return (state.weather.kind === 'storm' && state.weather.remaining > 0) ? 0.5 : 1;
}
function rivalIncome() {
  let s = 0;
  for (let i = 0; i < RIVALS.length; i++) if (state.rivals[i] && state.rivals[i].captured) s += RIVALS[i].cps;
  return s;
}
function capturedRivals() { return state.rivals.filter(r => r && r.captured).length; }
function warCost() { return Math.ceil(4000 * Math.pow(1.7, capturedRivals())); }
function pickWeather() {
  const r = Math.random();
  return r < 0.4 ? 'storm' : r < 0.72 ? 'tsunami' : 'volcano';
}
function triggerWeather() {
  const kind = pickWeather();
  const duration = kind === 'storm' ? 45 : kind === 'tsunami' ? 30 : 22;
  state.weather = { kind, remaining: duration };
  scene.startWeather(kind, duration);
  const cx = window.innerWidth * 0.5;
  if (kind === 'storm') {
    floatText('🌧 A storm rolls in — workers shelter, ʻai halved', cx, window.innerHeight * 0.25);
    if (scene.eventCount() < 4) scene.spawnEvent('gift', 45);   // the rain washes up a gift
  } else if (kind === 'tsunami') {
    floatText('🌊 A tsunami washes over the island!', cx, window.innerHeight * 0.25);
    for (let k = 0; k < 2; k++) if (scene.eventCount() < 5) scene.spawnEvent('gift', 45);  // treasure washes ashore
    const open = BUILDINGS.map(b => b.id).filter(id => (state.owned[id] || 0) > 0);
    if (open.length) {
      const id = open[Math.floor(Math.random() * open.length)];
      state.washedOut = { id, remaining: 30 };
      floatText('The ' + buildingById(id).name + ' was washed out — 30s offline', cx, window.innerHeight * 0.32);
    }
  } else {
    floatText('🌋 The volcano erupts — obsidian treasure washes ashore!', cx, window.innerHeight * 0.25);
    if (scene.eventCount() < 4) scene.spawnEvent('gift', 60);
  }
  renderHUD();
}
function attackRival(i) {
  if (paused) return;
  const r = RIVALS[i];
  if (!r || (state.rivals[i] && state.rivals[i].captured)) return;
  if ((state.defense.ship || 0) < 1) {
    floatText('You need a war ship (Waʻa Hakā) to raid!', window.innerWidth * 0.5, window.innerHeight * 0.3);
    return;
  }
  const cost = warCost();
  if (state.food < cost) return;
  state.food -= cost;
  const power = defensePower();
  const chance = power / (power + r.strength);
  if (Math.random() < chance) {
    state.rivals[i].captured = true;
    scene.markRivalCaptured(i);
    floatText('⚔️ Captured ' + r.name + '!  +' + fmt(r.cps) + ' ʻai/s', window.innerWidth * 0.5, window.innerHeight * 0.3);
  } else {
    floatText('💢 Your war party was repelled at ' + r.name + '!', window.innerWidth * 0.5, window.innerHeight * 0.3);
  }
  renderWars(); renderHUD(); renderDefense(); save();
}
function renderWars() {
  const el = $('warsShop');
  if (!el) return;
  el.innerHTML = '';
  for (let i = 0; i < RIVALS.length; i++) {
    const r = RIVALS[i];
    const cap = !!(state.rivals[i] && state.rivals[i].captured);
    const row = document.createElement('button');
    row.className = 'shop-row' + (cap ? ' row-captured' : '');
    row.disabled = cap || paused || (state.defense.ship || 0) < 1 || state.food < warCost();
    row.innerHTML = cap
      ? `<span class="row-name">✅ ${r.name}</span><span class="row-meta">captured · +${fmt(r.cps)} ʻai/s</span>`
      : `<span class="row-name">${r.name} <em>${r.haw}</em></span><span class="row-meta">strength ${fmt(r.strength)} · pays +${fmt(r.cps)} ʻai/s</span><span class="row-cost">${fmt(warCost())} ʻai + 1 waʻa</span>`;
    if (!cap) row.addEventListener('click', () => attackRival(i));
    el.appendChild(row);
  }
}

function parentOwned(n) {
  if (!n.parent) return true;
  const p = TREE.concat(DEFENSE_TREE).find(t => t.id === n.parent);
  return !!(p && p.hub) || !!state.upgrades[n.parent];
}
function nodeState(n) {
  if (n.hub) return 'hub';
  if (n.tool) {
    const tier = toolTier(n.tool);
    if (tier >= n.tiers.length) return 'done';           // maxed out
    const t = n.tiers[tier];
    return state.food >= t.cost && !paused ? 'open' : 'short';
  }
  if (n.repeatable) return state.food >= expandCost() && !paused ? 'open' : 'short';
  if (state.upgrades[n.id]) return 'done';
  if (!parentOwned(n)) return 'locked';
  return state.food >= n.cost && !paused ? 'open' : 'short';
}

function renderTreeInto(tree, svgId) {
  const svg = $(svgId);
  if (!svg) return;
  svg.innerHTML = '';
  // edges first (so nodes render on top)
  for (const n of tree) {
    if (!n.parent) continue;
    const p = tree.find(t => t.id === n.parent);
    const st = nodeState(n);
    const lit = (st === 'done' || st === 'open' || st === 'short');
    svg.appendChild(svgEl('line', { x1: p.x, y1: p.y, x2: n.x, y2: n.y, class: 'edge' + (lit ? ' edge-lit' : '') }));
  }
  // nodes
  for (const n of tree) {
    const st = nodeState(n);
    const g = svgEl('g', { class: 'tnode tnode-' + st, transform: `translate(${n.x},${n.y})` });
    if (n.hub) {
      g.appendChild(svgEl('circle', { r: 22, class: 'hub-circle' }));
      const t = svgEl('text', { class: 'hub-text', y: 5, 'text-anchor': 'middle' });
      t.textContent = n.name;
      g.appendChild(t);
    } else if (n.tool) {
      // tiered tool node: name + next-tier cost (or MAX), with tier pips below
      const tier = toolTier(n.tool);
      const maxed = tier >= n.tiers.length;
      g.appendChild(svgEl('rect', { x: -37, y: -18, width: 74, height: 36, rx: 9, class: 'node-box' + (tier > 0 ? ' owned' : '') }));
      const name = svgEl('text', { class: 'node-name', y: -1, 'text-anchor': 'middle' });
      name.textContent = n.name;
      g.appendChild(name);
      const cost = svgEl('text', { class: 'node-cost', y: 12, 'text-anchor': 'middle' });
      cost.textContent = maxed ? '✓ MAX' : fmt(n.tiers[tier].cost) + ' ʻai';
      g.appendChild(cost);
      // tier pips: one dot per tier, filled = owned
      const pipR = 2.4, gap = 6;
      const startX = -(n.tiers.length - 1) * gap / 2;
      for (let i = 0; i < n.tiers.length; i++) {
        g.appendChild(svgEl('circle', { cx: startX + i * gap, cy: 26, r: pipR, class: i < tier ? 'pip-on' : 'pip-off' }));
      }
    } else {
      g.appendChild(svgEl('rect', { x: -37, y: -18, width: 74, height: 36, rx: 9, class: 'node-box' }));
      const name = svgEl('text', { class: 'node-name', y: -1, 'text-anchor': 'middle' });
      name.textContent = n.name;
      g.appendChild(name);
      const cost = svgEl('text', { class: 'node-cost', y: 12, 'text-anchor': 'middle' });
      cost.textContent = n.repeatable ? fmt(expandCost()) + ' ʻai' : (st === 'done' ? '✓ owned' : fmt(n.cost) + ' ʻai');
      g.appendChild(cost);
    }
    // hover → richer explanation in the info panel
    g.addEventListener('mouseenter', () => showNodeInfo(n));
    g.addEventListener('mouseleave', () => showNodeInfo(null));
    const title = svgEl('title');
    title.textContent = hoverText(n);
    g.appendChild(title);
    if (st === 'open') g.addEventListener('click', () => buyTreeNode(n));
    svg.appendChild(g);
  }
}
function renderTree() {
  renderTreeInto(TREE, 'tree');
  renderTreeInto(DEFENSE_TREE, 'defenseTree');
}

function hoverText(n) {
  if (n.hub) return n.name + (n.desc ? ' — ' + n.desc : '');
  if (n.tool) {
    const t = toolById[n.tool];
    const tier = toolTier(n.tool);
    if (tier === 0) return `${n.name} — ${t.desc} Next: ${t.tiers[0].name} (×${t.tiers[0].mult}).`;
    if (tier < t.tiers.length) return `${n.name} — tier ${tier} (${t.tiers[tier - 1].name}). Next: ${t.tiers[tier].name} (×${t.tiers[tier].mult}).`;
    return `${n.name} — maxed out (tier ${tier}, ${t.tiers[tier - 1].name}).`;
  }
  return `${n.name}${n.haw ? ' · ' + n.haw : ''} — ${n.desc}`;
}

function showNodeInfo(n) {
  const el = $('nodeInfo');
  if (!el) return;
  if (!n) { el.innerHTML = '<span class="dim">Hover an upgrade to see what it does.</span>'; return; }
  if (n.hub) { el.innerHTML = '<b>' + n.name + '</b>' + (n.desc ? ' — ' + n.desc : ''); return; }
  let html = `<b>${n.name}${n.haw ? ' · ' + n.haw : ''}</b>`;
  if (n.tool) {
    const t = toolById[n.tool];
    const targets = n.targets.map(id => buildingById(id).name).join(' & ');
    const tier = toolTier(n.tool);
    html += ` <span class="dim">boosts ${targets}</span><br>`;
    if (tier === 0) {
      html += `Not owned yet. First tier <b>${t.tiers[0].name}</b>: ${fmtPct(t.tiers[0].mult)} more ʻai for ${fmt(t.tiers[0].cost)} ʻai.`;
    } else if (tier < t.tiers.length) {
      const cur = t.tiers[tier - 1], nxt = t.tiers[tier];
      html += `You're at tier ${tier} <b>${cur.name}</b> (${fmtPct(cur.mult)} ʻai). Next → <b>${nxt.name}</b>: ${fmtPct(nxt.mult)} for ${fmt(nxt.cost)} ʻai.`;
    } else {
      const top = t.tiers[tier - 1];
      html += `Maxed — tier ${tier} <b>${top.name}</b> (${fmtPct(top.mult)} ʻai).`;
    }
  } else if (n.repeatable) {
    html += ` ${n.desc} Costs ${fmt(expandCost())} ʻai right now.`;
  } else {
    html += ` ${n.desc}${state.upgrades[n.id] ? ' <span class="dim">(owned)</span>' : ''}`;
  }
  el.innerHTML = html;
}

function dayPhase(t) {
  if (t < 0.20 || t >= 0.85) return 'Night';
  if (t < 0.35) return 'Morning';
  if (t < 0.65) return 'Day';
  return 'Evening';
}

function renderHUD() {
  $('food').textContent = fmt(state.food);
  const buff = state.buffRemaining > 0 ? '  🔆 blessed ×1.5 · ' + Math.ceil(state.buffRemaining) + 's' : '';
  $('cps').textContent = fmt(cps()) + ' /s' + buff;
  $('clicks').textContent = fmt(clickPower()) + ' per forage';
  $('total').textContent = 'lifetime: ' + fmt(state.totalFood) + ' ʻai · island tier ' + (state.islandExpands + 1) + ' · defense ' + fmt(defensePower());
  $('timeOfDay').textContent = 'Day ' + state.day + ' · ' + dayPhase(state.timeOfDay);
  const wEl = $('weather');
  if (wEl) {
    let label = 'clear skies';
    if (state.weather.remaining > 0 && state.weather.kind) {
      label = (state.weather.kind === 'storm' ? '🌧 storm · ½ ʻai' : state.weather.kind === 'tsunami' ? '🌊 tsunami!' : '🌋 eruption!') + ' · ' + Math.ceil(state.weather.remaining) + 's';
    } else if (state.washedOut.remaining > 0 && state.washedOut.id) {
      label = '🌊 washed out: ' + buildingById(state.washedOut.id).name + ' · ' + Math.ceil(state.washedOut.remaining) + 's';
    }
    wEl.textContent = label;
  }
}

function renderPlacementHint() {
  const hint = $('placeHint');
  if (placingType) {
    const b = buildingById(placingType);
    hint.style.display = 'block';
    hint.textContent = `Placing ${b.name} — click the island to drop it · right-click or Esc to cancel`;
  } else {
    hint.style.display = 'none';
  }
}

function floatText(text, x, y) {
  const el = document.createElement('div');
  el.className = 'float-text';
  el.textContent = text;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

// --- actions -------------------------------------------------------------------
function doClick(x, y) {                 // forage: click your character
  if (paused) return;
  const gain = clickPower();
  state.food += gain; state.totalFood += gain; state.clicks++;
  floatText('+' + fmt(gain), x, y);
  renderHUD(); renderShop(); renderWorkers(); renderTree();
}

function collectFromBuilding(type, x, y) { // click a placed building to hand-harvest
  if (paused) return;
  const b = buildingById(type);
  if (!b) return;
  const gain = Math.max(1, Math.round(workerRate(type) * 3)); // ~3s of its workers' output
  state.food += gain; state.totalFood += gain; state.clicks++;
  floatText('+' + fmt(gain), x, y);
  renderHUD(); renderShop(); renderWorkers(); renderTree();
}

function buyDefense(id) {
  if (paused) return;
  const d = DEFENSES.find(x => x.id === id);
  if (!d) return;
  const cost = defenseCost(d);
  if (state.food < cost) return;
  state.food -= cost;
  state.defense[id] = (state.defense[id] || 0) + 1;
  scene.setDefenseCounts(state.defense);   // a new defense structure appears on the island
  renderHUD(); renderDefense(); renderShop(); renderWorkers(); renderTree();
  save();
}

function hireWorker(id) {
  if (paused) return;
  const b = buildingById(id);
  if (!b) return;
  const cap = (state.owned[id] || 0) * b.workerCap;
  if ((state.workers[id] || 0) >= cap) return;
  const cost = workerCost(id);
  if (state.food < cost) return;
  state.food -= cost;
  state.workers[id] = (state.workers[id] || 0) + 1;
  scene.syncWorkers(state.workers);            // a new worker figure appears
  renderHUD(); renderShop(); renderWorkers(); renderTree();
  save();
}

function startPlacementFor(b) {
  if (paused) return;
  if (placingType === b.id) { onCancelPlacement(); return; }   // tap again to cancel (handy on touch)
  const cost = buildingCost(b);
  if (state.food < cost) return;
  scene.startPlacement(b.id);
  placingType = b.id;
  // on touch, get the shop drawer out of the way so the island is visible for placing
  if (document.body.classList.contains('touch')) document.body.classList.remove('panel-open');
  renderPlacementHint(); renderShop();
}

function onPlaced(type, pos) {
  const b = buildingById(type);
  const cost = buildingCost(b);
  if (state.food < cost) { placingType = null; renderPlacementHint(); return; }
  state.food -= cost;
  state.owned[type]++;
  state.placements.push({ type, x: pos.x, z: pos.z });
  placingType = null;
  scene.syncWorkers(state.workers);
  renderHUD(); renderShop(); renderWorkers(); renderTree(); renderPlacementHint();
  save();
}

function onCancelPlacement() {
  placingType = null;
  renderPlacementHint(); renderShop();
}

function buyToolTier(n) {
  if (paused) return;
  const t = toolById[n.tool];
  const tier = toolTier(n.tool);
  if (tier >= t.tiers.length) return;          // already maxed
  const next = t.tiers[tier];
  if (state.food < next.cost) return;
  state.food -= next.cost;
  state.tools[n.tool] = tier + 1;
  renderHUD(); renderShop(); renderWorkers(); renderTree(); showNodeInfo(n);
  save();
}

function buyTreeNode(n) {
  if (paused) return;
  if (n.tool) { buyToolTier(n); return; }
  if (n.repeatable) { doExpand(); return; }
  if (state.upgrades[n.id]) return;
  if (!parentOwned(n) || state.food < n.cost) return;
  state.food -= n.cost;
  state.upgrades[n.id] = true;
  if (n.fx === 'grove') scene.addGrove();
  renderHUD(); renderShop(); renderWorkers(); renderTree(); showNodeInfo(n);
  save();
}

function doExpand() {
  if (paused) return;
  const cost = expandCost();
  if (state.food < cost) return;
  state.food -= cost;
  state.islandExpands++;
  scene.growIsland(EXPAND_RADIUS);
  renderHUD(); renderShop(); renderWorkers(); renderTree();
  save();
}

// --- random island events (travelers / drifting canoes / gifts) ----------------
function onEventClick(kind, x, y) {
  if (paused) return;
  if (kind === 'traveler') {
    // join the building type with the most open worker slots, or become a free worker
    let best = null, bestOpen = 0;
    for (const b of BUILDINGS) {
      const open = (state.owned[b.id] || 0) * b.workerCap - (state.workers[b.id] || 0);
      if (open > bestOpen) { bestOpen = open; best = b; }
    }
    if (best) {
      state.workers[best.id] = (state.workers[best.id] || 0) + 1;
      scene.syncWorkers(state.workers);
      floatText('A traveler joined the ' + best.name + ' crew!', x, y);
    } else {
      state.freeWorkers++;
      floatText('No open slots — they work the land free! (+5% ʻai)', x, y);
    }
  } else if (kind === 'raider') {
    // you drove the raiders off before they looted any more
    floatText('You drove the raiders away!', x, y);
  } else {
    // a canoe or gift washes ashore with ʻai aboard. Sized from your current ʻai
    // production (plus a gentle, capped island-tier bonus) so it stays a fun,
    // meaningful bonus instead of exploding into astronomically silly numbers.
    const tierBonus = 1 + Math.min(state.islandExpands, 25) * 0.1;  // +10% per expansion, capped
    const seconds = kind === 'canoe' ? 25 : 10;                      // canoe hauls more than a gift
    const reward = Math.round(Math.max(150, cps() * seconds) * tierBonus * (0.8 + Math.random() * 0.4));
    state.food += reward; state.totalFood += reward;
    floatText('+' + fmt(reward) + ' ʻai!', x, y);
  }
  renderHUD(); renderShop(); renderWorkers(); renderTree();
  save();
}

// --- gambling: offer ʻai to the gods for a blessing or a payout ----------------
function godOffer() { return Math.max(100, Math.round(cps() * 30)); }  // ~30s of production
function prayToGods() {
  if (paused) return;
  const offering = godOffer();
  const btn = $('prayBtn');
  const r = btn.getBoundingClientRect();
  const fx = r.left + r.width / 2, fy = r.top - 6;
  if (state.food < offering) { floatText('Need ' + fmt(offering) + ' ʻai to offer', fx, fy); return; }
  state.food -= offering;
  const roll = Math.random();
  if (roll < 0.35) {                       // big payout
    const win = offering * 3;
    state.food += win; state.totalFood += win;
    floatText('The gods smile! +' + fmt(win) + ' ʻai', fx, fy);
  } else if (roll < 0.65) {                // modest payout
    const win = Math.round(offering * 1.5);
    state.food += win; state.totalFood += win;
    floatText('A modest gift: +' + fmt(win) + ' ʻai', fx, fy);
  } else if (roll < 0.90) {                // temporary blessing
    state.buffRemaining = 90;
    floatText('Blessed! All ʻai ×1.5 for 90s', fx, fy);
  } else {                                 // the gods are silent
    floatText('The gods are silent… your offering is lost', fx, fy);
  }
  renderHUD(); renderShop(); renderWorkers(); renderTree();
  save();
}

// --- endgame: a lifetime-ʻai milestone "wins" the game -------------------------
const ENDGAME_FOOD = 100000000; // 100M lifetime ʻai — the real endgame
function checkEndgame() {
  if (!state.won && state.totalFood >= ENDGAME_FOOD) {
    state.won = true;
    const tiers = Object.values(state.tools).reduce((a, b) => a + b, 0);
    $('victoryBanner').style.display = 'flex';
    $('victoryStats').textContent = fmt(state.totalFood) + ' ʻai gathered · day ' + state.day +
      ' · island tier ' + (state.islandExpands + 1) + ' · ' + tiers + ' tool tiers';
    save();
  }
}
function dismissVictory() { $('victoryBanner').style.display = 'none'; }

// --- bankruptcy: raiders looted your last ʻai ---------------------------------
function goBroke() {
  scene.clearRaiders();                 // they got their loot and sail off
  $('brokeBanner').style.display = 'flex';
  $('brokeStats').textContent = 'looted on day ' + state.day + ' · ' + fmt(state.totalFood) + ' ʻai gathered lifetime';
  save();
}
function riseAgain() {
  resetting = true;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  location.reload();
}

// --- menu (pause / reset / upgrade tree) --------------------------------------
function toggleMenu() { $('menuOverlay').classList.toggle('show'); }
function closeMenu() { $('menuOverlay').classList.remove('show'); }
function switchMenuTab(tab) {
  document.querySelectorAll('.menu-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.querySelectorAll('.menu-pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + tab));
}
function togglePause() {
  paused = !paused;
  $('pauseBtn').textContent = paused ? '▶ Resume' : '⏸ Pause';
  $('pausedBanner').style.display = paused ? 'block' : 'none';
  $('menuOverlay').classList.remove('show');
  renderShop(); renderWorkers(); renderTree();
}
function resetProgress() {
  if (!confirm('Reset all progress? This cannot be undone.')) return;
  resetting = true;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  location.reload();
}

// --- boot ----------------------------------------------------------------------
const scene = createScene(document.getElementById('scene'), {
  onHarvestClick: doClick,
  onBuildingClick: collectFromBuilding,
  onPlaced: onPlaced,
  onCancelPlacement: onCancelPlacement,
  onEventClick: onEventClick,
});
load();
// Rebuild the world from the save: placed buildings go back where they were,
// legacy saves (owned but no placement data) auto-slot, island regrows + decorates.
const placedByType = {};
for (const p of state.placements) {
  scene.addBuildingAt(p.type, { x: p.x, y: 0, z: p.z }, true);
  placedByType[p.type] = (placedByType[p.type] || 0) + 1;
}
for (const b of BUILDINGS) {
  const extra = state.owned[b.id] - (placedByType[b.id] || 0);
  for (let i = 0; i < extra; i++) scene.addBuilding(b.id, true);
}
for (let i = 0; i < state.islandExpands; i++) scene.growIsland(EXPAND_RADIUS);
scene.setDefenseCounts(state.defense); // place the defense garrison from the save
for (let i = 0; i < RIVALS.length; i++) if (state.rivals[i] && state.rivals[i].captured) scene.markRivalCaptured(i); // restore captured-rival banners
if (state.upgrades.grove) scene.addGrove();
scene.syncWorkers(state.workers);      // place worker figures for hired workers
scene.setTimeOfDay(state.timeOfDay);   // set the sky to the saved time before first paint
renderHUD(); renderShop(); renderWorkers(); renderDefense(); renderTree(); renderWars(); renderPlacementHint();
showNodeInfo(null);                    // default upgrade-tooltip text
$('menuBtn').addEventListener('click', toggleMenu);
$('closeMenuBtn').addEventListener('click', closeMenu);
$('menuBackdrop').addEventListener('click', closeMenu);
document.querySelectorAll('.menu-tab').forEach(t => t.addEventListener('click', () => switchMenuTab(t.dataset.tab)));
$('pauseBtn').addEventListener('click', togglePause);
$('resetBtn').addEventListener('click', resetProgress);
$('prayBtn').addEventListener('click', prayToGods);
// fullscreen toggle (desktop + mobile)
$('fsBtn').addEventListener('click', () => {
  if (document.fullscreenElement) { document.exitFullscreen(); return; }
  const el = document.documentElement;
  if (el.requestFullscreen) {
    el.requestFullscreen().catch(() => document.body.classList.toggle('fs-lite'));
  } else {
    // iOS Safari has no element fullscreen — hide the HUD overlays instead
    document.body.classList.toggle('fs-lite');
  }
});
// shop drawer (touch): pop the purchase panel up from the bottom
$('shopToggle').addEventListener('click', () => {
  document.body.classList.toggle('panel-open');
});
// service worker: network-first updates (fixes stale cached builds), offline fallback
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
$('victoryCloseBtn').addEventListener('click', dismissVictory);
$('riseAgainBtn').addEventListener('click', riseAgain);

// --- touch controls (mobile): virtual d-pad + jump ----------------------------
if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');
const pressedDirs = new Set();
function applyTouchMove() {
  let f = 0, s = 0;
  if (pressedDirs.has('up')) f += 1;
  if (pressedDirs.has('down')) f -= 1;
  if (pressedDirs.has('right')) s += 1;
  if (pressedDirs.has('left')) s -= 1;
  scene.setTouchMove(f, s);
}
for (const id of ['btnUp', 'btnDown', 'btnLeft', 'btnRight']) {
  const el = $(id);
  if (!el) continue;
  const dir = el.dataset.dir;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); pressedDirs.add(dir); applyTouchMove(); });
  const release = () => { pressedDirs.delete(dir); applyTouchMove(); };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('pointerleave', release);
}
$('jumpBtn').addEventListener('click', () => scene.jump());
window.addEventListener('beforeunload', save);
window.addEventListener('pagehide', save);

// --- main loop -------------------------------------------------------------------
let last = performance.now();
let acc = 0;
let eventTimer = 30;   // seconds until the next random island event
let raiderStealAcc = 0; // raider loot tick (seconds)
let weatherTimer = 90;  // seconds until the next weather event (storm/tsunami/volcano)
let invasionTimer = 150; // seconds until a rival island might raid you
function pickEventKind() {
  const r = Math.random();
  if (state.day >= 3) {
    // raiders join the mix from day 3 onward (a watchtower scares some of them off)
    if (r < 0.30) {
      if (has('watchtower') && Math.random() < 0.4) return 'gift';
      return 'raider';
    }
    return r < 0.60 ? 'traveler' : r < 0.85 ? 'canoe' : 'gift';
  }
  return r < 0.4 ? 'traveler' : r < 0.7 ? 'canoe' : 'gift';
}
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused) {
    // day/night clock — long day, short night (survival mechanics key off this)
    state.timeOfDay += dt * (isNight(state.timeOfDay) ? NIGHT_SPEED : DAY_SPEED);
    if (state.timeOfDay >= 1) { state.timeOfDay -= 1; state.day++; }
    const gain = cps() * dt;
    if (gain > 0) { state.food += gain; state.totalFood += gain; }
    // gods' blessing ticks down
    if (state.buffRemaining > 0) state.buffRemaining = Math.max(0, state.buffRemaining - dt);
    // random island events drift in (travelers / canoes / gifts / raiders) — click to meet them
    eventTimer -= dt;
    if (eventTimer <= 0) {
      eventTimer = 45 + Math.random() * 45;
      const kind = pickEventKind();
      const life = kind === 'raider' ? (has('warparty') ? 12 : 45) : 45;
      if (scene.eventCount() < 3) scene.spawnEvent(kind, life);
    }
    // raiders either get repelled by your defenses or they loot — checked every 5s
    if (scene.raiderCount() > 0) {
      raiderStealAcc -= dt;
      if (raiderStealAcc <= 0) {
        raiderStealAcc = 5;
        if (defensePower() >= raiderStrength()) {
          scene.clearRaiders();                 // your defenses hold — they flee
          floatText('Your defenses repelled the raiders!', window.innerWidth * 0.5, window.innerHeight * 0.3);
          renderHUD(); renderDefense();
        } else {
          let theft = Math.max(50, Math.round(state.food * 0.06)) * scene.raiderCount();
          if (has('palisade')) theft = Math.round(theft * 0.55);
          const stolen = Math.min(state.food, theft);
          if (stolen > 0) {
            state.food -= stolen;
            floatText('-' + fmt(stolen) + ' ʻai looted!', window.innerWidth * 0.5, window.innerHeight * 0.3);
            if (state.food <= 0) goBroke();   // they took your last ʻai — you're broke
          }
        }
      }
    }
    // weather strikes on its own clock: storms slow the workers, tsunamis wash
    // treasure ashore (and knock one building out), volcanoes erupt + enrich
    weatherTimer -= dt;
    if (weatherTimer <= 0) {
      weatherTimer = 120 + Math.random() * 120;
      if (state.day >= 2) triggerWeather();
    }
    if (state.weather.remaining > 0) {
      state.weather.remaining = Math.max(0, state.weather.remaining - dt);
      if (state.weather.remaining <= 0) {
        scene.stopWeather();
        state.weather = { kind: null, remaining: 0 };
        renderHUD();
      }
    }
    if (state.washedOut.remaining > 0) {
      state.washedOut.remaining = Math.max(0, state.washedOut.remaining - dt);
      if (state.washedOut.remaining <= 0) state.washedOut = { id: null, remaining: 0 };
    }
    // rival islands grow bold: from day 5 they send raiders against you
    invasionTimer -= dt;
    if (invasionTimer <= 0) {
      invasionTimer = 200 + Math.random() * 200;
      if (state.day >= 5 && capturedRivals() < RIVALS.length) {
        let open = 0;
        for (let i = 0; i < RIVALS.length; i++) if (!(state.rivals[i] && state.rivals[i].captured)) open++;
        if (open > 0) {
          const n = 2 + Math.floor(Math.random() * 2);
          for (let k = 0; k < n; k++) scene.spawnEvent('raider', 45);
          floatText('⚔️ A rival island sends raiders against you!', window.innerWidth * 0.5, window.innerHeight * 0.3);
        }
      }
    }
  }
  scene.setTimeOfDay(state.timeOfDay);   // repaint sky/sun/stars/lights/ocean
  acc += dt;
  if (acc > 0.5) {
    acc = 0;
    renderHUD(); renderShop(); renderWorkers(); renderDefense(); renderTree(); renderWars();
    checkEndgame();
    save();
  }
  scene.render(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);