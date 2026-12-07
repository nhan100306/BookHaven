const { copyFileSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

const engine = dirname(require.resolve('espeak-ng'));
const output = join(__dirname, '../public/narration/vendor');
mkdirSync(output, { recursive: true });
copyFileSync(join(engine, 'espeak-ng.js'), join(output, 'espeak-ng.js'));
copyFileSync(join(engine, 'espeak-ng.wasm'), join(output, 'espeak-ng.wasm'));
copyFileSync(join(engine, '../LICENSE'), join(output, 'LICENSE.txt'));

const piper = dirname(require.resolve('@diffusionstudio/piper-wasm/build/piper_phonemize.js'));
const piperSource = readFileSync(join(piper, 'piper_phonemize.js'), 'utf8');
writeFileSync(join(output, 'piper-phonemize.js'), `${piperSource}\nexport default createPiperPhonemize;\n`);
for (const file of ['piper_phonemize.wasm', 'piper_phonemize.data']) {
  copyFileSync(join(piper, file), join(output, file));
}

const onnx = dirname(require.resolve('onnxruntime-web'));
copyFileSync(join(onnx, 'esm/ort.wasm.min.js'), join(output, 'ort.wasm.min.js'));
copyFileSync(join(onnx, 'ort-wasm-simd.wasm'), join(output, 'ort-wasm-simd.wasm'));
