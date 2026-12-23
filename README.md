# Pixel Kart GP

[![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ryukiheun/pixel-peloton-kart/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ryukiheun/pixel-peloton-kart/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

A pixel 2.5D kart racer in a single static HTML file. Race 3 laps against 7 AI rivals on a
curving, hilly pseudo-3D track with parallax scenery, drift boost, slipstream, items
(mushroom boost, banana, shield), boost pads, a rank/lap/time HUD with minimap, and WebAudio
engine and effect sounds. No build step, no network requests, no external assets.

![Gameplay](screenshots/1-play.jpg)

## Controls

- **Arrows / WASD** — drive
- **Mouse** — steer; **click** — use item
- **Shift** — drift (release for boost)
- **Space** — use item
- **P / Esc** — pause, **M** — mute
- Touch: hold left/right side to steer

## Run

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server 8080
# then open http://localhost:8080/game/
```

The entry program copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
