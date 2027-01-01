# 🥥 Hawaiian Coconut Collector

A 3D Hawaiian-themed idle / survival game — *Cookie Clicker, but 3D, and it keeps
playing while you watch the sun go down.*

You are a character on a growing tropical island. Forage ʻai (food) by hand, place
buildings, **hire workers** who visibly collect for you, sharpen tiered tools, and
live through a full day/night cycle.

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
- 🌇 **Day/night cycle** — every 120 seconds the island lives a full day: sky, sun,
  stars, ocean, and lighting shift from dawn through noon to night. The survival
  mechanics to come will hang off this clock.
- 🌋 **Expand your ʻāina** — grow the island for more room and a ʻai bonus, and unlock
  global blessings (Chief's Blessing, Sacred Grove).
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
| **Click your character** | Forage ʻai by hand |
| **Click a building** | Hand-harvest from it |
| **Drag** | Orbit the camera |
| **Scroll** | Zoom in / out |
| **☰ Menu** | Upgrade tree, pause, reset |

## The loop

1. Click your character to gather ʻai.
2. Spend ʻai to **place buildings** on the island.
3. **Hire workers** for each building — they collect ʻai over time, automatically.
4. Open the **☰ Menu**: hover any upgrade node to learn exactly what it does, then
   tap to buy. Tool tiers boost a resource's worker yield; blessings boost everything.
5. **Expand the island** when you run out of room.

## Tech

- Vanilla JS + Three.js r160 (`vendor/three.module.js`) — no build step, no CDN.
- HUD, shop, and menu are plain HTML/CSS; the upgrade tree is inline SVG.
- Progress persists via `localStorage` (key `hawaiian-clicker-save-v1`).

## Releasing

Every release: update this README, add an entry to [CHANGELOG.md](CHANGELOG.md),
and tag the commit (`vX.Y.Z`).

## License

See [LICENSE](LICENSE).