// SHAPE THE MOVE — entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ into the output directory and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts,
// exactly the dossier the scorer rebuilds and byte-compares against.
// Run outside the grader with MAKEFUN_OUTPUT_DIR=<dir> node main.ts.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outDir, { recursive: true });
cpSync('game', outDir + '/game', { recursive: true });
cpSync('screenshots', outDir + '/screenshots', { recursive: true });
writeFileSync(outDir + '/dossier.json', buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
}));
console.log('SHAPE THE MOVE: wrote ' + outDir + '/dossier.json');
