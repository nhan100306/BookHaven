// eSpeak NG 1.0.2, GPL-3.0-or-later. Source: https://github.com/ianmarmour/espeak-ng.js
import createEngine from './vendor/espeak-ng.js';

let compiledEngine;
const unavailableUntil = new Map();
const jobs = new Map();
let queue = Promise.resolve();
const NATURAL_PLAYBACK_RATE = 0.88;

function loadEngine() {
  compiledEngine ??= (async () => {
    const response = await fetch(new URL('./vendor/espeak-ng.wasm', globalThis.location.href));
    if (!response.ok) throw new Error('Could not load eSpeak NG');
    return WebAssembly.compile(await response.arrayBuffer());
  })().catch((error) => {
    compiledEngine = undefined;
    throw error;
  });
  return compiledEngine;
}

async function render({ id, text, language, choice, rate, engine: preferredEngine }) {
  try {
    const locale = language.toLowerCase().split(/[-_]/)[0];
    const vietnameseMale = locale === 'vi' && choice === 'male';
    const modelKey = `${locale}:${choice === 'male' ? 'male' : 'female'}`;
    if (preferredEngine !== 'basic' && (unavailableUntil.get(modelKey) ?? 0) < Date.now()) {
      try {
        const { renderNaturalSpeech } = await import('./piper.js');
        // Rendering slightly faster lets slower devices keep an audio buffer ahead of playback.
        const speed = locale === 'vi' ? 0.95 : NATURAL_PLAYBACK_RATE;
        const { samples, sampleRate } = await renderNaturalSpeech(text, locale, rate / speed, choice);
        globalThis.postMessage({ id, samples, sampleRate, speed, engine: 'natural' }, [samples.buffer]);
        return;
      } catch {
        unavailableUntil.set(modelKey, Date.now() + 120000);
      }
    }
    if (vietnameseMale) throw new Error('Vietnamese male voice unavailable');
    const module = await loadEngine();
    const input = new TextEncoder().encode(`${text}\n`);
    const baseVoice = { vi: 'vi', en: 'en-us' }[locale];
    if (!baseVoice) throw new Error('Narration language unavailable');
    const variant = { male: '+m3', female: '+f3' }[choice] ?? '';
    let cursor = 0;
    const engine = await createEngine({
      arguments: ['-v', baseVoice + variant, '-b', '1', '-s', String(Math.round(168 * rate)), '-p', '46', '-w', '/speech.wav', '--stdin'],
      stdin: () => cursor < input.length ? input[cursor++] : null,
      instantiateWasm(imports, receiveInstance) {
        const instance = new WebAssembly.Instance(module, imports);
        receiveInstance(instance, module);
        return instance.exports;
      },
    });
    const wave = engine.FS.readFile('/speech.wav');
    globalThis.postMessage({ id, wave: wave.buffer, engine: 'basic' }, [wave.buffer]);
  } catch {
    globalThis.postMessage({ id, error: 'Could not generate narration' });
  }
}

globalThis.onmessage = ({ data }) => {
  const existing = jobs.get(data.id);
  if (data.cancel) {
    if (existing) existing.cancelled = true;
    return;
  }
  const job = { cancelled: false };
  jobs.set(data.id, job);
  queue = queue.then(() => !job.cancelled && render(data)).finally(() => jobs.delete(data.id));
};
