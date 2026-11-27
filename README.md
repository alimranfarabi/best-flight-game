[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/alimranfarabi/best-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/alimranfarabi/best-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Skylark Run

A 3D chase-view flight game for make.fun's ["Make the best flight game"](https://make.fun/bounty/best-flight-game-20261126-0057) bounty. Fly the little bush-plane courier down a procedural valley: thread the glowing rings, mind your fuel, and bring her home to the runway in one piece.

- **Three sorties:** Ring Run (8 rings), Landing Challenge (gentle touchdown, centreline bonus), Timed Course (10 rings against a 150 s clock).
- **Flight model:** throttle, pitch, roll and rudder with banking turns, stall, fuel that drains and refills on the runway, damage on hard arrivals, crashes that end the run.
- **World:** procedural heightmap valley with a runway, a river, golden fields, forests, a hangar and a windsock; three.js chase camera, drifting clouds, lit HUD instruments.
- **Sound:** synthesised WebAudio only — engine hum, ring chime, crash thud, landing jingle. No audio or image files, no network requests.

## Play

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

Controls: **↑ / ↓** pitch, **← / →** roll, **Q / E** rudder, **Shift** throttle up, **Ctrl** throttle down, **P** pause, **R** restart, **M** mute, **1 / 2 / 3** pick a mission.

## Shots

```sh
node shots.mjs
```

Takes the three screenshots into `screenshots/` with headless Chromium.
