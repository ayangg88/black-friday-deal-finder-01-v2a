// PriceLedger entrypoint: stage the static site, then build its dossier.
//
// Copies app/ and screenshots/ into the output directory and writes
// dossier.json from the staged copies, so the dossier always describes
// exactly the files that were shipped.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

function listFiles(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else found.push(path);
    }
  };
  walk(root);
  return found;
}

function stage(sourceDir: string, targetDir: string): number {
  mkdirSync(targetDir, { recursive: true });
  cpSync(sourceDir, targetDir, { recursive: true });
  return listFiles(sourceDir).length;
}

const appDir = join(repoRoot, "app");
const shotsDir = join(repoRoot, "screenshots");
if (!existsSync(join(appDir, "index.html"))) {
  throw new Error(`missing entrypoint: ${join(appDir, "index.html")} not found`);
}
const stagedApp = join(outDir, "app");
const stagedShots = join(outDir, "screenshots");

const copied = stage(appDir, stagedApp) + stage(shotsDir, stagedShots);
// The dossier describes the staged entry directory as a whole, so it is
// built from the output directory itself, after the copy. The text cap is
// far above the app's full source size, so no source is ever cut.
const dossier = buildDossier(outDir, { text_max_bytes: 1_000_000 });
const dossierPath = join(outDir, "dossier.json");
writeFileSync(dossierPath, dossier);
console.log(`PriceLedger: copied ${copied} files, dossier ${dossier.length} bytes -> ${dossierPath}`);
