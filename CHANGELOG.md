# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

**Release process:** every release updates `README.md`, adds an entry here, and gets
a git tag (`vX.Y.Z`).

## [1.2.0] — 2027-01-01

The *defense & mobile* release. Raiders raise the stakes, a defense tree answers
them, Shift makes you fast, the numbers go up forever, and the game now works on
phones.

### Added

- **Raiders.** From day 3, armed raiders wash ashore and loot your ʻai every 5
  seconds while they're here. Click them to drive them off. If they take your last
  ʻai you go **broke** — the run ends, but a "Rise again" button starts you fresh.
- **Defense tech tree.** Watchtower (*Hale Kīʻi*, 250K) — raiders 40% less likely
  to come · Palisade Walls (*Pā*, 600K) — theft reduced 45% · War Party (*Lawaiʻa*,
  1.5M) — raiders driven off within 12s of landing.
- **Run.** Hold Shift to move ~1.7× faster, with a matching hurry-bob.
- **Mobile support.** On touch screens a virtual d-pad + Jump button appear
  automatically, `touch-action` is set so dragging orbits the camera on touch, and
  the HUD / panel / menu reflow for small screens (≤768px). Tapping a building row
  twice now cancels placement — handy without a right-click.

### Changed

- **Bigger numbers, no ceiling.** The ʻai display now runs K → M → B → T → Qa → Qi
  → Sx → Sp → Oc → No → Dc (10³³), then switches to scientific notation, so
  late-game values never wrap or cap.
- **Endgame raised** to 100M lifetime ʻai (from 10M) — the real finish line.
- **Visitors land on the shore.** Travelers, canoes, gifts, and raiders now wash up
  along the island's edge instead of anywhere on it, and that edge — plus the birds'
  circling path — moves outward as you expand the island.

### Fixed

- **Number formatting at exact power boundaries** — e.g. 10³³ used to render
  "1000No"; it now correctly reads "1Dc".

## [1.1.0] — 2027-01-01

The *living island* release. The island came alive — boats, birds, travelers, and
gifts — you can gamble ʻai with the gods, jump, and there's an endgame to work toward.

### Added

- **Random island events.** Travelers, drifting canoes, and gifts wash ashore every
  ~45–90s (up to 3 at a time). Walk over and click to meet them: a traveler joins the
  building with the most open worker slots — or, if there are none, works the land
  free (+5% ʻai each). A canoe brings a bounty of ʻai that scales with how far you've
  expanded your island (from ~1,000 up toward ~1,000,000), and gifts bring a smaller
  stash.
- **Pray to the gods.** A 🎲 Pray button lets you sacrifice ʻai (an offering of about
  30 seconds of production) for a roll of the dice: 35% a 3× payout, 30% a 1.5×
  payout, 25% a temporary ×1.5 "blessed" multiplier for 90 seconds, and 10% the gods
  stay silent and keep your offering.
- **Endgame.** Gather 10,000,000 lifetime ʻai and a victory banner celebrates your
  thriving island (with your stats) — then you can keep playing.
- **Jump.** Press Space to hop.
- **A living world.** NPC boats sail the ocean around the island and birds circle
  overhead, flapping as they go.
- **Three new global upgrades.** Feast, Guardian (×1.2 ʻai), and Ancestral Wisdom
  (×1.3 ʻai) join the blessing tier of the tech tree.
- **Play-it-live link** to the GitHub Pages build in the README.

### Changed

- **Day/night retuned** to a long ~10-minute day and a short ~1-minute night, and
  **night is brighter** — lifted sky palette, a daylight floor, and stronger lights so
  the island stays playable after dark.
- **The four default background palms are gone**; the island starts clear and palms
  come only from what you place (and the Sacred Grove).
- The upgrade tree canvas grew to fit the new blessing nodes.

### Fixed

- **Rocks and coral now block placement.** You can no longer build on the island's
  rocks / coral patches (they were purely decorative before).
- **The sand ring grows with the island.** Previously, once the island outgrew the
  fixed sand disk you could see water *under* the island; the sand now tracks the
  island's radius so the shoreline always covers it.

## [1.0.0] — 2027-01-01

The *automation & tools* release. Upgrades became gear you actually use, workers
became people you can see, and the upgrade tree moved into the menu.

### Added

- **Tiered tools.** Knife (*wuhu*), Fishing Net (*muku*), Hoe (*ʻoʻō*), and Sickle
  (*maʻa*) are now tiered items — each has 4 tiers (e.g. Sharpened → Fine → Keen →
  Legendary) bought in order. Every tier multiplies the ʻai yield of the resources
  its tool serves: knife → palms · net → canoe & fishpond · hoe → taro & farm ·
  sickle → village. Tool nodes show tier pips and the next tier's price, and turn
  to `✓ MAX` when fully upgraded.
- **Visible workers.** Hired workers now appear as little figures around each
  building — colored per resource, facing the building, bobbing as they work —
  replacing the old invisible sparkle pulses.
- **Upgrade tree in the ☰ menu.** The tech tree moved out of the side panel into a
  full-screen menu modal (with backdrop + close button). Hovering any node now
  explains exactly what it does: which resources it boosts, your current tier and
  its effect, and the next tier's cost and multiplier.

### Changed

- The old one-shot forage/speed/yield upgrades are retired; tool tiers replace them.
  Existing saves keep their buildings, workers, island size, and blessings — tools
  are re-bought from tier 1.
- Manual foraging now scales with global bonuses (island expansions, blessings)
  instead of the retired one-shot upgrades.

## Earlier releases

From the repository history (pre-1.0, untagged):

- `added day/night` — day/night cycle: sky gradient, sun arc, stars, ocean, and
  lighting shift across a 120-second day; the HUD shows the day number and phase.
- `Added Game Play Features` — walkable character, upgrade tech tree, pause/reset menu.
- `Added resources` — buildings and island expansion.
- `Update README with game goal information` — README goal blurb.
- `Initial game release` — 3D island diorama, click-to-forage economy, save/load.
- `Initial commit` — project scaffolding.

## [Unreleased]

### Planned

- More survival mechanics keyed to the day/night clock (food upkeep, storms,
  night-time hazards).