import { createScene } from './scene.js';

// ---------------------------------------------------------------------------
// Hawaiian Clicker — game logic (v3)
// You are a character on the island. Click your character to forage ʻai, place
// buildings, and click them to collect. Upgrades live in a tech TREE (hub +
// branches with dependencies). Pause / reset via the menu. Progress saves.
// ---------------------------------------------------------------------------

const SAVE_KEY = 'hawaiian-c…e-v1';

// --- buildings -------------------------------------------------------------
const BUILDINGS = [
  { id: 'palm',     name: 'Coconut Palm',  haw: 'Niu',       baseCost: 15,     cps: 0.3 },
  { id: 'taro',     name: 'Taro Patch',    haw: 'Loʻi Kalo', baseCost: 100,    cps: 1.5 },
  { id: 'canoe',    name: 'Fishing Canoe', haw: 'Waʻa',      baseCost: 550,    cps: 8 },
  { id: 'fishpond', name: 'Fishpond',      haw: 'Loko Iʻa',  baseCost: 3200,   cps: 40 },
  { id: 'farm',     name: 'Garden Farm',   haw: 'Māla ʻAi',  baseCost: 18000,  cps: 150 },
  { id: 'village',  name: 'Village',       haw: 'Ahupuaʻa',  baseCost: 120000, cps: 600 },
];
const COST_GROWTH = 1.15;
const EXPAND_BASE = 600, EXPAND_GROWTH = 1.7, EXPAND_RADIUS = 4, EXPAND_BOOST = 1.05;

// --- upgrade tech-tree (hub + branches with dependencies) -------------------
// x/y are layout coords inside the SVG viewBox (0 0 460 400); hub at center.
const TREE = [
  { id: 'hub', hub: true, name: 'ʻĀina', x: 230, y: 200 },

  // gathering branch (foraging power)
  { id: 'knife', name: 'Sharp Knife', haw: 'Wuhu', cost: 200, parent: 'hub',
    desc: 'Foraging gives 2× food.', apply: (s) => { s.clickMult *= 2; }, x: 120, y: 100 },
  { id: 'oil', name: 'Coconut Oil', haw: 'Helu', cost: 25000, parent: 'knife',
    desc: 'Foraging gives 3× food.', apply: (s) => { s.clickMult *= 3; }, x: 55, y: 45 },

  // fishing branch
  { id: 'net', name: 'Fishing Net', haw: 'Muku', cost: 1200, parent: 'hub',
    desc: 'Canoes & fishponds +50%.', apply: (s) => { s.buildMult.canoe *= 1.5; s.buildMult.fishpond *= 1.5; }, x: 345, y: 100 },

  // farming branch
  { id: 'hoe', name: 'Iron Hoe', haw: 'ʻOʻō noho', cost: 6000, parent: 'hub',
    desc: 'Taro & farms +50%.', apply: (s) => { s.buildMult.taro *= 1.5; s.buildMult.farm *= 1.5; }, x: 345, y: 300 },
  { id: 'fertile', name: 'Fertile Soil', haw: 'ʻĀina Waiwai', cost: 2500, parent: 'hoe',
    desc: 'All production +30%; the island blooms.', apply: (s) => { s.globalMult *= 1.3; }, fx: 'bloom', x: 410, y: 355 },

  // water / island branch
  { id: 'irrigate', name: 'Irrigation', haw: 'Wai', cost: 9000, parent: 'hub',
    desc: 'Foraging gives +50% food.', apply: (s) => { s.clickMult *= 1.5; }, x: 120, y: 300 },
  { id: 'grove', name: 'Sacred Grove', haw: 'Ulu', cost: 30000, parent: 'irrigate',
    desc: 'All production +25%; a grove rises.', apply: (s) => { s.globalMult *= 1.25; }, fx: 'grove', x: 55, y: 355 },

  // late-game blessing
  { id: 'chief', name: "Chief's Blessing", haw: 'Hoʻōnā', cost: 90000, parent: 'hub',
    desc: 'All production +25%.', apply: (s) => { s.globalMult *= 1.25; }, x: 230, y: 345 },

  // island growth (repeatable)
  { id: 'expand', name: 'Expand Island', haw: 'Hoʻanaʻa', repeatable: true, parent: 'hub',
    desc: 'The island grows · all production +5%.', x: 230, y: 55 },
];

// --- state -------------------------------------------------------------------
const state = {
  food: 0, totalFood: 0, clicks: 0,
  clickBase: 1, clickMult: 1, globalMult: 1,
  owned: {}, buildMult: {},
  upgrades: {},            // tree upgrade id -> purchased
  islandExpands: 0,
  placements: [],          // { type, x, z }
};
BUILDINGS.forEach(b => { state.owned[b.id] = 0; state.buildMult[b.id] = 1; });

let placingType = null;    // building id currently being placed
let paused = false;

