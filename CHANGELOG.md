# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

**Release process:** every release updates `README.md`, adds an entry here, and gets
a git tag (`vX.Y.Z`).

## [1.10.0] — 2027-01-02

The *no-more-stale-builds* release. The upgrade tree fits its menu, and the game now
updates itself on phones instead of serving week-old cached copies.

### Fixed

- **The upgrade tree was clipped inside the menu.** The modal now keeps its frame fixed
  and the tree pane scrolls within it, so the whole tree is reachable — no more
  connector lines running off the edges. The menu is also trimmed a touch on phones
  (82vh instead of 90vh).
- **Phones kept playing stale builds.** GitHub Pages caches for up to 10 minutes, so a
  phone could sit on an old version long after a fix shipped (this is why the button
  overlap kept "coming back" — it was already fixed in v1.9.0). The game now ships a
  **service worker**: network-first, so releases load immediately, with a cached copy
  as fallback when offline. Asset URLs are versioned per release too.

### Added

- `sw.js` service worker + `?v=` versioned asset references (bumped every release).

## [1.9.0] — 2027-01-02

The *button hygiene* release — no overlaps, a roomier landscape drawer, and real
fullscreen on iPhone via Add to Home Screen.

### Fixed

- **Jump no longer overlaps Shop/Pray** on narrow phones — it moved to sit above the
  d-pad, clear of the left-side button stack.
- **Pray tucks away while the shop drawer is open** — it was sitting on top of the
  drawer header and hiding the Buildings title.
- **The landscape purchase drawer was a sliver** — on short screens it now takes 80% of
  the height (was 58%), so purchases have room.

### Added

- **Standalone/PWA mode**: a web app manifest + iOS meta tags. On iPhone, *Share → Add
  to Home Screen* runs Hawaiian Clicker as a chromeless app — the only way to get true
  fullscreen on iOS, which never lets a web page force it. On desktop/Android, ⛶ still
  does real fullscreen; where the API is missing, ⛶ falls back to a clean full-view
  mode (HUD overlays hidden).

## [1.8.0] — 2027-01-02

The *mobile drawer* release. Purchases move out of the way entirely: the shop becomes a
bottom drawer that pops up on demand, and the island — and your character — stay visible.

### Changed

- **The purchase panel is now a bottom drawer on touch devices.** It's parked off-screen
  by default (so portrait mode finally shows the island and your character), pops up when
  you tap **🛒 Shop**, and slides away automatically the moment you tap a building to
  place — you place it, you see it land.
- **Stats overlay is compact on phones** — smaller title, food count, and sub-lines so
  the HUD stops eating the scene.

### Added

- **Fullscreen fallback for iOS Safari**, which has no element-fullscreen API: ⛶ hides
  the HUD overlays instead, giving a clean full-view mode.

### Fixed

- **Portrait mode was unplayable** — the always-visible purchase panel covered the
  character. The drawer design removes the obstruction; the panel only exists while you
  are shopping.

## [1.7.0] — 2027-01-02

The *mobile usability* release. The broken Defenders icons are fixed, phones get a
fullscreen button and a shop toggle, and the pray/gambling zoom bug is gone.

### Fixed

- **Defenders tab icons were black/unstyled.** Every tech-tree style rule was scoped to
  `#tree`, so the defense tree rendered with no fills or strokes. All 20 rules now use a
  shared `.tech-tree` class applied to both trees — they render identically by
  construction.
- **Tapping 🎲 Pray (gambling) zoomed the page in on mobile.** Phone browsers were
  applying double-tap page zoom to quick taps. `touch-action: manipulation` on
  `html, body` disables it while keeping single taps and drag-to-orbit working.
