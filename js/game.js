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
  { id: 'village',  name: 'Village',       haw: 'Ahupuaʻa',  baseCost: 120000, workerCap: 5, perWorker: 260, workerBaseCost: 100000 },
];
const COST_GROWTH = 1.15;
const WORKER_GROWTH = 1.4;
const EXPAND_BASE = 600, EXPAND_GROWTH = 1.7, EXPAND_RADIUS = 4, EXPAND_BOOST = 1.05;
const DAY_LENGTH_SECONDS = 120;   // real seconds per in-game day (tunable)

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
// (0 0 460 480); hub at center.
const TREE = [
  { id: 'hub', hub: true, name: 'ʻĀina', x: 230, y: 260 },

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

  // island growth (repeatable)
  { id: 'expand', name: 'Expand Island', haw: 'Hoʻanaʻa', repeatable: true, parent: 'hub',
    desc: 'The island grows · all workers +5% ʻai.', x: 230, y: 60 },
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
  islandExpands: 0,
  placements: [], // { type, x, z }
  timeOfDay: 0.30, // 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
  day: 1,
};
BUILDINGS.forEach(b => { state.owned[b.id] = 0; state.workers[b.id] = 0; });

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
  for (const b of BUILDINGS) sum += assignedWorkers(b.id) * b.perWorker * toolYield(b.id);
  return sum * g;
}
function buildingCost(b) { return Math.ceil(b.baseCost * Math.pow(COST_GROWTH, state.owned[b.id])); }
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
  const units = ['K', 'M', 'B', 'T'];
  let u = -1, v = n;
  while (v >= 1000 && u < units.length - 1) { v /= 1000; u++; }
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
      upgrades: state.upgrades, tools: state.tools, islandExpands: state.islandExpands, placements: state.placements,
      timeOfDay: state.timeOfDay, day: state.day,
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
    if (!Array.isArray(state.placements)) state.placements = [];
    // day/night clock defaults (older saves won't have these)
    if (typeof state.timeOfDay !== 'number' || state.timeOfDay < 0 || state.timeOfDay >= 1) state.timeOfDay = 0.30;
    if (typeof state.day !== 'number' || state.day < 1) state.day = 1;
    // migrate legacy islandUpgrades into the unified upgrades map
    if (state.islandUpgrades) {
      for (const id of ['fertile', 'grove', 'chief', 'net', 'hoe', 'knife', 'oil']) {
        if (state.islandUpgrades[id]) state.upgrades[id] = true;
      }
      delete state.islandUpgrades;
    }
    // v5: tiered tools replace the old one-shot speed/yield upgrades. Keep only
    // the global blessings; drop retired node ids (players re-buy tools).
    const keep = new Set(['chief', 'grove']);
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
  const parentOk = !n.parent || n.parent === 'hub' || state.upgrades[n.parent];
  if (!parentOk) return 'locked';
  return state.food >= n.cost && !paused ? 'open' : 'short';
}

function renderTree() {
  const svg = $('tree');
  svg.innerHTML = '';
  // edges first (so nodes render on top)
  for (const n of TREE) {
    if (!n.parent) continue;
    const p = TREE.find(t => t.id === n.parent);
    const st = nodeState(n);
    const lit = (st === 'done' || st === 'open' || st === 'short');
    svg.appendChild(svgEl('line', { x1: p.x, y1: p.y, x2: n.x, y2: n.y, class: 'edge' + (lit ? ' edge-lit' : '') }));
  }
  // nodes
  for (const n of TREE) {
    const st = nodeState(n);
    const g = svgEl('g', { class: 'tnode tnode-' + st, transform: `translate(${n.x},${n.y})` });
    if (n.hub) {
      g.appendChild(svgEl('circle', { r: 22, class: 'hub-circle' }));
      const t = svgEl('text', { class: 'hub-text', y: 5, 'text-anchor': 'middle' });
      t.textContent = 'ʻĀina';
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

function hoverText(n) {
  if (n.hub) return 'ʻĀina — your island';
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
  if (n.hub) { el.innerHTML = '<b>ʻĀina</b> — your island. Place buildings, hire workers, and expand here.'; return; }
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
  $('cps').textContent = fmt(cps()) + ' /s';
  $('clicks').textContent = fmt(clickPower()) + ' per forage';
  $('total').textContent = 'lifetime: ' + fmt(state.totalFood) + ' ʻai · island tier ' + (state.islandExpands + 1);
  $('timeOfDay').textContent = 'Day ' + state.day + ' · ' + dayPhase(state.timeOfDay);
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
  const cost = buildingCost(b);
  if (state.food < cost) return;
  scene.startPlacement(b.id);
  placingType = b.id;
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
  const parentOk = !n.parent || n.parent === 'hub' || state.upgrades[n.parent];
  if (!parentOk || state.food < n.cost) return;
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

// --- menu (pause / reset / upgrade tree) --------------------------------------
function toggleMenu() { $('menuOverlay').classList.toggle('show'); }
function closeMenu() { $('menuOverlay').classList.remove('show'); }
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
if (state.upgrades.grove) scene.addGrove();
scene.syncWorkers(state.workers);      // place worker figures for hired workers
scene.setTimeOfDay(state.timeOfDay);   // set the sky to the saved time before first paint
renderHUD(); renderShop(); renderWorkers(); renderTree(); renderPlacementHint();
showNodeInfo(null);                    // default upgrade-tooltip text
$('menuBtn').addEventListener('click', toggleMenu);
$('closeMenuBtn').addEventListener('click', closeMenu);
$('menuBackdrop').addEventListener('click', closeMenu);
$('pauseBtn').addEventListener('click', togglePause);
$('resetBtn').addEventListener('click', resetProgress);
window.addEventListener('beforeunload', save);
window.addEventListener('pagehide', save);

// --- main loop -------------------------------------------------------------------
let last = performance.now();
let acc = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused) {
    // day/night clock — this is what survival mechanics will key off of
    state.timeOfDay += dt / DAY_LENGTH_SECONDS;
    if (state.timeOfDay >= 1) { state.timeOfDay -= 1; state.day++; }
    const gain = cps() * dt;
    if (gain > 0) { state.food += gain; state.totalFood += gain; }
  }
  scene.setTimeOfDay(state.timeOfDay);   // repaint sky/sun/stars/lights/ocean
  acc += dt;
  if (acc > 0.5) {
    acc = 0;
    renderHUD(); renderShop(); renderWorkers(); renderTree();
    save();
  }
  scene.render(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);