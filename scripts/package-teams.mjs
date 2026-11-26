#!/usr/bin/env node
/**
 * Build the Teams app package: appPackage/build/dealer-desk.zip
 *
 * A Teams tab app is just this zip: manifest.json + a 192x192 colour icon + a
 * 32x32 outline icon. The manifest points Teams at PUBLIC_URL (the HTTPS
 * origin serving this Next app). No bot, no Entra app registration.
 *
 *   PUBLIC_URL=https://your-host node scripts/package-teams.mjs
 *
 * PUBLIC_URL falls back to the value in .env. Dependency-free: a tiny PNG
 * writer draws the icons, macOS/Linux `zip` packs them.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "appPackage", "build");

function envValue(name) {
  if (process.env[name]) return process.env[name];
  const file = join(root, ".env");
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, "utf8")
    .split("\n")
    .find((l) => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).trim() || undefined;
}

const publicUrl = envValue("PUBLIC_URL")?.replace(/\/+$/, "");
if (!publicUrl || !publicUrl.startsWith("https://")) {
  console.error("PUBLIC_URL must be set to an https:// origin (Teams refuses http tabs).");
  process.exit(1);
}
const publicHost = new URL(publicUrl).host;

// ── PNG writer ────────────────────────────────────────────────────────────
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
/** pixel(x, y) -> [r, g, b, a] */
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const o = y * (size * 4 + 1) + 1 + x * 4;
      const [r, g, b, a] = pixel(x, y);
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Glyph: three table rows with a chat bubble, on a unit square (0..1).
const inRect = (u, v, x0, y0, x1, y1) => u >= x0 && u <= x1 && v >= y0 && v <= y1;
function glyph(u, v) {
  return (
    inRect(u, v, 0.2, 0.24, 0.62, 0.34) ||
    inRect(u, v, 0.2, 0.44, 0.62, 0.54) ||
    inRect(u, v, 0.2, 0.64, 0.5, 0.74) ||
    (inRect(u, v, 0.58, 0.58, 0.84, 0.78) && !inRect(u, v, 0.62, 0.62, 0.8, 0.74)) ||
    inRect(u, v, 0.6, 0.78, 0.66, 0.86)
  );
}
const PURPLE = [91, 95, 199, 255];
const WHITE = [255, 255, 255, 255];
const CLEAR = [0, 0, 0, 0];

const color = png(192, (x, y) => (glyph((x + 0.5) / 192, (y + 0.5) / 192) ? WHITE : PURPLE));
// Outline icon: white on transparent, as Teams requires.
const outline = png(32, (x, y) => (glyph((x + 0.5) / 32, (y + 0.5) / 32) ? WHITE : CLEAR));

// ── Manifest + zip ────────────────────────────────────────────────────────
const manifest = readFileSync(join(root, "appPackage", "manifest.template.json"), "utf8")
  .replaceAll("{{PUBLIC_URL}}", publicUrl)
  .replaceAll("{{PUBLIC_HOST}}", publicHost);
JSON.parse(manifest); // fail loudly on a broken template

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "manifest.json"), manifest);
writeFileSync(join(out, "color.png"), color);
writeFileSync(join(out, "outline.png"), outline);
execFileSync("zip", ["-q", "-j", join(out, "dealer-desk.zip"), "manifest.json", "color.png", "outline.png"], {
  cwd: out,
});

console.log(`Built ${join(out, "dealer-desk.zip")} for ${publicUrl}`);
console.log("Upload it in Teams: Apps > Manage your apps > Upload an app > Upload a custom app.");
