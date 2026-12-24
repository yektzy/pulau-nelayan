// main.ts — Pulau Nelayan: entry point that assembles the submission bundle.
//
// It copies the game and its screenshots next to this file into the output
// directory, then asks the vendored make.fun library to write dossier.json
// there. Run it with Node 22 and no flags:
//
//   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
//
// When MAKEFUN_OUTPUT_DIR is unset the bundle lands in /output.

import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';

/** The scorer caps for this bounty, taken from its gate. */
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy a directory tree, files and subdirectories alike, making parents. */
function copyTree(fromDir: string, toDir: string): void {
  mkdirSync(toDir, { recursive: true });
  for (const entry of readdirSync(fromDir, { withFileTypes: true })) {
    const from = join(fromDir, entry.name);
    const to = join(toDir, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else if (entry.isFile()) copyFileSync(from, to);
  }
}

function main(): void {
  const here = fileURLToPath(new URL('.', import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

  // Start from a clean output directory so stale files never leak in.
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  copyTree(join(here, 'game'), join(outDir, 'game'));
  copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier build refused: ${err.message}`);
      process.exit(1);
    }
    throw err;
  }

  const target = join(outDir, 'dossier.json');
  writeFileSync(target, dossier);
  console.log(`main.ts: dossier.json written to ${target} (${dossier.length} bytes)`);
}

main();
