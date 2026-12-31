'use strict';
// Byte-exact line reversal.
//
// Reads the single .in file from MAKEFUN_INPUT_DIR (default /input),
// reverses the order of its lines, and writes <id>.out to
// MAKEFUN_OUTPUT_DIR (default /output) synchronously.
//
// Only byte 0x0A ends a line. Everything else (CR, NUL, BOM bytes,
// multi-byte UTF-8) is content and is copied verbatim, because the
// whole transform works on the raw Buffer and never decodes text.
// A trailing LF ends the last line and adds no empty line after it;
// a last line without LF still counts and gains one in the output.
// Empty input produces an empty output file.

const fs = require('node:fs');
const path = require('node:path');

const LF = 0x0a;

function reverseLines(input) {
  const size = input.length;
  if (size === 0) return Buffer.alloc(0);

  const endsWithLF = input[size - 1] === LF;

  // Count lines: one per LF, plus a final unterminated line if present.
  let lineCount = 0;
  for (let i = input.indexOf(LF); i !== -1; i = input.indexOf(LF, i + 1)) {
    lineCount++;
  }
  if (!endsWithLF) lineCount++;

  // Record where each line starts. starts[lineCount] is a sentinel
  // one past the last content byte (excluding the final LF, if any).
  const starts = new Uint32Array(lineCount + 1);
  let line = 0;
  let pos = 0;
  for (;;) {
    starts[line++] = pos;
    const nl = input.indexOf(LF, pos);
    if (nl === -1) break;
    pos = nl + 1;
    if (pos === size) break; // trailing LF: no extra empty line
  }
  starts[lineCount] = endsWithLF ? size - 1 : size;

  // Output is input-sized, plus one LF when the input lacked a final one.
  const output = Buffer.allocUnsafe(endsWithLF ? size : size + 1);
  let out = 0;
  for (let i = lineCount - 1; i >= 0; i--) {
    const start = starts[i];
    // Line content runs to the next line's start minus its LF,
    // or to the sentinel for the last line.
    const end = i + 1 < lineCount ? starts[i + 1] - 1 : starts[lineCount];
    if (end > start) {
      input.copy(output, out, start, end);
      out += end - start;
    }
    output[out++] = LF;
  }
  // Every output byte must have been written exactly once.
  if (out !== output.length) throw new Error('internal length mismatch');
  return output;
}

function main() {
  const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  const names = fs.readdirSync(inputDir).sort();
  const inputName = names.find((name) => name.endsWith('.in')) || names[0];
  if (!inputName) throw new Error('no input file in ' + inputDir);
  const id = inputName.endsWith('.in') ? inputName.slice(0, -3) : inputName;
  const input = fs.readFileSync(path.join(inputDir, inputName));
  const output = reverseLines(input);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, id + '.out'), output);
}

main();
