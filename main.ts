// PINCH POINT hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory and
// writes dossier.json with the vendored make.fun game library. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program runs twice in grading and both runs must write identical bytes:
// it reads only files beside itself and writes no timestamps or random values.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function listDir(path: string) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    return [];
  }
}

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function gameRefusals(out: string): string[] {
  const found: string[] = [];
  const gameDir = join(out, 'game');
  if (!isDirectory(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it holds the static game, index.html at its root)');
    return found;
  }
  let entries = 0;
  let totalBytes = 0;
  let indexBytes = -1;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop() as string;
    for (const entry of listDir(rel === '' ? gameDir : join(gameDir, rel))) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        found.push(`dossier cap: game/${path} is a path of ${fmt(pathBytes)} bytes (max ${fmt(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
      }
      const stat = lstatSync(join(gameDir, path));
      if (stat.isDirectory()) stack.push(path);
      else if (stat.isFile()) {
        totalBytes += stat.size;
        if (path === 'index.html') indexBytes = stat.size;
      } else {
        found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  }
  if (entries > (caps.game_max_files ?? 993)) {
    found.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files ?? 993)})`);
  }
  if (totalBytes > (caps.game_max_bytes ?? 50331648)) {
    found.push(`dossier cap: game/ files come to ${fmt(totalBytes)} bytes (max ${fmt(caps.game_max_bytes ?? 50331648)})`);
  }
  if (indexBytes < 0) found.push('dossier: game/index.html is missing (the page a browser opens, at game/ root)');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
  return found;
}

// Screenshot dimensions from the file headers alone: PNG keeps width and height
// in its IHDR chunk, JPEG in a start-of-frame segment. The gate wants a long
// side of at most 1280 and a short side of at least 480, so the refusal report
// names a screenshot that would fail on size before the grader ever sees it.
function screenshotSize(path: string, isPng: boolean): { w: number; h: number } | null {
  const fd = openSync(path, 'r');
  try {
    if (isPng) {
      const header = Buffer.alloc(24);
      if (readSync(fd, header, 0, 24, 0) < 24) return null;
      return { w: header.readUInt32BE(16), h: header.readUInt32BE(20) };
    }
    const buf = Buffer.alloc(65536);
    const read = readSync(fd, buf, 0, buf.length, 0);
    let i = 2;
    while (i + 9 < read) {
      if (buf[i] !== 0xff) return null;
      const marker = buf[i + 1] as number;
      if (marker === 0xc0 || marker === 0xc2) {
        return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      }
      const segmentLength = buf.readUInt16BE(i + 2);
      if (segmentLength < 2) return null;
      i += 2 + segmentLength;
    }
    return null;
  } finally {
    closeSync(fd);
  }
}

function screenshotRefusals(out: string): string[] {
  const found: string[] = [];
  const shotsDir = join(out, 'screenshots');
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds 3 or 4 PNG or JPEG screenshots, first by name is the cover)');
    return found;
  }
  const names = listDir(shotsDir)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (names.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > maxShots) found.push(`dossier cap: screenshots/ has ${names.length} files (max ${maxShots}): ${names.join(', ')}`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const path = join(shotsDir, name);
    const size = lstatSync(path).size;
    if (size > maxBytes) found.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      continue;
    }
    const dims = screenshotSize(path, isPng);
    if (!dims) {
      found.push(`dossier: screenshots/${name} has no readable image dimensions`);
    } else {
      const longSide = Math.max(dims.w, dims.h);
      const shortSide = Math.min(dims.w, dims.h);
      if (longSide > 1280 || shortSide < 480) {
        found.push(`dossier cap: screenshots/${name} is ${dims.w}x${dims.h} (long side max 1280, short side min 480)`);
      }
    }
  }
  return found;
}

// The staged scenes in shots.json are the contract for screenshot names:
// every staged scene needs its file, and every file needs its scene, so a
// renamed or stray screenshot is named in the refusal report instead of
// silently shipping the wrong cover.
function stagedShotNames(): string[] {
  try {
    const raw = readFileSync(join(repoDir, 'shots.json'), 'utf8');
    const parsed = JSON.parse(raw) as Array<{ name?: string }>;
    return parsed.map((entry) => entry.name).filter((name): name is string => typeof name === 'string');
  } catch {
    return [];
  }
}

function screenshotNameRefusals(out: string): string[] {
  const staged = stagedShotNames();
  if (staged.length === 0) return [];
  const shotsDir = join(out, 'screenshots');
  const present = isDirectory(shotsDir)
    ? listDir(shotsDir).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name)
    : [];
  const found: string[] = [];
  for (const name of staged) {
    if (!present.includes(name)) {
      found.push(`dossier: screenshots/${name} is staged in shots.json but missing from screenshots/`);
    }
  }
  for (const name of present) {
    if (!staged.includes(name)) {
      found.push(`dossier: screenshots/${name} is not staged in shots.json (staged: ${staged.join(', ')})`);
    }
  }
  return found;
}

// Count what the dossier would carry, so the refusal summary can state
// the size of the entry it refused, not just the reasons.
function entryCounts(out: string): { gameFiles: number; gameBytes: number; screenshots: number } {
  let gameFiles = 0;
  let gameBytes = 0;
  const gameDir = join(out, 'game');
  if (isDirectory(gameDir)) {
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop() as string;
      for (const entry of listDir(rel === '' ? gameDir : join(gameDir, rel))) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const stat = lstatSync(join(gameDir, path));
        if (stat.isDirectory()) stack.push(path);
        else if (stat.isFile()) {
          gameFiles += 1;
          gameBytes += stat.size;
        }
      }
    }
  }
  const shotsDir = join(out, 'screenshots');
  const screenshots = isDirectory(shotsDir)
    ? listDir(shotsDir).filter((e) => e.isFile() && !e.name.startsWith('.')).length
    : 0;
  return { gameFiles, gameBytes, screenshots };
}

function refusalReport(out: string, err: Error): string {
  const found = [...gameRefusals(out), ...screenshotRefusals(out), ...screenshotNameRefusals(out)];
  const counts = entryCounts(out);
  const summary = `entry holds ${fmt(counts.gameFiles)} game files (${fmt(counts.gameBytes)} bytes) and ${counts.screenshots} screenshots`;
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message} (${summary})`;
  const lines = found.map((line) => `  ${line}`);
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}; ${summary}):`,
    ...lines,
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

mkdirSync(outDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// Screenshot names are checked against shots.json before the dossier is
// built: a missing or stray staged screenshot refuses the entry here,
// with the same report a dossier refusal would print.
const nameProblems = screenshotNameRefusals(outDir);
if (nameProblems.length > 0) {
  console.error(refusalReport(outDir, new Error('screenshot names do not match shots.json')));
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(outDir, err));
    process.exitCode = 1;
  }
}
