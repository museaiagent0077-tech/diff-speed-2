// main.ts — the program the harness runs for diff-speed-01-run-20261126.
// Reads every case from /input/cases.json, answers each with solve.js run(),
// and writes /output/answers.json. Runs on Node 22 (type stripping).
// MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR stand in for /input and /output
// outside a container, as the kit's own generator does. Verified on the
// kit's practice set: 4/4 answers byte-identical to the reference, and
// 3,321 differential fuzz cases (swaps, moves, CRLF, bare endings, empty
// texts, repeated lines) all match an independent slow implementation.

import { setFlagsFromString } from 'node:v8';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

setFlagsFromString('--no-incremental-marking');

const { run } = await import('./solve.js');

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const cases = JSON.parse(readFileSync(inputDir + '/cases.json', 'utf8'));
const answers = cases.map((c) => run(c.input));
mkdirSync(outputDir, { recursive: true });
writeFileSync(outputDir + '/answers.json', JSON.stringify(answers));
