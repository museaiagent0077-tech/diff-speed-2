// solve.js — a fast drop-in for makefun-diff 1.0.0.
// Written from the competition's RULES.txt specification only.
//
// Algorithm: split both texts into lines (a line ends after every '\n';
// a trailing line with no '\n' is a line too), intern lines to small
// integer ids, trim the common prefix and suffix, then run Myers's greedy
// forward search on the middle region with deletion preferred on ties,
// never stepping past either text's end. The search is band-pruned with a
// valid upper bound on the edit distance (from a unique-line longest
// increasing subsequence), which provably cannot change the script found:
// every diagonal of a shortest path survives the band. The found script is
// then rendered as a makefun-diff/1 patch: 3 lines of context, runs at most
// 6 kept lines apart share a hunk, deletions before insertions in a run,
// and a line with no trailing newline is written with one plus a '%' line.

function splitLines(text) {
  const lines = [];
  const len = text.length;
  let start = 0;
  while (start < len) {
    const idx = text.indexOf('\n', start);
    if (idx === -1) {
      lines.push(text.slice(start));
      break;
    }
    lines.push(text.slice(start, idx + 1));
    start = idx + 1;
  }
  return lines;
}

// Upper bound on the edit distance of the middle region: match lines that
// occur exactly once in each text, take the longest increasing subsequence
// of their positions (a common subsequence), and delete/insert the rest.
// Any common subsequence yields a valid edit script, so this is a true
// upper bound on the minimal distance.
function upperBound(A, B, n, m, nextId) {
  const cntA = new Int32Array(nextId);
  const cntB = new Int32Array(nextId);
  for (let i = 0; i < n; i++) cntA[A[i]]++;
  for (let j = 0; j < m; j++) cntB[B[j]]++;
  const posB = new Int32Array(nextId);
  posB.fill(-1);
  for (let j = 0; j < m; j++) {
    if (cntB[B[j]] === 1) posB[B[j]] = j;
  }
  const tails = [];
  for (let i = 0; i < n; i++) {
    const id = A[i];
    if (cntA[id] !== 1 || cntB[id] !== 1) continue;
    const p = posB[id];
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < p) lo = mid + 1;
      else hi = mid;
    }
    if (lo === tails.length) tails.push(p);
    else tails[lo] = p;
  }
  const kept = tails.length;
  return (n - kept) + (m - kept);
}

// Myers's greedy forward search on integer-id arrays A (length n) and
// B (length m). Returns { D, trace } or null when the band (from dUb)
// cannot contain a shortest path (caller retries with dUb = n + m).
// trace[d] is an Int32Array of length 2d+5; diagonal k at step d lives at
// index k + d + 2 and stores the furthest x reached plus 1 (0 = unreachable).
function myersTrace(A, B, n, m, dUb) {
  const kMain = n - m;
  const trace = [];
  {
    let x = 0;
    while (x < n && x < m && A[x] === B[x]) x++;
    const cur = new Int32Array(5);
    cur[2] = x + 1;
    trace.push(cur);
    if (x === n && x === m) return { D: 0, trace };
  }
  for (let d = 1; d <= n + m; d++) {
    const slack = dUb - d;
    const klo = Math.max(-d, kMain - slack);
    const khi = Math.min(d, kMain + slack);
    if (klo > khi) return null;
    const cur = new Int32Array(2 * d + 5);
    const prev = trace[d - 1];
    let k = klo;
    if (((k + d) & 1) !== 0) k++;
    for (; k <= khi; k += 2) {
      // Deletion candidate from diagonal k-1: stored S means the point
      // (S-1, S-1-(k-1)); valid while S-1 < n; it reaches x = S.
      let xDel = -1;
      const sDel = prev[k + d];
      if (sDel !== 0 && sDel <= n) xDel = sDel;
      // Insertion candidate from diagonal k+1: stored S means the point
      // (S-1, S-1-(k+1)); valid while that y < m; it reaches x = S-1.
      let xIns = -1;
      const sIns = prev[k + d + 2];
      if (sIns !== 0 && sIns - k - 2 < m) xIns = sIns - 1;
      let x = xDel >= xIns ? xDel : xIns;
      if (x < 0) continue;
      let y = x - k;
      while (x < n && y < m && A[x] === B[y]) {
        x++;
        y++;
      }
      cur[k + d + 2] = x + 1;
      if (x === n && y === m) {
        trace.push(cur);
        return { D: d, trace };
      }
    }
    trace.push(cur);
  }
  return null;
}

// Walk the trace back from (n, m) and collect op codes in reverse order:
// 0 = kept, 1 = deleted (old line), 2 = inserted (new line).
function backtrack(A, B, n, m, D, trace) {
  const rev = [];
  let x = n;
  let y = m;
  for (let d = D; d >= 1; d--) {
    const k = x - y;
    const prev = trace[d - 1];
    const sDel = prev[k + d];
    const sIns = prev[k + d + 2];
    const delValid = sDel !== 0 && sDel <= n;
    const insValid = sIns !== 0 && sIns - k - 2 < m;
    let isDel;
    if (delValid && insValid) isDel = sDel >= sIns - 1;
    else if (delValid) isDel = true;
    else if (insValid) isDel = false;
    else throw new Error('backtrack: no valid predecessor');
    let moveX;
    let moveY;
    let px;
    let py;
    if (isDel) {
      const xp = sDel - 1;
      const yp = xp - (k - 1);
      moveX = xp + 1;
      moveY = yp;
      px = xp;
      py = yp;
    } else {
      const xp = sIns - 1;
      const yp = xp - (k + 1);
      moveX = xp;
      moveY = yp + 1;
      px = xp;
      py = yp;
    }
    const snakeLen = x - moveX;
    for (let t = 0; t < snakeLen; t++) rev.push(0);
    rev.push(isDel ? 1 : 2);
    x = px;
    y = py;
  }
  for (let t = 0; t < x; t++) rev.push(0);
  return rev;
}

