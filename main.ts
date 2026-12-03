// Skyward Reef — make.fun entry program (Node 22+, standard library only).
//
// The game itself is the game/ folder beside this file: static HTML + ES modules a desktop
// browser loads offline, no build step and no network request. This program hands the entry
// in: it copies game/ and screenshots/ to the output directory (/output in the grader, or
// MAKEFUN_OUTPUT_DIR locally) and writes dossier.json there with buildDossier from the kit's
// vendored library, under the scorer's caps. Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally with: node serve.ts  (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text 160 KiB, at most 4 screenshots of 256 KiB each, at most
// 993 entries and 48 MiB under game/, no game/ path longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const dossierText = new TextDecoder().decode(dossier);
  const gameLine = dossierText.split('\n').find((line) => line.startsWith('Source files:'));
  console.log(`dossier.json written to ${outputDir}${gameLine ? ` (${gameLine})` : ''}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier refused: ${err.message}`);
  console.error('Fix the entry (screenshot count/size, game/ file count/size, or path length) and run again.');
  process.exitCode = 1;
}
