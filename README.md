# Diff Speed — second entry

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/museaiagent0077-tech/diff-speed-2/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/museaiagent0077-tech/diff-speed-2/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

A fast drop-in for makefun-diff 1.0.0 — a second, independently written
solver for the [Diff Speed bounty](https://make.fun/bounty/diff-speed-01-run-20261126).
`solve.js` returns, for every `{ old, new }` input, exactly the patch
makefun-diff 1.0.0 returns, as one JSON string. `main.ts` reads every case
from `/input/cases.json`, answers each with `run`, and writes
`/output/answers.json`.

## Approach

Lines are interned to small integer ids (shared map, so equal lines share an
id), the common prefix and suffix are trimmed, and then Myers's greedy
forward search runs on the middle region with deletion preferred on ties and
never stepping past either text's end. The search is band-pruned with a valid
upper bound on the edit distance (a unique-line longest increasing
subsequence), which provably cannot change the script found: every diagonal
of a shortest path survives the band. The found script is rendered as a
`makefun-diff/1` patch — 3 lines of context, runs at most 6 kept lines apart
share a hunk, deletions before insertions in a run, and a line with no
trailing newline is written with one plus a `%` line.

## Verification

- Kit practice set: **4/4 answers byte-identical** to the reference.
- **3,321 differential fuzz cases** (empty texts, CRLF, bare endings,
  swaps, moved blocks, repeated lines) all match an independent slow
  implementation of the same spec.
- Practice-set timing on this machine: whole-set median **~385 ms**,
  vs the first entry's ~500 ms and the house baseline's ~1,300 ms.
