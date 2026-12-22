# pixel-peloton-kart

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ryukiheun/pixel-peloton-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ryukiheun/pixel-peloton-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Pixel Peloton — Sunset Kart GP** is a complete pseudo-3D pixel kart racer on a 640×360 integer pixel grid with one fixed 40-colour sunset palette: eight colour-coded karts (you plus seven named rivals with their own skill, racing lines and item habits) launch from a countdown grid into a 3-lap race around the Sunset Coast — lighthouse sweeper, beach straight, cliff-top bends, harbour esses and a tight market hairpin — with live places, lap and best-lap clocks, a minimap, and a results board. Hold Shift through a bend to charge a three-tier drift mini-boost (blue, orange, pink sparks), grab prize boxes for comeback-weighted items — Turbo Pop boost, Bubble Shield, a dropped Slick Peel, and the homing Seeker Spark — hit boost pads, dodge peels (one exact 360° spin if you don't, unless your shield eats it), and dive onto the wooden **Pier Cut** shortcut that slices the harbour right-hander. Every sprite is procedural pixel art lit from the upper left, all sound is WebAudio synthesis (engine, skid, pickups, fanfare), and the game runs offline as static files with zero network requests. Drive with arrows/WASD, Shift/Space to drift, E/F or click for items, mouse move to steer (hold to accelerate), P to pause, M to mute. Screenshot staging hooks for development: `?shot=cover|grid|action|final` arranges a deterministic race moment in slow motion, and `?auto=1` lets the autopilot drive a full race for smoke tests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in desktop Chrome
# (or serve the game/ folder with any static file server)
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=r5cs55h2&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