function buildingCost(b) { return Math.ceil(b.baseCost * Math.pow(COST_GROWTH, state.owned[b.id])); }
function expandCost() { return Math.ceil(EXPAND_BASE * Math.pow(EXPAND_GROWTH, state.islandExpands)); }
function clickPower() { return state.clickBase * state.clickMult; }
function cps() {
  let sum = 0;
  for (const b of BUILDINGS) sum += b.cps * state.owned[b.id] * state.buildMult[b.id];
  return sum * state.globalMult;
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

// --- save / load -------------------------------------------------------------
function save() {
  try {
    const data = {
      food: state.food, totalFood: state.totalFood, clicks: state.clicks,
      clickMult: state.clickMult, globalMult: state.globalMult,
      owned: state.owned, buildMult: state.buildMult,
      upgrades: state.upgrades, islandExpands: state.islandExpands, placements: state.placements,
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
    if (!Array.isArray(state.placements)) state.placements = [];
    // migrate legacy islandUpgrades into the unified upgrades map
    if (state.islandUpgrades) {
      for (const id of ['fertile', 'irrigate', 'grove']) {
        if (state.islandUpgrades[id]) state.upgrades[id] = true;
      }
      delete state.islandUpgrades;
    }
  } catch (e) { /* fresh start */ }
}

// --- UI ----------------------------------------------------------------------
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
    row.innerHTML = `
      <span class="row-name">${b.name} <em>${b.haw}</em></span>
      <span class="row-meta">${state.owned[b.id]} placed · +${fmt(b.cps * state.buildMult[b.id] * state.globalMult)}/s</span>
      <span class="row-cost">${fmt(cost)} ʻai</span>`;
    row.addEventListener('click', () => startPlacementFor(b));
    shop.appendChild(row);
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

function renderHUD() {
  $('food').textContent = fmt(state.food);
  $('cps').textContent = fmt(cps()) + ' /s';
  $('clicks').textContent = fmt(clickPower()) + ' per forage';
  $('total').textContent = 'lifetime: ' + fmt(state.totalFood) + ' ʻai · island tier ' + (state.islandExpands + 1);
}

function renderPlacementHint() {
  const hint = $('placeHint');
  if (placingType) {
    const b = BUILDINGS.find(x => x.id === placingType);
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

// --- actions -----------------------------------------------------------------
function doClick(x, y) {                 // forage: click your character
  if (paused) return;
  const gain = clickPower();
  state.food += gain; state.totalFood += gain; state.clicks++;
  floatText('+' + fmt(gain), x, y);
  renderHUD(); renderShop(); renderTree();
}

function collectFromBuilding(type, x, y) { // click a placed building to collect
  if (paused) return;
  const b = BUILDINGS.find(b => b.id === type);
  if (!b) return;
  const gain = Math.max(1, Math.round(b.cps * state.buildMult[b.id] * 2));
  state.food += gain; state.totalFood += gain; state.clicks++;
  floatText('+' + fmt(gain), x, y);
  renderHUD(); renderShop(); renderTree();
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
  const b = BUILDINGS.find(x => x.id === type);
  const cost = buildingCost(b);
  if (state.food < cost) { placingType = null; renderPlacementHint(); return; }
  state.food -= cost;
  state.owned[type]++;
  state.placements.push({ type, x: pos.x, z: pos.z });
  placingType = null;
  renderHUD(); renderShop(); renderTree(); renderPlacementHint();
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
  n.apply(state);
  if (n.fx === 'bloom') scene.bloomFlowers();
  if (n.fx === 'grove') scene.addGrove();
  renderHUD(); renderShop(); renderTree();
  save();
}

function doExpand() {
  if (paused) return;
  const cost = expandCost();
  if (state.food < cost) return;
  state.food -= cost;
  state.islandExpands++;
  scene.growIsland(EXPAND_RADIUS);
  state.globalMult *= EXPAND_BOOST;
  renderHUD(); renderShop(); renderTree();
  save();
}

// --- menu (pause / reset) ----------------------------------------------------
function toggleMenu() { $('menuOverlay').classList.toggle('show'); }
function togglePause() {
  paused = !paused;
  $('pauseBtn').textContent = paused ? '▶ Resume' : '⏸ Pause';
  $('pausedBanner').style.display = paused ? 'block' : 'none';
  $('menuOverlay').classList.remove('show');
  renderShop(); renderTree();
}
function resetProgress() {
  if (!confirm('Reset all progress? This cannot be undone.')) return;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  location.reload();
}

// --- boot --------------------------------------------------------------------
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
renderHUD(); renderShop(); renderTree(); renderPlacementHint();
$('menuBtn').addEventListener('click', toggleMenu);
$('pauseBtn').addEventListener('click', togglePause);
$('resetBtn').addEventListener('click', resetProgress);
window.addEventListener('beforeunload', save);
window.addEventListener('pagehide', save);

// --- main loop -----------------------------------------------------------------
let last = performance.now();
let acc = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused) {
    const gain = cps() * dt;
    if (gain > 0) { state.food += gain; state.totalFood += gain; }
  }
  acc += dt;
  if (acc > 0.5) {
    acc = 0;
    renderHUD(); renderShop(); renderTree();
    save();
  }
  scene.render(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);