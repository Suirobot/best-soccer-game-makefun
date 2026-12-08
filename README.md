# best-soccer-game-makefun

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Suirobot/best-soccer-game-makefun/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Suirobot/best-soccer-game-makefun/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Pocket Derby** — an original five-a-side arcade football game for the browser. You steer Ember FC (red) against the AI-run Tide FC (blue) on a striped pitch with full markings, two netted goals, a live crowd and a three-minute clock. Dribble, sprint on a stamina budget, pass into space, charge shots that rise toward the top corner, slide in to win the ball back, and beat a goalkeeper who dives. Throw-ins, corners, goal kicks, kickoffs after every goal, a scoreboard with match stats at full time — and every sound, from the whistle to the crowd swell, is synthesised live with WebAudio. No assets, no build step, no network: open it and play.

Controls: WASD/arrows move · SHIFT sprint · J pass · hold K (or the mouse) to charge a shot, release to fire · L tackle · P pause · ENTER start/rematch.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
# (any static file server pointed at game/ works too)
```

The entrypoint `main.ts` packages the game for the bounty: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `buildDossier`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dtmbvfy0&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
