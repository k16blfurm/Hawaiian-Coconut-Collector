# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

**Release process:** every release updates `README.md`, adds an entry here, and gets
a git tag (`vX.Y.Z`).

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