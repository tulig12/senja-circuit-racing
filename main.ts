// Senja Circuit — the entrypoint (Node 22, standard library only). It copies
// this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, the summary the
// judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// ---- refusals: buildDossier stops at its FIRST refusal, so one run shows
// one problem and the builder has to re-run to find the next. This scan
// reports every violation at once, each with the path and the cap it breaks.
// (Found by running: with 5 screenshots AND one oversize file, main.ts only
// reported the count and never mentioned the oversize file.)
import { lstatSync, openSync, readSync, closeSync, readdirSync } from 'node:fs';

function findRefusals(dir) {
  const found = [];
  const n = (v) => v.toLocaleString('en-US');
  // Screenshots: at most caps.screenshots.max files, each a PNG or JPEG
  // under caps.screenshots.max_bytes.
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length > caps.screenshots.max) {
      found.push(`dossier cap: screenshots/ holds ${n(shots.length)} files (max ${n(caps.screenshots.max)}): ${shots.join(', ')}`);
    }
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const bytes = lstatSync(path).size;
      if (bytes > caps.screenshots.max_bytes) {
        found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(caps.screenshots.max_bytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  // game/: at most caps.game_max_files entries and caps.game_max_bytes in
  // all, with an index.html under 1 MiB.
  const gameDir = join(dir, 'game');
  try {
    let entries = 0;
    let total = 0;
    let indexBytes = -1;
    const stack = [gameDir];
    while (stack.length > 0) {
      const d = stack.pop();
      for (const e of readdirSync(d, { withFileTypes: true })) {
        entries++;
        const p = join(d, e.name);
        if (e.isDirectory()) stack.push(p);
        else if (e.isFile()) {
          const size = lstatSync(p).size;
          total += size;
          if (p === join(gameDir, 'index.html')) indexBytes = size;
        } else {
          found.push(`dossier: game/${p.slice(gameDir.length + 1)} is not a plain file`);
        }
      }
    }
    if (entries > caps.game_max_files) found.push(`dossier cap: game/ has ${n(entries)} files and directories (max ${n(caps.game_max_files)})`);
    if (total > caps.game_max_bytes) found.push(`dossier cap: game/'s files come to ${n(total)} bytes (max ${n(caps.game_max_bytes)})`);
    if (indexBytes === -1) found.push('dossier: game/index.html is missing');
    else if (indexBytes > 1048576) found.push(`dossier cap: game/index.html is ${n(indexBytes)} bytes (max 1,048,576)`);
  } catch {
    found.push('dossier: game/ cannot be read');
  }
  return found;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier written to', join(out, 'dossier.json'));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = findRefusals(out);
  if (found.length > 0) {
    console.error(`main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`);
    for (const line of found) console.error(`  ${line}`);
    console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  } else {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  }
  process.exitCode = 1;
}
