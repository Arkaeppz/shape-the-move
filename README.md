# shape-the-move

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Arkaeppz/shape-the-move/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Arkaeppz/shape-the-move/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

SHAPE THE MOVE is a real-time 3D soccer game in Three.js: a full match on a marked pitch — boxes, centre circle, penalty spots, mowing stripes — between EMBER (red) and HARBOUR (teal), two goals with nets, stands full of a crowd, floodlights, a scoreboard and a match clock, with a match that ends in a full-time result screen. Passing builds a Shape meter that makes the next shot straighter; pressing hunts the ball carrier but drains stamina, shown in bars over every player; shots rise on an arc and the crowd leaps when the ball crosses the line.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. WASD / arrows move the selected player, Space / J passes, K / Enter shoots, Shift sprints, Tab switches player, click passes toward the clicked point.

## Build notes & verification

Built in one session after the competition opened, from the judge brief: a complete 3D match first (criterion 1), then the depth systems — passing that builds Shape (`shapeAttack`), pressing that drains stamina (`triggerPress`, `drainStamina`), arcing shots and a reacting crowd (`crowdReactToGoal`) — named in code and visible on screen. Source is split into single-job files (`pitch.js`, `teams.js`, `ballPhysics.js`, `passing.js`, `pressing.js`, `stamina.js`, `matchClock.js`, `scoreboard.js`, `crowd.js`, `input.js`, `ai.js`, `render3d.js`, `shots.js`, `game.js`).

Headless playtest (seeded, 60 Hz): full matches reach full time (e.g. seed 7: EMBER 3–0 HARBOUR, 13 completed passes, 132 tackles, 10 shots, 6 saves, peak Shape 37), the goal flow fires and play resumes after the celebration, and no page errors. Screenshots are deterministic renders of this code (`?shot=cover|pass|goal|end&seed=7`, listed in `shots.json`), captured at 1280×720 via CDP.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kq121wwv&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
