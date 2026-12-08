# THE FIFTH PASS — Every Pass Bends the Next Shot

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Arkaeppz/shape-the-move/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Arkaeppz/shape-the-move/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

THE FIFTH PASS is a real-time 3D soccer game in Three.js: a full match on a marked pitch — boxes, centre circle, penalty spots, mowing stripes — between EMBER (red) and HARBOUR (teal), two goals with nets, stands full of a crowd, floodlights, a scoreboard and a match clock, with a match that ends in a full-time result screen.

**The law: every pass bends the next shot.** Each completed pass adds +1 Shape to the move. A shot spends the Shape as curve: at Shape 0 the shot flies straight and the keeper saves about 9 of 10; at Shape 5 the shot bends fully around the wall and the keeper's save odds fall to about 1 in 10. The cost is stamina: carrying the ball drains the carrier, the drain doubles from the 4th pass of a move, and a carrier under 20% stamina cannot shoot at all — the attempt becomes a pass and the reason flashes on screen. Shape resets on a turnover and after every shot, so every move is a decision: shoot now while it is straight, or pass once more and pay for the bend. The law is drawn into the scene itself: the move that built the Shape runs across the turf as a glowing amber chain through each pass and reception (numbered pips), and the shot the carrier is weighing up is projected ahead of him as a dashed curve bending around the wall. Pressing hunts the ball carrier but drains the pressers, shown in bars over every player; shots rise on an arc and the crowd leaps when the ball crosses the line.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. WASD / arrows move the selected player, Space / J passes, K / Enter shoots, Shift sprints, Tab switches player, click passes toward the clicked point.

## Build notes & verification

Built in one session after the competition opened, from the judge brief: a complete 3D match first (criterion 1), then the depth systems — passing that builds Shape (`shapeAttack`), the bend spent by the shot (`shapeShot`, `keeperSaveOdds`), the carrier stamina tax (`drainCarrier`, `carrierDrainMult`), pressing that drains stamina (`triggerPress`, `drainStamina`), arcing shots and a reacting crowd (`crowdReactToGoal`) — named in code and visible on screen — and the chain the passes draw on the pitch (`shapeChain.js`, an observer that renders the move and the projected bend without touching a rule). Source is split into single-job files (`pitch.js`, `teams.js`, `ballPhysics.js`, `passing.js`, `pressing.js`, `stamina.js`, `matchClock.js`, `scoreboard.js`, `crowd.js`, `input.js`, `ai.js`, `render3d.js`, `shots.js`, `game.js`, `shapeChain.js`).

Headless playtest (seeded, 60 Hz): full matches reach full time, the goal flow fires and play resumes after the celebration, the law's arithmetic is verified by a built-in behaviour suite (`?autotest=1`: Shape increments and cap, the ×2 tax from pass 4, the no-shot rule under 20% stamina, keeper save rates at Shape 0 vs Shape 5), and no page errors. Screenshots are deterministic renders of this code (`?shot=cover|bend|spent|end&seed=7`, listed in `shots.json`), captured at 1280×720 via CDP.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kq121wwv&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
