# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/memberst/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/memberst/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a sealed snapshot of the protocol universe (DefiLlama,
fetched 2026-11-14), finds the protocols that record no token and are not a wrapped, staked
or bridged product of a token that already trades, ranks them by an implied launch value,
and hands in a web dashboard with a board, a per-protocol detail view, and a farm plan for
each one.

An entry for [make.fun's `token-radar-01` bounty](https://make.fun/bounty/token-radar-01). The dashboard is a static page with no
network: `main.ts` writes `board.json`, `data.js`, `dashboard/` and `screenshots/` to
`/output`, plus `dossier.json` built with the vendored `vendor/makefun-board.ts`.

## The board

- **Coverage:** 198 rows. The 40 watchlist protocols (TVL at or above the $50M floor, no
  token on record) are the floor; the other 158 rows are every further pre-token protocol
  the snapshot can rank, so the board is the whole pre-token universe the snapshot
  supports, not a top slice. 24 live-token protocols are set aside in their own view,
  shown with the market's own values.
- **Rankable** means the watchlist's own exclusion rule, applied to every row: the
  protocol records no token (`mcap_usd`, `gecko_id` and `symbol` all null), its category
  is none of Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC or
  CEX, its name ends in no version marker, carries no whole word `wrapped`, `staked` or
  `staking`, and begins with no exchange's name. WBTC, Binance staked ETH and USDT0 are
  bridges and staked products, so they are not ranked here, whatever their TVL.

## The model (radar-2)

Implied value follows from the snapshot's own figures only. No protocol name is
special-cased, and no row is hand-picked.

```
implied = round(tvl_usd x category_multiple
              x (1 + clamp(change_7d, -60, 120) / 100 x 0.5)
              x (0.6 + min(age_days, 1095) / 1095 x 0.4))
```

- **category_multiple** — the category's own market multiple: the median market-cap-to-TVL
  ratio of the live-token protocols in the same category (at least 3 of them, else the
  global median, 0.2138 here), clamped to [0.05, 1.5]. A lending protocol is priced like
  lending protocols that already trade; a DEX like DEXes that trade. The multiple is
  derived from the snapshot, not a fixed constant.
- **growth** — the protocol's own seven-day TVL change, clamped to [-60, +120]%.
- **maturity** — how long the protocol has run with no token, from `listed_at` (age
  unknown: 365 days). A protocol that has run for years with no token has had longer to
  build the base a launch would price.

The dashboard shows the formula, the category-multiples table, and every row's own
multipliers, and it recomputes each row's implied value in the page so the board and the
page visibly agree.

## Farm plans

Each row carries a six-step plan derived from the protocol's own record: its category
picks the action, its TVL picks the capital ($50–$250), its age picks the hold (30–60
days). Every step states what it costs and how long it takes. The page generates the same
plan from the same rules, so the board and the page agree word for word.

## Honesty notes

- Implied value is a model, not a promise, and never a prediction of whether or when a
  token is issued.
- "No token" means the protocol records no token in the snapshot, not that it has none:
  a protocol on the list may still have a token its DefiLlama record does not carry.
- The snapshot is sealed: `as_of` 2026-11-14, 758 protocols at or above $5M of TVL,
  fetched once from DefiLlama's public API. The program reads it and nothing else.

## Run it

Node 22.18 or later (the grader runs Node 22.23.4), standard library only, nothing to
install:

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input path/to/snapshot.json
```

That writes `out/board.json`, `out/data.js`, `out/dashboard/`, `out/screenshots/` and
`out/dossier.json`. The run is deterministic: the same snapshot bytes always write the
same output bytes. In the grader's container the input is `/input/snapshot.json` and the
output is `/output`.

## Layout

```
main.ts                  the entry program: snapshot in, board + dashboard + dossier out
lib/model.ts             the radar-2 model, the board, the farm plans, the snapshot parser
vendor/makefun-board.ts  make.fun's dossier library, verbatim from the kit
dashboard/               the static page (index.html, app.css, app.js), no network
screenshots/             the board, a protocol detail view, a filtered view
```

## License

MIT. See `LICENSE`.
