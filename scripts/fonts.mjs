// Runs before `next dev` and `next build`: makes the typefaces of the resumes. The PDF takes outlines as
// TrueType files, the pages take the same outlines packed as WOFF2. Both have the same tables, so a line
// is as long on the paper as it is on the screen.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants, inflateSync } from "node:zlib";
import { readSfnt, writeSfnt } from "../src/pdf/sfnt.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "public/fonts");

/** Families that come from their npm packages, one file for each group of letters. The others lie in public/fonts. */
const packages = [
  { from: "source-sans-3", to: "source-sans-3", groups: ["latin", "latin-ext", "vietnamese", "greek", "cyrillic"] },
  { from: "source-serif-4", to: "source-serif-4v", groups: ["latin", "latin-ext", "vietnamese"] },
];
const faces = ["400", "400i", "600", "700"];
/** Replacing letters by others while setting the text is left out: the PDF writer looks every letter up by itself. */
const kept = new Set(["GDEF", "GPOS", "OS/2", "cmap", "cvt ", "fpgm", "gasp", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "name", "post", "prep"]);

/** Tables of a WOFF file, which packs each table on its own. */
function unpackWoff(file) {
  const data = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (data.getUint32(0) !== 0x774f4646) throw new Error("Not a WOFF file");
  const tables = new Map();
  for (let i = 0; i < data.getUint16(12); i++) {
    const at = 44 + i * 20;
    const packed = file.subarray(data.getUint32(at + 4), data.getUint32(at + 4) + data.getUint32(at + 8));
    const length = data.getUint32(at + 12);
    tables.set(file.toString("latin1", at, at + 4), new Uint8Array(packed.length < length ? inflateSync(packed) : packed));
  }
  return tables;
}

const known = "cmap head hhea hmtx maxp name OS/2 post cvt_ fpgm glyf loca prep CFF_ VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB".split(" ").map((tag) => tag.replace("_", " "));
function base128(value) {
  const out = [value & 0x7f];
  for (let rest = value >>> 7; rest; rest >>>= 7) out.unshift((rest & 0x7f) | 0x80);
  return out;
}

/** The same tables as a WOFF2 file, without the optional rearranging of the outlines. */
function packWoff2(tables) {
  const names = [...tables.keys()].sort((a, b) => known.indexOf(a) - known.indexOf(b));
  const directory = Buffer.from(names.flatMap((name) => [known.indexOf(name) | (name === "glyf" || name === "loca" ? 0xc0 : 0), ...base128(tables.get(name).length)]));
  const all = Buffer.concat(names.map((name) => tables.get(name)));
  const packed = brotliCompressSync(all, { params: { [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT, [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: all.length } });
  const whole = names.reduce((sum, name) => sum + ((tables.get(name).length + 3) & ~3), 12 + 16 * names.length);
  const length = (48 + directory.length + packed.length + 3) & ~3;
  const out = Buffer.alloc(length);
  out.writeUInt32BE(0x774f4632, 0);
  out.writeUInt32BE(0x00010000, 4);
  out.writeUInt32BE(length, 8);
  out.writeUInt16BE(names.length, 12);
  out.writeUInt32BE(whole, 16);
  out.writeUInt32BE(packed.length, 20);
  out.writeUInt16BE(1, 24);
  directory.copy(out, 48);
  packed.copy(out, 48 + directory.length);
  return out;
}

const forPages = (tables) => packWoff2(new Map([...tables].filter(([name]) => kept.has(name))));

await mkdir(path.join(target, "licenses"), { recursive: true });
const own = (await readdir(target)).filter((name) => name.endsWith(".ttf") && !packages.some(({ to }) => name.startsWith(`${to}-`)));
await Promise.all(own.map(async (name) => writeFile(path.join(target, name.replace(/ttf$/, "woff2")), forPages(readSfnt(await readFile(path.join(target, name))).tables))));

for (const { from, to, groups } of packages) {
  const source = path.join(root, "node_modules/@fontsource", from);
  for (const group of groups) {
    for (const face of faces) {
      const tables = unpackWoff(await readFile(path.join(source, "files", `${from}-${group}-${Number.parseInt(face, 10)}-${face.endsWith("i") ? "italic" : "normal"}.woff`)));
      for (const name of tables.keys()) if (!kept.has(name)) tables.delete(name);
      const name = path.join(target, `${to}-${group}-${face}`);
      await writeFile(`${name}.ttf`, writeSfnt(tables));
      await writeFile(`${name}.woff2`, forPages(tables));
    }
  }
  // The licence travels with the files.
  await writeFile(path.join(target, "licenses", `${to}-OFL.txt`), await readFile(path.join(source, "LICENSE")));
}
