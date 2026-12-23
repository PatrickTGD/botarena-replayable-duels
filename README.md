# BotArena — a replayable duel arena for autonomous bots

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/PatrickTGD/botarena-replayable-duels/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/PatrickTGD/botarena-replayable-duels/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Watch two autonomous bot strategies duel over sealed-bid delivery
orders, replay a loss move by move from its seed, and compare two
versions of your own bot on identical tasks. Static files, no build
step, no network requests, no sign-in.

## The discipline: sealed-bid delivery orders

- A duel has exactly **30 delivery orders**. Each needs 1–5 capacity
  units and has a price ceiling of 8–28 points.
- Each bot starts each leg with **24 capacity units**. Cost is
  **3 points per unit**.
- On every order both bots see the order size, the ceiling and their
  own remaining capacity, and submit one hidden integer bid, or pass.
- A bid is valid only **above cost**, **at or under the ceiling**, with
  enough capacity left. The **lowest valid bid wins**; on equal bids
  the fixed seat priority decides: **Seat 1 wins ties**.
- The winner spends the capacity and earns **bid − cost**. An order
  with no valid bid goes to nobody.
- Every order sequence is played **twice with the seats swapped**, so
  each bot holds Seat 1 once. Higher total wins; equal totals draw.

## Screens

1. **Arena** — pick bot A, bot B and a seed; play, pause, step
   forward/back order by order with both bids, the winner, capacity
   left and running score visible.
2. **Replay** — open any finished duel from its seed (or import its
   JSON log) and step through every order; each step says why the
   order was won or lost, tie-breaks included. Seed and duel-log hash
   are shown large.
3. **Leaderboard** — round-robin of all built-in bots (each pair,
   both seat orders): wins, draws, losses, league points (3/1/0) and
   average score.
4. **Compare versions** — run version X and version Y against the same
   three opponents on the same seeds; see the total difference and
   every order where the result changed.
5. **Developer** — the bot interface, plus JSON export and import of a
   full duel log (import re-hashes the log, so edits are visible).

Built-in deterministic bots: **Sprint** (low bids, volume), **Marge**
(margin), **Taktik v1/v2** (capacity-aware), **Zufall-fix** (seeded
pseudo-random), **Ledger** (profit per unit), **Sniper** (late strike).

## Determinism

The same seed and the same two bots always produce exactly the same
duel log. The replay screen shows the seed and a 12-hex-digit hash of
the canonical log (bids, winners, reasons and profits included).

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Any static server over `game/` works the same. `main.ts` is the
make.fun hand-in program: it copies `game/` and `screenshots/` to
`/output` and writes `dossier.json` via `vendor/makefun-game.ts`.

## The bot interface — add your own bot

A bot is a JavaScript object with one function. It receives only the
visible state and returns one integer bid, or `null` to pass:

```js
export const myBot = {
  id: "my-bot", name: "My Bot",
  style: "What it tries to do",
  bid(state, rng) {
    // state.order {n, size, ceiling, cost}
    // state.capacityLeft, state.ordersLeft, state.score, state.history
    // rng is seeded from the duel seed, so replays stay exact.
    return state.order.cost + 2;
  },
};
```

Add it to `REFERENCE_BOTS` in `game/js/reference-bots.js` and it joins
the arena, leaderboard and version comparison at once. Invalid bids
count as a pass, and the replay explains why.

## Layout

- `game/index.html` — page and styles; everything loads from `game/`
- `game/js/duel-engine-sealed-bid.js` — orders, bid judging, legs, totals
- `game/js/reference-bots.js` — the seven built-in bots + interface
- `game/js/duel-log-export-import.js` — log hash, explain, JSON in/out
- `game/js/arena-app-screens.js` — the five screens, transport, staging
- `screenshots/` — real browser renders (cover first)

MIT licensed. All names, art and code are original; no external
assets, fonts, scripts or network requests.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