- **Landscape phones fell through to the desktop layout** (they're wide but *short*),
  which made purchasing food/defense unusable. The mobile breakpoint now also matches
  on height (`max-height: 560px`), so landscape gets the reflowed layout too.

### Added

- **⛶ Fullscreen button** (top-right, beside ☰ Menu) — toggles fullscreen on desktop
  and mobile alike.
- **🛒 Shop toggle** (touch devices only) — hides the purchase panel entirely so it
  stops covering your character in portrait mode; tap again to bring it back.

## [1.6.0] — 2027-01-01

The *navigation & obstacles* release. The upgrade menu gets organized into tabs, and
the island starts pushing back — rocks wash up as you grow, and nothing walks through
anything.

### Added

- **Tabbed menu.** The ☰ menu is now three tabs — 🌱 Upgrades · 🛡 Defenders · ⚔ Wars —
  so each tree gets its own full panel instead of being stacked and squeezed together.
- **Character collision.** Rocks, coral, and your placed buildings now block walking.
  Your character slides along obstacles instead of passing through or getting stuck, so
  the island has real furniture to navigate around.
- **Growing rocks.** Every time you expand the island, 1–2 random rocks wash up on the
  fresh land. They block walking and building placement just like the island's original
  rocks — the more you grow, the more obstacles appear.

### Changed

- **Tech-tree nodes render bigger.** Tightened the trees' SVG viewBox to hug the nodes
  (the old boxes carried dead margin around them), so nodes are ~25% larger and easier
  to read and tap. The over-tight height cap that was crushing the trees on phones is
  gone too.

## [1.5.0] — 2027-01-01

The *island wars & weather* release. The horizon islands become rivals you can conquer,
storms and volcanoes shake up the island, runaway ʻai bounties are tamed, and mobile
controls get a once-over.

### Added

- **Island wars.** The five islands on the horizon are now rivals. Open the ☰ Menu →
  **Island Wars** and spend a War Ship (*Waʻa Hakā*) plus ʻai to raid one: succeed and
  you capture it — it flies your banner and pays a steady ʻai bonus every second; fail
  and your war party is repelled (the ʻai is spent). Capture them all for the fullest
  empire. From day 5, any rival you haven't captured will send raiders against your
  island.
- **Weather & volcanoes.** From day 2, weather strikes on its own clock: **storms** roll
  in and halve your ʻai while workers shelter (but wash up a gift), **tsunamis** wash
  treasure ashore and knock one building out for 30s, and the far **volcano erupts** —
  lava and ash light up the horizon and enrich the shore. A HUD badge always shows the
  current weather.

### Changed

- **Visitor bounties scale with your production, not an explosion.** Canoe and gift ʻai
  rewards used to be `base × 3^(island expansions)` — an unbounded exponential that could
  balloon to astronomically silly numbers (a "centillion" from a single canoe) as the
  island grew. They're now sized off your current ʻai production (a canoe ≈ 25 seconds of
  output, a gift ≈ 10) plus a capped island-tier bonus, so they stay a meaningful bonus
  that never runs away.

### Fixed

- **Mobile camera controls.** Touch drags were being eaten by text-selection / tap
  highlight (the page "thought it was text"), making orbit-on-drag hard. Disabled both on
  the canvas and body so camera orbit works smoothly on touch screens.
- **Upgrades menu is phone-sized.** The tech-tree SVGs rendered ~490px tall on mobile;
  they're now capped to ~34vh so the menu fits and scrolls comfortably.

## [1.4.0] — 2027-01-01

The *defenders* release. Defense becomes physical, a dedicated Defenders tech tree
arrives, and the sky is fixed.

### Fixed

- **Skybox no longer black.** The camera's far clip plane (600) was smaller than the
  enlarged sky dome (1200), so the sky was clipped and rendered black. Far plane
  raised to 2000, and fog pushed out to match the bigger world so distant islands and
  peaks stay visible instead of being smothered.

### Added

- **Physical defense structures.** Defense units now appear as real structures around
  your island — Watchtowers, Warriors, Kahunas, Riflemen, and Cannons on land, and War
  Ships moored just off the shore. They re-position as the island grows.
- **Defenders tech tree.** A second upgrade tree in the menu, dedicated to defense:
  Watchtower → Palisade Walls → War Party, and Training Grounds (+25% defense power)
  → Bastions (raiders 20% weaker).

## [1.3.0] — 2027-01-01

The *defense & horizons* release. A full defense roster answers the raiders, and
the world opens up — a vast ocean with distant islands on the horizon.

### Added

- **Defense roster.** A new Defense section in the side panel: Watchtower (*Hale
  Kīʻi*), Warrior (*Lawaiʻa*), Kahuna, Rifleman (*Māʻa ʻIli*), Cannon (*Pū*), and
  War Ship (*Waʻa Hakā*). Each raises your defense power; costs grow as you raise
  more of the same.
- **Raider repulsion.** When your total defense power meets or exceeds a raider's
  strength — which grows each day — raiders are repelled instead of looting. The HUD
  and the Defense panel show your power versus the current threat.
- **A vast ocean.** The sea is now ~4× wider in every direction and the sky dome grew
  to match; the camera zooms out much farther (to 160) so you can see the whole expanse.
- **Distant islands & far-off peaks.** Five small islands sit out on the horizon and
  the background hills / volcano were pushed ~2.5× farther away — other lands, waiting
  for the island wars.

### Changed

- Ocean wave frequency rescaled for the larger plane — gentler, longer swells that
  don't alias at the new scale.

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

- More survival mechanics keyed to the day/night clock (food upkeep,
  night-time hazards).