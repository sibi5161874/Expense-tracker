#!/usr/bin/env node
import sharp from "sharp";
import { readdirSync, statSync, unlinkSync, renameSync } from "fs";
import { join, extname, basename } from "path";

const ASSETS_DIR = join(import.meta.dirname, "..", "assets");

// require()'d by Metro — a bundled-asset path, not a reference to delete.
const KEEP_RASTER_SOURCE = new Set(["icon.png", "android-icon-foreground.png", "android-icon-background.png", "android-icon-monochrome.png", "favicon.png", "splash-icon.png"]);

async function convertToWebp(dir, file) {
  const ext = extname(file).toLowerCase();
  if (![".png", ".jpg", ".jpeg"].includes(ext)) return null;
  if (KEEP_RASTER_SOURCE.has(file)) return null;

  const srcPath = join(dir, file);
  const destPath = join(dir, basename(file, ext) + ".webp");
  const before = statSync(srcPath).size;

  await sharp(srcPath).webp({ quality: 82 }).toFile(destPath);
  const after = statSync(destPath).size;
  unlinkSync(srcPath);

  return { file, before, after, destPath };
}

async function main() {
  const results = [];
  const institutionsDir = join(ASSETS_DIR, "institutions");

  for (const file of readdirSync(ASSETS_DIR)) {
    const full = join(ASSETS_DIR, file);
    if (statSync(full).isDirectory()) continue;
    const r = await convertToWebp(ASSETS_DIR, file);
    if (r) results.push(r);
  }

  for (const file of readdirSync(institutionsDir)) {
    const r = await convertToWebp(institutionsDir, file);
    if (r) results.push(r);
  }

  let totalBefore = 0;
  let totalAfter = 0;
  for (const r of results) {
    totalBefore += r.before;
    totalAfter += r.after;
    console.log(`${r.file} -> ${basename(r.destPath)}: ${r.before} -> ${r.after} bytes`);
  }
  console.log(`\nTotal: ${totalBefore} -> ${totalAfter} bytes (saved ${totalBefore - totalAfter})`);
}

main();