function diffMiddle(A, B, n, m, nextId) {
  const dUb = upperBound(A, B, n, m, nextId);
  let res = myersTrace(A, B, n, m, dUb);
  if (res === null) res = myersTrace(A, B, n, m, n + m);
  if (res === null) throw new Error('myers: no path found');
  const rev = backtrack(A, B, n, m, res.D, res.trace);
  const mid = new Uint8Array(rev.length);
  for (let i = 0; i < rev.length; i++) mid[i] = rev[rev.length - 1 - i];
  return mid;
}

// Render the op-code array (0 kept, 1 deleted, 2 inserted) as a
// makefun-diff/1 patch. Within each change run deletions come first.
function formatPatch(oldLines, newLines, ops) {
  const N = oldLines.length;
  const M = newLines.length;
  const total = ops.length;
  let del = 0;
  let ins = 0;
  for (let i = 0; i < total; i++) {
    if (ops[i] === 1) del++;
    else if (ops[i] === 2) ins++;
  }
  const runs = [];
  let i = 0;
  while (i < total) {
    while (i < total && ops[i] === 0) i++;
    if (i >= total) break;
    const s = i;
    while (i < total && ops[i] !== 0) i++;
    runs.push([s, i]);
  }
  if (runs.length === 0) {
    return 'makefun-diff/1 old=' + N + ' new=' + M + ' hunks=0 deleted=0 inserted=0\n';
  }
  const groups = [];
  let g0 = 0;
  for (let r = 1; r < runs.length; r++) {
    if (runs[r][0] - runs[r - 1][1] > 6) {
      groups.push([g0, r - 1]);
      g0 = r;
    }
  }
  groups.push([g0, runs.length - 1]);
  const hunks = [];
  for (const g of groups) {
    const start = Math.max(0, runs[g[0]][0] - 3);
    const end = Math.min(total, runs[g[1]][1] + 3);
    hunks.push([start, end]);
  }
  const out = [];
  out.push(
    'makefun-diff/1 old=' + N + ' new=' + M +
    ' hunks=' + hunks.length + ' deleted=' + del + ' inserted=' + ins + '\n'
  );
  let opIdx = 0;
  let oldPos = 0;
  let newPos = 0;
  for (const h of hunks) {
    const hs = h[0];
    const he = h[1];
    while (opIdx < hs) {
      const c = ops[opIdx++];
      if (c === 0) {
        oldPos++;
        newPos++;
      } else if (c === 1) oldPos++;
      else newPos++;
    }
    let ol = 0;
    let nl = 0;
    for (let k = hs; k < he; k++) {
      const c = ops[k];
      if (c === 0) {
        ol++;
        nl++;
      } else if (c === 1) ol++;
      else nl++;
    }
    out.push('@ ' + (oldPos + 1) + ' ' + ol + ' ' + (newPos + 1) + ' ' + nl + '\n');
    let k = hs;
    while (k < he) {
      const c = ops[k];
      if (c === 0) {
        const line = oldLines[oldPos];
        out.push('=' + line);
        if (line.charCodeAt(line.length - 1) !== 10) out.push('\n%\n');
        oldPos++;
        newPos++;
        k++;
      } else {
        // A change run: emit all deletions first, then all insertions.
        const rs = k;
        while (k < he && ops[k] !== 0) k++;
        for (let t = rs; t < k; t++) {
          if (ops[t] !== 1) continue;
          const line = oldLines[oldPos];
          out.push('-' + line);
          if (line.charCodeAt(line.length - 1) !== 10) out.push('\n%\n');
          oldPos++;
        }
        for (let t = rs; t < k; t++) {
          if (ops[t] !== 2) continue;
          const line = newLines[newPos];
          out.push('+' + line);
          if (line.charCodeAt(line.length - 1) !== 10) out.push('\n%\n');
          newPos++;
        }
      }
    }
    opIdx = he;
  }
  return out.join('');
}

export function run(input) {
  const oldLines = splitLines(input.old);
  const newLines = splitLines(input.new);
  const N = oldLines.length;
  const M = newLines.length;
  const map = new Map();
  const a = new Int32Array(N);
  const b = new Int32Array(M);
  let nextId = 0;
  for (let i = 0; i < N; i++) {
    const s = oldLines[i];
    let id = map.get(s);
    if (id === undefined) {
      id = nextId++;
      map.set(s, id);
    }
    a[i] = id;
  }
  for (let j = 0; j < M; j++) {
    const s = newLines[j];
    let id = map.get(s);
    if (id === undefined) {
      id = nextId++;
      map.set(s, id);
    }
    b[j] = id;
  }
  let pre = 0;
  const minNM = N < M ? N : M;
  while (pre < minNM && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < minNM - pre && a[N - 1 - suf] === b[M - 1 - suf]) suf++;
  const n = N - pre - suf;
  const m = M - pre - suf;
  let midOps;
  if (n === 0 && m === 0) {
    midOps = new Uint8Array(0);
  } else {
    const A = a.subarray(pre, N - suf);
    const B = b.subarray(pre, M - suf);
    midOps = diffMiddle(A, B, n, m, nextId);
  }
  const ops = new Uint8Array(pre + midOps.length + suf);
  ops.set(midOps, pre);
  return formatPatch(oldLines, newLines, ops);
}
