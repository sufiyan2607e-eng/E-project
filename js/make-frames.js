// Run once (and again whenever you change the images):  node make-frames.js
// It reads ./img and writes frames.js with the exact file names, so the delay
// part of each name (delay-0.06s, delay-0.04s ...) never has to be guessed.
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "img");
const num = (f) => parseInt((f.match(/frame_(\d+)/) || [0, 0])[1], 10);

const files = fs
  .readdirSync(dir)
  .filter((f) => /^frame_\d+.*\.(jpe?g|png|webp|avif)$/i.test(f))
  .sort((a, b) => num(a) - num(b));

fs.writeFileSync(
  path.join(__dirname, "frames.js"),
  "const FRAME_FILES = " + JSON.stringify(files, null, 1) + ";\n"
);
console.log(`frames.js written: ${files.length} frames (${files[0]} ... ${files[files.length - 1]})`);
