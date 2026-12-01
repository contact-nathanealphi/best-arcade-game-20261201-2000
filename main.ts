// VOIDBLOOM hand-in program (Node 22, standard library only).
//
// The entry is a neon twin-stick arena game kept as plain static files in
// game/ (game/index.html plus its ES modules; it loads nothing from the
// network). This program hands the game in: it copies game/ and
// screenshots/ from beside this file into the output directory and writes
// dossier.json there with buildDossier from the vendored make.fun library,
// which is the summary the judge reads.
//
// Outside the grader the output directory is named by MAKEFUN_OUTPUT_DIR:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps mirror the sealed gate's own limits, so a local run refuses
// exactly what the grader would refuse: at most 4 screenshots of 256 KiB
// each, at most 993 entries and 48 MiB under game/, paths up to 1000 bytes.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const source = join(repoRoot, name);
  if (!existsSync(source)) return;
  cpSync(source, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
copyTree('screenshots');

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, gateCaps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal; print the cheap local checks
  // alongside its message so the cause is obvious before submitting.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of localRefusalHints(outputDir)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/** Quick local hints for the refusals a maker can fix without the gate. */
function localRefusalHints(dir: string): string[] {
  const hints: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length === 0) hints.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > 4) hints.push(`screenshots/ has ${shots.length} files (max 4): ${shots.join(', ')}`);
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > 262144) hints.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  } else {
    hints.push('screenshots/ is missing');
  }
  if (!existsSync(join(dir, 'game', 'index.html'))) hints.push('game/index.html is missing');
  return hints;
}
