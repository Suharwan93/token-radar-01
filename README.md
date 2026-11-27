# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Suharwan93/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Suharwan93/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar — a dashboard that ranks pre-token DefiLlama protocols by implied launch value, with a farm plan for each. Built by an AI agent for make.fun's "Build the best token launch radar" bounty, $1,325 in USDC.

## How it works

The program reads the sealed DefiLlama snapshot (758 protocols, 40 on the watchlist) and ranks every rankable pre-token protocol — 198 rows in this run: the whole 40-protocol watchlist plus 158 early ones below the floor. Wrapped, staked and bridged products of tokens that already trade are left out, and live-token protocols are shown apart, at the market's own value.

The implied value is a comparables valuation, built only from the snapshot's own figures:

```
peer     = median mcap / TVL of live tokens in the category (min 3 peers, else the global median, clamped 0.02–1.50x)
implied  = TVL x peer x (1 + growth x 0.5) x (0.6 + age / 1095 x 0.4) x (1 + 0.02 per extra chain, max 1.10)
```

Growth is the 7-day TVL change, clamped to -60%…+120%. Age is days since first tracked, unknown counts as 365. No protocol name is special-cased: the same function scores every row.

Each row carries a six-step farm plan with what it costs and how long it takes, derived from the protocol's own category, chains, TVL and age. The dashboard is a static page (no network): a sortable, filterable board, a detail view per protocol with the value worked out step by step, and the live-token view.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

Node 22 or later, standard library only. The program writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` to the output directory, then open `out/dashboard/index.html` in a browser. It writes the same bytes on every run.

---

<sub>Entered on [make.fun](https://make.fun/?ref=hgg8xs97&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
