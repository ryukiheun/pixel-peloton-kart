// Pixel Peloton — Sunset Kart GP, entered in make.fun's best-kart-racer-game bounty.
// The game itself is the static site under game/ (open game/index.html in desktop Chrome,
// or run `node serve.ts` and visit http://localhost:8080). This program hands the entry
// in: it copies game/ and screenshots/ next to this file into /output — or into
// MAKEFUN_OUTPUT_DIR when set, for local runs — and writes dossier.json there with the
// vendored make.fun library, which is the summary the judge reads.
//
// The output directory is never deleted or emptied first: in the grader it is a mount
// point, and removing it fails. Copying over whatever is already there is enough, and
// running this program twice writes byte-identical output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty. Only text_max_bytes shapes the dossier bytes;
// the rest refuse an entry the scorer would refuse anyway (over 4 screenshots, one
// over 256 KiB, an oversized game tree), so failing here beats failing there.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(entryDir, 'screenshots'))) {
  cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (error) {
  if (error instanceof DossierError) {
    // The grader keeps a run's output from you, so this message is for local runs:
    // it names the first refusal buildDossier hit, with the path and the cap.
    console.error(`main.ts: no dossier.json written: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
