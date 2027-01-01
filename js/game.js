import { createScene } from './scene.js';

// ---------------------------------------------------------------------------
// Hawaiian Clicker — game logic (v4)
// You are a character on the island. Click your character to forage ʻai by
// hand. Buildings are work sites: you HIRE WORKERS for them (each building
// holds a limited number), and those workers are the automation that collects
// ʻai over time. Upgrades live in a tech TREE and boost a specific resource's
// worker SPEED (collect faster) or YIELD (more ʻai per trip). Pause / reset
// via the menu. Progress saves.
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

// --- upgrade tech-tree (hub + branches with dependencies) ---------------------
// kind: 'forage' (manual clicks), 'speed' (workers collect faster),
//       'yield' (workers give more ʻai), 'global' (everything).
// x/y are layout coords inside the SVG viewBox (0 0 460 640); hub at center.
const TREE = [
  { id: 'hub', hub: true, name: 'ʻĀina', x: 230, y: 330 },

  // foraging branch (hand-gathering power)
  { id: 'knife', name: 'Sharp Knife', haw: 'Wuhu', cost: 200, parent: 'hub',
    kind: 'forage', mult: 2, desc: 'Foraging gives 2× ʻai.', x: 120, y: 170 },
  { id: 'oil', name: 'Coconut Oil', haw: 'Helu', cost: 25000, parent: 'knife',
    kind: 'forage', mult: 3, desc: 'Foraging gives 3× ʻai (stacks).', x: 60, y: 80 },

  // coconut palms — speed, then yield
  { id: 'palmS', name: 'Climbing Spots', cost: 300, parent: 'hub',
    kind: 'speed', targets: ['palm'], mult: 1.3, desc: 'Palm workers collect 30% faster.', x: 340, y: 170 },
  { id: 'palmY', name: 'Oil Press', cost: 1500, parent: 'palmS',
    kind: 'yield', targets: ['palm'], mult: 1.5, desc: 'Palm workers give +50% ʻai.', x: 400, y: 80 },

  // taro — speed, then yield
  { id: 'hoe', name: 'Iron Hoe', haw: 'ʻOʻō', cost: 800, parent: 'hub',
    kind: 'speed', targets: ['taro'], mult: 1.3, desc: 'Taro workers collect 30% faster.', x: 110, y: 330 },
  { id: 'fertile', name: 'Fertile Soil', haw: 'ʻĀina Waiwai', cost: 3000, parent: 'hoe',
    kind: 'yield', targets: ['taro'], mult: 1.5, fx: 'bloom', desc: 'Taro workers give +50% ʻai; the island blooms.', x: 55, y: 420 },

  // fishing — speed, then yield
  { id: 'net', name: 'Fishing Net', haw: 'Muku', cost: 1500, parent: 'hub',
    kind: 'speed', targets: ['canoe', 'fishpond'], mult: 1.3, desc: 'Canoe & fishpond workers collect 30% faster.', x: 350, y: 330 },
  { id: 'hook', name: 'Stone Hook', cost: 6000, parent: 'net',
    kind: 'yield', targets: ['canoe', 'fishpond'], mult: 1.5, desc: 'Canoe & fishpond workers give +50% ʻai.', x: 405, y: 420 },

  // farm & village — speed, then yield
  { id: 'sickle', name: 'Iron Sickle', cost: 8000, parent: 'hub',
    kind: 'speed', targets: ['farm', 'village'], mult: 1.3, desc: 'Farm & village workers collect 30% faster.', x: 150, y: 480 },
  { id: 'barn', name: 'Storehouse', cost: 30000, parent: 'sickle',
    kind: 'yield', targets: ['farm', 'village'], mult: 1.5, desc: 'Farm & village workers give +50% ʻai.', x: 90, y: 570 },

  // global blessings
  { id: 'chief', name: "Chief's Blessing", haw: 'Hoʻōnā', cost: 90000, parent: 'hub',
    kind: 'global', speed: 1.25, yield: 1.25, desc: 'All workers 25% faster and +25% ʻai.', x: 310, y: 480 },
  { id: 'grove', name: 'Sacred Grove', haw: 'Ulu', cost: 150000, parent: 'chief',
    kind: 'global', yield: 1.25, fx: 'grove', desc: 'All workers +25% ʻai; a sacred grove rises.', x: 370, y: 570 },

  // island growth (repeatable)
  { id: 'expand', name: 'Expand Island', haw: 'Hoʻanaʻa', repeatable: true, parent: 'hub',
    desc: 'The island grows · all workers +5% ʻai.', x: 230, y: 50 },
];

// --- state ---------------------------------------------------------------------
const state = {
  food: 0, totalFood: 0, clicks: 0,
  clickBase: 1,
  owned: {},      // buildings placed, per type
  workers: {},    // workers hired, per type (capped by owned * workerCap)
  upgrades: {},   // tree upgrade id -> purchased
  islandExpands: 0,
  placements: [], // { type, x, z }
  timeOfDay: 0.30, // 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
  day: 1,
};
BUILDINGS.forEach(b => { state.owned[b.id] = 0; state.workers[b.id] = 0; });

let placingType = null;    // building id currently being placed
let paused = false;
let resetting = false;     // true while a reset is tearing the save down

// --- derived values (computed from the purchased-upgrade set, not baked in) ---
const has = (id) => !!state.upgrades[id];
function buildingById(id) { return BUILDINGS.find(b => b.id === id); }

