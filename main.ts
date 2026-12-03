// Cliffside Grand Prix — the entry program (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json with buildDossier from the
// vendored make.fun library, exactly as the kit asks.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deterministic: the same repository always produces the
// same bytes in /output, because it only copies files and builds the dossier
// from them — no timestamps, no randomness, no network.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the game and its screenshots into the output directory.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this bounty: the dossier text cap shapes the bytes;
// the other caps refuse an entry the scorer would refuse anyway (more than
// 4 screenshots or one over 256 KiB; game/ over 993 files or 48 MiB, or a
// path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Local gate: refuse to build a dossier when the screenshots break the
// scorer's caps, so a bad frame is caught here instead of at submission.
function checkScreenshots(): string[] {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) return [];
  const names = readdirSync(dir).filter((n) => /\.(jpe?g|png)$/i.test(n)).sort();
  const problems: string[] = [];
  if (names.length > caps.screenshots.max) {
    problems.push(`${names.length} screenshots, cap is ${caps.screenshots.max}`);
  }
  for (const name of names) {
    const size = statSync(join(dir, name)).size;
    if (size > caps.screenshots.max_bytes) {
      problems.push(`${name} is ${size} bytes, cap is ${caps.screenshots.max_bytes}`);
    }
  }
  return problems;
}

const shotProblems = checkScreenshots();
if (shotProblems.length > 0) {
  console.error(`main.ts: screenshots break the caps: ${shotProblems.join('; ')}`);
  process.exitCode = 1;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// A one-line summary on stdout so a local run shows what was handed in
// (the grader keeps the run's output; the dossier itself is the entry).
const dossierBytes = statSync(join(out, 'dossier.json')).size;
const shotDir = join(here, 'screenshots');
const shotNames = existsSync(shotDir)
  ? readdirSync(shotDir).filter((n) => /\.(jpe?g|png)$/i.test(n)).sort()
  : [];
const shotBytes = shotNames.reduce((sum, n) => sum + statSync(join(shotDir, n)).size, 0);
console.log(
  `main.ts: wrote ${join(out, 'dossier.json')} (${dossierBytes.toLocaleString('en-US')} bytes) ` +
    `from game/ and ${shotNames.length} screenshot(s) (${shotBytes.toLocaleString('en-US')} bytes)`,
);
