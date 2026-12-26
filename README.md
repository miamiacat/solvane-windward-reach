# Solvane: Windward Reach

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/miamiacat/solvane-windward-reach/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/miamiacat/solvane-windward-reach/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world relay journey in the browser. You are a young relay-tuner
crossing a wind-carved island — southern harbor, meadow market town, pine
forest and waterfall, amber dunes, and snowbound summit — on foot and by
brass hover-cart, rekindling seven dormant harmonic wind-relays before the
summit sky-lens can shine again.

## Play

Serve `game/` with any static file server and open `index.html`, or simply open
`game/index.html` in desktop Chrome. No network requests, no build step, no
libraries: a hand-written WebGL renderer, analytic terrain, procedural audio.

- **W A S D** move · **mouse drag** look · **wheel** zoom
- **Shift** sprint · **Space** jump · **E** talk to villagers / ride the hover-cart
- **M** chart of Solvane (full map with the golden relay route) · **N** sound

Follow the golden beacon and the dashed route on the minimap through seven
quest relays, talk to six villagers, gather 18 keepsakes, and watch the island
turn from dawn to dusk — lamps light, the lighthouse beam sweeps, and the
windmill sails keep turning.

## Layout

- `game/index.html` — page and HUD (quest card, compass, minimap, chart)
- `game/src/world-data.js` — island design: landmarks, quests, villagers, keepsakes
- `game/src/terrain.js` — analytic island heightfield, biomes, relay road
- `game/src/world-build.js` — town, nine landmarks, forests, dunes, roadside detail
- `game/src/entities.js` — relay-tuner, hover-cart, villagers, gulls, clouds
- `game/src/gl-renderer.js` — minimal WebGL renderer (sun, fog, gradient sky)
- `game/src/hud.js` — minimap, compass ribbon, full-screen chart
- `game/src/audio.js` — procedural wind and relay chimes (WebAudio, no files)
- `game/src/main.js` — game loop, movement, cart driving, quests, day cycle
- `main.ts` — hands the game in: copies `game/` + `screenshots/`, writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

Screenshot poses for the entry are reproducible with `?shot=cover|coast|falls|snow|map`.

MIT licensed. All names, art and music are original to this entry.