function forageMult() {
  let m = 1;
  if (has('knife')) m *= 2;
  if (has('oil')) m *= 3;
  return m;
}
function speedOf(id) {
  let m = 1;
  for (const u of TREE) if (u.kind === 'speed' && has(u.id) && u.targets && u.targets.includes(id)) m *= u.mult;
  return m;
}
function yieldOf(id) {
  let m = 1;
  for (const u of TREE) if (u.kind === 'yield' && has(u.id) && u.targets && u.targets.includes(id)) m *= u.mult;
  return m;
}
function globalMults() {
  let s = 1, y = 1;
  if (has('chief')) { s *= 1.25; y *= 1.25; }
  if (has('grove')) y *= 1.25;
  y *= Math.pow(EXPAND_BOOST, state.islandExpands); // each island expansion: +5% ʻai
  return { s, y };
}
function assignedWorkers(id) {
  const b = buildingById(id);
  return Math.min(state.workers[id] || 0, (state.owned[id] || 0) * b.workerCap);
}
function clickPower() { return state.clickBase * forageMult(); }
function cps() {
  const g = globalMults();
  let sum = 0;
  for (const b of BUILDINGS) sum += assignedWorkers(b.id) * b.perWorker * speedOf(b.id) * yieldOf(b.id);
  return sum * g.s * g.y;
}
function buildingCost(b) { return Math.ceil(b.baseCost * Math.pow(COST_GROWTH, state.owned[b.id])); }
function expandCost() { return Math.ceil(EXPAND_BASE * Math.pow(EXPAND_GROWTH, state.islandExpands)); }
function workerCost(id) {
  const b = buildingById(id);
  return Math.ceil(b.workerBaseCost * Math.pow(WORKER_GROWTH, state.workers[id] || 0));
}
function workerRate(id) { // ʻai/s one worker at this building currently makes
  const b = buildingById(id);
  const g = globalMults();
  return b.perWorker * speedOf(id) * yieldOf(id) * g.s * g.y;
}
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
      upgrades: state.upgrades, islandExpands: state.islandExpands, placements: state.placements,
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
    } else {
      g.appendChild(svgEl('rect', { x: -37, y: -18, width: 74, height: 36, rx: 9, class: 'node-box' }));
      const name = svgEl('text', { class: 'node-name', y: -1, 'text-anchor': 'middle' });
      name.textContent = n.name;
      g.appendChild(name);
      const cost = svgEl('text', { class: 'node-cost', y: 12, 'text-anchor': 'middle' });
      cost.textContent = n.repeatable ? fmt(expandCost()) + ' ʻai' : (st === 'done' ? '✓ owned' : fmt(n.cost) + ' ʻai');
      g.appendChild(cost);
    }
    const title = svgEl('title');
    title.textContent = n.hub ? 'ʻĀina — your island' : `${n.name}${n.haw ? ' · ' + n.haw : ''} — ${n.desc}`;
    g.appendChild(title);
    if (st === 'open') g.addEventListener('click', () => buyTreeNode(n));
    svg.appendChild(g);
  }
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
  renderHUD(); renderShop(); renderWorkers(); renderTree(); renderPlacementHint();
  save();
}

function onCancelPlacement() {
  placingType = null;
  renderPlacementHint(); renderShop();
}

function buyTreeNode(n) {
  if (paused) return;
  if (n.repeatable) { doExpand(); return; }
  if (state.upgrades[n.id]) return;
  const parentOk = !n.parent || n.parent === 'hub' || state.upgrades[n.parent];
  if (!parentOk || state.food < n.cost) return;
  state.food -= n.cost;
  state.upgrades[n.id] = true;
  if (n.fx === 'bloom') scene.bloomFlowers();
  if (n.fx === 'grove') scene.addGrove();
  renderHUD(); renderShop(); renderWorkers(); renderTree();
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

// --- menu (pause / reset) ------------------------------------------------------
function toggleMenu() { $('menuOverlay').classList.toggle('show'); }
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
if (state.upgrades.fertile) scene.bloomFlowers();
if (state.upgrades.grove) scene.addGrove();
scene.setTimeOfDay(state.timeOfDay);   // set the sky to the saved time before first paint
renderHUD(); renderShop(); renderWorkers(); renderTree(); renderPlacementHint();
$('menuBtn').addEventListener('click', toggleMenu);
$('pauseBtn').addEventListener('click', togglePause);
$('resetBtn').addEventListener('click', resetProgress);
window.addEventListener('beforeunload', save);
window.addEventListener('pagehide', save);

// --- main loop -------------------------------------------------------------------
let last = performance.now();
let acc = 0;
const burstAcc = {};               // decorative "workers collecting" pulse timers
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused) {
    // day/night clock — this is what survival mechanics will key off of
    state.timeOfDay += dt / DAY_LENGTH_SECONDS;
    if (state.timeOfDay >= 1) { state.timeOfDay -= 1; state.day++; }
    const gain = cps() * dt;
    if (gain > 0) { state.food += gain; state.totalFood += gain; }
    // workers visibly collect on a rhythm; speed upgrades make it faster
    for (const b of BUILDINGS) {
      if (assignedWorkers(b.id) <= 0) continue;
      const interval = 2.0 / speedOf(b.id);
      burstAcc[b.id] = (burstAcc[b.id] || 0) + dt;
      if (burstAcc[b.id] >= interval) { burstAcc[b.id] = 0; scene.workerPulse(b.id); }
    }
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