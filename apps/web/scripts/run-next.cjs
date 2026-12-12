const path = require("path");

const patchPath = path.resolve(__dirname, "onedrive-fs-patch.cjs");
require(patchPath);

if (process.platform === "win32") {
  const normalizedPatch = patchPath.replace(/\\/g, "/");
  const requireArg = normalizedPatch.includes(" ")
    ? `--require=${JSON.stringify(normalizedPatch)}`
    : `--require=${normalizedPatch}`;
  const current = process.env.NODE_OPTIONS || "";
  if (!current.includes(normalizedPatch)) {
    process.env.NODE_OPTIONS = current ? `${current} ${requireArg}` : requireArg;
  }
}

const nextBin = require.resolve("next/dist/bin/next");
process.argv = [process.argv[0], nextBin, ...process.argv.slice(2)];
require(nextBin);
