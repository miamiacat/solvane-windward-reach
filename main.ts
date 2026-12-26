/**
 * Solvane: Windward Reach — Node 22 hand-in packager.
 *
 * Stages the offline game tree (`game/`) and any renders (`screenshots/`) into
 * the output folder, then builds `dossier.json` against the bounty caps via the
 * vendored make.fun library.
 */

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const HANDIN_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function selectOutputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR?.trim() || '/output';
}

function mirrorDirectory(src: string, dest: string): void {
  if (resolve(src) === resolve(dest)) return;
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
}

function stageTree(projectRoot: string, outputRoot: string): void {
  mkdirSync(outputRoot, { recursive: true });
  mirrorDirectory(join(projectRoot, 'game'), join(outputRoot, 'game'));
  const shotsDir = join(projectRoot, 'screenshots');
  if (existsSync(shotsDir)) mirrorDirectory(shotsDir, join(outputRoot, 'screenshots'));
}

function emitDossier(outputRoot: string): string {
  const dossierPath = join(outputRoot, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(outputRoot, HANDIN_CAPS));
  return dossierPath;
}

function run(): void {
  const projectRoot = dirname(fileURLToPath(import.meta.url));
  const outputRoot = selectOutputDir();
  stageTree(projectRoot, outputRoot);
  try {
    const written = emitDossier(outputRoot);
    console.log(`Wrote Solvane dossier to ${written}`);
  } catch (err: unknown) {
    if (err instanceof DossierError) {
      const cap = err.limit ? ` (${err.limit})` : '';
      console.error(`Dossier build failed${cap}: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

run();
