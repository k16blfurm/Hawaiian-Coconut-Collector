# 🥥 Hawaiian Coconut Collector

A 3D Hawaiian-themed idle / survival game — *Cookie Clicker, but 3D, and it keeps
playing while you watch the sun go down.*

You are a character on a growing tropical island. Forage ʻai (food) by hand, place
buildings, **hire workers** who visibly collect for you, sharpen tiered tools, and
live through a full day/night cycle.

## ▶ Play it live

**[k16blfurm.github.io/Hawaiian-Coconut-Collector](https://k16blfurm.github.io/Hawaiian-Coconut-Collector/)** —
hosted on GitHub Pages, no install needed. Prefer to run it yourself? See below.

## Highlights

- 🌴 **3D island diorama** — ocean, sand ring, palms, rocks, and horizon mountains,
  rendered with [Three.js](https://threejs.org) (vendored locally — runs fully offline).
- 🚶 **Walkable character** — camera-relative WASD movement; click yourself to forage.
- 🏗️ **Place buildings** — Coconut Palm (*niu*), Taro Patch (*loʻi kalo*), Fishing Canoe
  (*waʻa*), Fishpond (*loko iʻa*), Garden Farm (*māla ʻai*), and Village (*ahupuaʻa*).
- 👷 **Hire workers** — buildings don't run themselves. Hire workers (capped per
  building) and little figures appear on the island, bobbing as they collect ʻai for you.
- 🔪 **Tiered tools** — Knife (*wuhu*), Fishing Net (*muku*), Hoe (*ʻoʻō*), and Sickle
  (*maʻa*), each upgradeable through 4 tiers that multiply the ʻai yield of the
  resource they serve.
- 🗂️ **Tabbed menu** — Upgrades, Defenders, and Island Wars each get their own tab, so
  the trees get room to breathe instead of being stacked together.
- 🌇 **Day/night cycle** — a long ~10-minute day and a short ~1-minute night; sky,
  sun, stars, ocean, and lighting shift from dawn through noon to dusk and back.
- 🛶 **A living world** — NPC boats sail the ocean and birds circle the island.
- 🌊 **A vast ocean** — the sea stretches to the horizon with distant islands and
  volcanic peaks far offshore. Those horizon islands are rivals — your opponents in the
  island wars. Zoom out (scroll) to take in the whole expanse.
- 🎁 **Random events** — travelers, drifting canoes, and gifts wash ashore; meet them
  to gain workers or collect ʻai. Canoe & gift bounties scale with your current
  production, so they stay a meaningful bonus as your island grows.
- 🎲 **Pray to the gods** — offer ʻai for a blessing, a payout, or (sometimes) nothing.
- ⚔️ **Raiders & defense** — from day 3, raiders wash ashore and loot your ʻai.
  Muster a defense roster — Watchtowers, Warriors, Kahunas, Riflemen, Cannons, and
  War Ships — which appear as physical structures around your island, and whose
  combined power repels raiders (or click them to drive them off yourself). A second
  **Defenders tech tree** — Watchtower, Palisade Walls, War Party, Training Grounds,
  and Bastions — toughens your defenses further. Lose your last ʻai and you go broke.
- ⚔️ **Island wars** — the horizon islands are rivals. Spend a War Ship and ʻai to raid
  one (☰ Menu → Island Wars): win and you capture it — it flies your banner and pays
  steady ʻai every second; lose and your war party is repelled. From day 5, rivals you
  haven't captured send raiders against you.
- 🌦 **Weather & volcanoes** — storms halve your ʻai while workers shelter, tsunamis
  wash treasure ashore (and knock one building out for 30s), and the far volcano erupts
  in lava and ash. The HUD badge tracks the weather.
- 🏆 **An endgame** — gather 100M lifetime ʻai to "win" (then keep playing).
- 📱 **Mobile-friendly** — the purchase panel is now a **bottom drawer**: parked out of
  the way so the island and your character are always visible, popping up when you tap
  **🛒 Shop** and getting out of the way again the moment you pick a building to place.
  Touch screens also get a d-pad + Jump button, drag-to-orbit camera, compact stats,
  and **⛶ Fullscreen** (with a fallback for iOS Safari). Works in portrait and landscape.
  On iPhone, **Add to Home Screen** (Share menu) runs the game as a standalone app —
  true fullscreen, since iOS never lets a web page force it.
- 🌋 **Expand your ʻāina** — grow the island for more room and a ʻai bonus, and unlock
  global blessings (Chief's Blessing, Sacred Grove).
- 🪨 **An island with obstacles** — rocks wash up as you expand, and your character
  walks around rocks, coral, and buildings instead of through them.
- 💾 **Auto-save** — progress is stored in your browser and restored on reload.

## Getting started

The game uses ES modules + an import map, so it must be served over HTTP — opening
`index.html` via `file://` will not work. From the project folder:

```bash
python3 -m http.server 8734
```

then open <http://localhost:8734> in your browser.

## Controls

| Input | Action |
| --- | --- |
| **W A S D** / arrows | Walk (relative to where the camera looks) |
| **Shift (hold)** | Run — about 1.7× faster |
| **Space** | Jump |
| **Click your character** | Forage ʻai by hand |
| **Click a building** | Hand-harvest from it |
| **Click a traveler / canoe / gift / raider** | Meet it — join a crew, collect ʻai, or drive off raiders |
| **Drag** | Orbit the camera |
| **Scroll** | Zoom in / out |
| **🎲 Pray** | Offer ʻai to the gods for a blessing or payout |
| **☰ Menu** | Upgrade & defender trees (tabbed), Island Wars, pause, reset |
| **⛶ Fullscreen** | Toggle fullscreen (desktop & mobile) |
| **🛒 Shop** *(touch only)* | Pop the purchase drawer up from the bottom — it auto-hides while you place a building |
| **On touch screens** | A d-pad + Jump button appear automatically |

## The loop

1. Click your character to gather ʻai.
2. Spend ʻai to **place buildings** on the island.
3. **Hire workers** for each building — they collect ʻai over time, automatically.
4. Open the **☰ Menu**: hover any upgrade node to learn exactly what it does, then
   tap to buy. Tool tiers boost a resource's worker yield; blessings boost everything.
5. **Expand the island** when you run out of room.
6. **Defend & conquer** — muster defenses against raiders, spend War Ships to capture
   the rival islands on the horizon, and ride out storms, tsunamis, and eruptions.

## Tech

- Vanilla JS + Three.js r160 (`vendor/three.module.js`) — no build step, no CDN.
- HUD, shop, and menu are plain HTML/CSS; the upgrade tree is inline SVG.
- A service worker (`sw.js`) keeps the game fresh — network-first so releases load
  immediately on phones, with a cache fallback so it still runs offline.
- Progress persists via `localStorage` (key `hawaiian-clicker-save-v1`).

## Releasing

Every release: update this README, add an entry to [CHANGELOG.md](CHANGELOG.md),
and tag the commit (`vX.Y.Z`).

## License

See [LICENSE](LICENSE).