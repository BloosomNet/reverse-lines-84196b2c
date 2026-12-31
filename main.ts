const fs = require('fs');
const path = require('path');

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const inputName = fs.readdirSync(inputDir).find((name) => {
  if (!name.endsWith('.in')) return false;
  const info = fs.statSync(path.join(inputDir, name), {
    throwIfNoEntry: false,
  });
  return info !== undefined && info.isFile();
});

if (inputName === undefined) {
  throw new Error('Expected an .in file in the input directory');
}

const input = fs.readFileSync(path.join(inputDir, inputName));
const hasFinalLF = input.length > 0 && input[input.length - 1] === 0x0a;
const extraByte = input.length > 0 && !hasFinalLF ? 1 : 0;
const output = Buffer.allocUnsafe(input.length + extraByte);
let written = 0;

if (input.length > 0) {
  // A final LF terminates the last line; it is not an extra empty line.
  let end = input.length - (hasFinalLF ? 1 : 0);

  for (let i = end - 1; i >= 0; i--) {
    if (input[i] !== 0x0a) continue;

    const lineLength = end - i - 1;
    if (lineLength === 1) {
      output[written++] = input[i + 1];
    } else if (lineLength > 1) {
      input.copy(output, written, i + 1, end);
      written += lineLength;
    }
    output[written++] = 0x0a;
    end = i;
  }

  // Emit the first input line, which has no preceding LF.
  if (end === 1) {
    output[written++] = input[0];
  } else if (end > 1) {
    input.copy(output, written, 0, end);
    written += end;
  }
  output[written++] = 0x0a;
}

if (written !== output.length) {
  throw new Error('Output length mismatch');
}

fs.mkdirSync(outputDir, { recursive: true });
const outputName = inputName.slice(0, -3) + '.out';
fs.writeFileSync(path.join(outputDir, outputName), output);
