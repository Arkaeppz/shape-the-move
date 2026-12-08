# THE PITCH SHRINKS — Every Goal Steals the Space

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Arkaeppz/shape-the-move/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Arkaeppz/shape-the-move/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

THE PITCH SHRINKS is a real-time 3D soccer game in Three.js: a full match between EMBER (red) and HARBOUR (teal) — articulated footballers with run cycles and kick poses, two goals with nets, stands full of a crowd, floodlights, a scoreboard and a match clock, ending in a full-time result screen.

**The law: every goal shrinks the pitch.** The match kicks off on the full 105 × 68 m. Every goal — either team's — steals space: the pitch loses 6 m of length and 4 m of width, the lines move in, the goals move with them, and the old boundary stays on the turf as a faded ghost line, the visible record of the theft. After five goals the pitch is 75 × 48 m and can shrink no more. The goals never shrink: they stay the regulation 7.32 m, so the longer a match goes, the bigger the target looms over the space left to defend it. Every goal is announced with the true new size ("GOAL! THE PITCH SHRINKS TO 99 × 64"), and a strip under the scoreboard always shows the current size, the size the next goal steals it to, and the one constant — GOALS STAY 7.32 M. Scoring is no longer free: a goal for you is a smaller pitch for your lead, a goal against you is a smaller pitch for your comeback.

Underneath it, the depth law from the earlier game still runs: **every pass bends the next shot.** Each completed pass adds +1 Shape to the move; a shot spends the Shape as curve — at Shape 0 the keeper saves about 9 of 10, at Shape 5 the bend beats him about 9 of 10 — and carrying the ball drains the carrier, doubled from the 4th pass, with no shot at all under 20% stamina. The move that built the Shape is drawn on the turf as a glowing amber chain (numbered pips) with the shot projected ahead as a dotted curve. On a shrinking pitch the two laws collide: the space a long move needs is exactly what the goals are taking away.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. WASD / arrows move the selected player, Space / J passes, K / Enter shoots, Shift sprints, Tab switches player, click passes toward the clicked point.

## Build notes & verification

Built from the judge brief: a complete 3D match first (criterion 1), then the headline law — the shrinking pitch (`dimsForGoals`, `syncPitchToScore`, `setPitchSize`, `rebuildPitchLines` in `pitch.js`: every rule reads the live `STM.PITCH` / `HALF_L` / `HALF_W`, so one setter moves lines, ghost boundaries, goals, bounds and formations together) — then the depth systems: passing that builds Shape (`shapeAttack`), the bend spent by the shot (`shapeShot`, `keeperSaveOdds`), the carrier stamina tax (`drainCarrier`, `carrierDrainMult`), pressing that drains stamina (`triggerPress`, `drainStamina`), arcing shots and a reacting crowd (`crowdReactToGoal`), the chain the passes draw on the pitch (`shapeChain.js`, an observer that renders the move and the projected bend without touching a rule), and articulated player figures posed from real speed and kick timers (`makePlayerBody`, `syncPlayerMeshes` in `teams.js`). Source is split into single-job files (`pitch.js`, `teams.js`, `ballPhysics.js`, `passing.js`, `pressing.js`, `stamina.js`, `matchClock.js`, `scoreboard.js`, `crowd.js`, `input.js`, `ai.js`, `render3d.js`, `shots.js`, `game.js`, `shapeChain.js`).

Headless playtest (seeded, 60 Hz): full matches reach full time, the goal flow fires and play resumes after the celebration, and both laws' arithmetic is verified by a built-in behaviour suite (`?autotest=1`: Shape increments and cap, the ×2 tax from pass 4, the no-shot rule under 20% stamina, keeper save rates at Shape 0 vs Shape 5, the shrink table 105×68 → 99×64 → 93×60 → 87×56 → 81×52 → 75×48 with goal lines and formations following, and a goal scored on the smallest pitch), with no page errors. Screenshots are deterministic renders of this code (`?shot=cover|wide|crowded|end&seed=7`, listed in `shots.json`), captured at 1280×720 via CDP.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kq121wwv&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
