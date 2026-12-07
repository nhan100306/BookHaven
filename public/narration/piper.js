import createPhonemizer from './vendor/piper-phonemize.js';
import { env, InferenceSession, Tensor } from './vendor/ort.wasm.min.js';

const MODEL_ROOT = 'https://huggingface.co/rhasspy/piper-voices/resolve/a6a610ca99eea18a5730d7db5b46ad129b80d5ac/';
const VIETNAMESE_MALE = 'https://huggingface.co/congchualong/piper-voices/resolve/f792c6a4e0d8c628a109d7b0b54cc4c8ec1726d2/namtutin.onnx';
const MODELS = {
  vi: {
    female: { path: 'vi/vi_VN/vais1000/medium/vi_VN-vais1000-medium.onnx' },
    male: { path: VIETNAMESE_MALE },
  },
  en: {
    female: { path: 'en/en_US/lessac/medium/en_US-lessac-medium.onnx' },
    male: { path: 'en/en_US/joe/medium/en_US-joe-medium.onnx' },
  },
};
const vendor = new URL('./vendor/', globalThis.location.href);
const sessions = new Map();
let phonemizer;
let phonemes;

env.wasm.numThreads = 1;
env.wasm.proxy = false;
env.wasm.wasmPaths = vendor.href;

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw new Error(`Speech resource unavailable (${response.status})`);
  return response;
}

async function loadVoice(path) {
  const model = new URL(path, MODEL_ROOT).href;
  const cache = await globalThis.caches?.open('bookhaven-narration-models-v1').catch(() => null);
  async function getModelFile(url) {
    const cached = await cache?.match(url).catch(() => undefined);
    if (cached) return cached;
    const response = await download(url);
    cache?.put(url, response.clone()).catch(() => {});
    return response;
  }
  const [config, buffer] = await Promise.all([
    getModelFile(`${model}.json`).then((file) => file.json()),
    getModelFile(model).then((file) => file.arrayBuffer()),
  ]);
  const session = await InferenceSession.create(buffer, { executionProviders: ['wasm'] });
  return { config, session };
}

function getVoice(path) {
  if (!sessions.has(path)) {
    sessions.set(path, loadVoice(path).catch((error) => {
      sessions.delete(path);
      throw error;
    }));
  }
  return sessions.get(path);
}

function getPhonemizer() {
  phonemizer ??= createPhonemizer({
    locateFile: (file) => new URL(file, vendor).href,
    print(line) {
      for (const phoneme of JSON.parse(line).phonemes ?? []) phonemes.push(phoneme);
    },
  }).catch((error) => {
    phonemizer = undefined;
    throw error;
  });
  return phonemizer;
}

export async function renderNaturalSpeech(text, locale, rate, choice) {
  const model = MODELS[locale]?.[choice === 'male' ? 'male' : 'female'];
  if (!model) throw new Error('Narration language unavailable');
  const [{ config, session }, engine] = await Promise.all([getVoice(model.path), getPhonemizer()]);
  phonemes = [];
  engine.callMain(['-l', config.espeak.voice, '--input', JSON.stringify([{ text: text.normalize('NFC') }]), '--espeak_data', '/espeak-ng-data']);
  if (!phonemes.length) throw new Error('Narration could not be pronounced');
  const map = config.phoneme_id_map;
  const pad = map._;
  // Piper models can assign different IDs to the same phoneme.
  const ids = [...map['^'], ...pad];
  for (const phoneme of phonemes) {
    if (map[phoneme]) ids.push(...map[phoneme], ...pad);
  }
  ids.push(...map.$);

  const { noise_scale: variation, length_scale: duration, noise_w: rhythm } = config.inference;
  const inputs = {
    input: new Tensor('int64', ids, [1, ids.length]),
    input_lengths: new Tensor('int64', [ids.length]),
    scales: new Tensor('float32', [variation, duration / rate, rhythm]),
  };
  if (model.speaker) {
    const speakerId = config.speaker_id_map?.[model.speaker];
    if (!Number.isInteger(speakerId)) throw new Error('Narration speaker unavailable');
    inputs.sid = new Tensor('int64', [speakerId], [1]);
  }
  const { output } = await session.run(inputs);
  const samples = new Float32Array(output.data);
  const sampleRate = config.audio.sample_rate;
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  if (peak < 0.002) throw new Error('Narration was silent');
  const gain = Math.min(1.35, 0.86 / peak);
  for (let i = 0; i < samples.length; i += 1) samples[i] *= gain;
  return { samples, sampleRate };
}
