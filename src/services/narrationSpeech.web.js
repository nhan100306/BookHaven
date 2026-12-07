import { pickNarrationVoice, voicesForNarrationChoice } from '../utils/bookNarration';

const BROWSER_VOICE_TIMEOUT = 3500;
let audioContext;
let worker;
let requestId = 0;
let active;
let currentSpeech;
const requests = new Map();

function getWorker() {
  if (worker) return worker;
  const basePath = process.env.EXPO_BASE_URL || '';
  const url = new URL(`${basePath}/narration/worker.js`, globalThis.location.origin);
  const instance = new Worker(url, { type: 'module' });
  instance.onmessage = ({ data }) => {
    const request = requests.get(data.id);
    if (!request) return;
    if (data.error) request.reject(new Error(data.error));
    else request.resolve(data);
  };
  instance.onerror = () => {
    if (worker !== instance) return;
    worker = undefined;
    instance.terminate();
    for (const request of requests.values()) request.reject(new Error('Narration worker failed'));
  };
  worker = instance;
  return instance;
}

function renderWave(text, { language, choice, engine, signal }, rate) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('Narration stopped'));
      return;
    }
    const instance = getWorker();
    const id = ++requestId;
    function cleanUp() {
      requests.delete(id);
      signal.removeEventListener('abort', abort);
    }
    function abort() {
      cleanUp();
      if (worker === instance) instance.postMessage({ id, cancel: true });
      reject(new Error('Narration stopped'));
    }
    requests.set(id, {
      resolve(wave) { cleanUp(); resolve(wave); },
      reject(error) { cleanUp(); reject(error); },
    });
    signal.addEventListener('abort', abort, { once: true });
    try {
      instance.postMessage({ id, text, language, choice, rate, engine });
    } catch (error) {
      cleanUp();
      reject(error);
    }
  });
}

function shapeAudio(buffer, text, prosody) {
  const channel = buffer.getChannelData(0);
  const frequency = buffer.sampleRate;
  const threshold = 0.004;
  let start = 0;
  let end = channel.length;
  while (start < end && Math.abs(channel[start]) < threshold) start += 1;
  while (end > start && Math.abs(channel[end - 1]) < threshold) end -= 1;
  if (start >= end) return buffer;
  start = Math.max(0, start - Math.round(frequency * 0.026));
  end = Math.min(channel.length, end + Math.round(frequency * 0.03));
  const sentenceEnd = /[.!?…][”’"')\]]*$/u.test(text);
  const pause = prosody ? 0 : Math.round(frequency * (sentenceEnd ? 0.16 : 0.045));
  const shaped = audioContext.createBuffer(buffer.numberOfChannels, end - start + pause, frequency);
  for (let i = 0; i < buffer.numberOfChannels; i += 1) {
    shaped.copyToChannel(buffer.getChannelData(i).subarray(start, end), i);
  }
  return shaped;
}

async function renderBuffer(text, speech, rate, prosody) {
  const result = await renderWave(text, speech, rate);
  speech.engine = result.engine;
  if (result.samples) {
    const buffer = audioContext.createBuffer(1, result.samples.length, result.sampleRate);
    buffer.copyToChannel(result.samples, 0);
    return { buffer: shapeAudio(buffer, text, prosody), speed: result.speed };
  }
  return { buffer: shapeAudio(await audioContext.decodeAudioData(result.wave), text, prosody), speed: 1 };
}

export function prefetchSpeech(passages, speech, rate) {
  if (speech.voice || speech.signal.aborted) return;
  for (const { start, passage, prosody } of passages) {
    if (!speech.queue.has(start)) {
      speech.queue.set(start, renderBuffer(passage, speech, rate * (prosody?.pace ?? 1), prosody).catch(() => null));
    }
  }
}

export function prepareSpeech(language, choice) {
  const voices = voicesForNarrationChoice(globalThis.speechSynthesis?.getVoices() ?? [], choice);
  const preferredVoices = voices.filter((voice) => /natural|neural|enhanced|premium/i.test(voice.name));
  const match = (available) => pickNarrationVoice(available.map((voice) => ({ language: voice.lang, voice })), language)?.voice;
  const vi = language.startsWith('vi');
  const voice = vi && choice === 'male' ? undefined
    : match(preferredVoices) ?? (vi && choice === 'auto' ? undefined : match(voices));
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  let audioReady;
  try {
    if (Audio) audioContext ??= new Audio();
    audioReady = audioContext && audioContext.state !== 'running'
      ? audioContext.resume().then(() => true, () => false)
      : Promise.resolve(Boolean(audioContext));
  } catch {
    audioReady = Promise.resolve(false);
  }
  const controller = new AbortController();
  const speech = { language, choice, voice, audioReady, signal: controller.signal, engine: 'natural', queue: new Map(), started: false };
  currentSpeech = controller;
  return speech;
}

export function stopSpeech() {
  active?.();
  active = undefined;
  currentSpeech?.abort();
  currentSpeech = undefined;
}

export function speak(text, speech, rate, { start, following, prosody, baseRate, onBuffer, onStart, onBoundary, onDone, onError }) {
  const controller = new AbortController();
  const { signal } = controller;
  let source;
  let utterance;
  let startTimeout;
  let bufferTimeout;

  function clearBrowserVoice(cancel = false) {
    clearTimeout(startTimeout);
    if (!utterance) return;
    utterance.onstart = utterance.onboundary = utterance.onend = utterance.onerror = null;
    utterance = undefined;
    if (cancel) globalThis.speechSynthesis.cancel();
  }

  active = () => {
    controller.abort();
    clearTimeout(bufferTimeout);
    clearBrowserVoice(true);
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
  };

  function finish(callback) {
    if (signal.aborted) return;
    clearTimeout(bufferTimeout);
    clearBrowserVoice();
    source?.disconnect();
    active = undefined;
    callback();
  }

  async function playFallback() {
    if (signal.aborted) return;
    clearBrowserVoice(true);
    speech.voice = undefined;
    bufferTimeout = setTimeout(onBuffer, 300);
    try {
      if (!audioContext) throw new Error('Web Audio unavailable');
      const queued = speech.queue.get(start);
      speech.queue.delete(start);
      const queuedBuffer = queued ? await queued : null;
      if (signal.aborted) return;
      const [{ buffer, speed }, ready] = await Promise.all([queuedBuffer ?? renderBuffer(text, speech, rate, prosody), speech.audioReady]);
      if (signal.aborted) return;
      if (!ready) throw new Error('Audio is blocked');
      if (!speech.started && speech.engine === 'natural') {
        prefetchSpeech(following, speech, baseRate);
        const next = speech.queue.get(following[0]?.start);
        if (next) await next;
      }
      if (signal.aborted) return;
      speech.started = true;
      source = audioContext.createBufferSource();
      source.buffer = buffer;
      // Preserve the Vietnamese male model's pitch contour for lexical tones.
      const playbackRate = speech.language.startsWith('vi') && speech.choice === 'male'
        ? speed : speed * (prosody?.pitch ?? 1);
      source.playbackRate.value = playbackRate;
      source.connect(audioContext.destination);
      source.onended = () => finish(onDone);
      source.start();
      clearTimeout(bufferTimeout);
      onStart({ duration: buffer.duration / playbackRate });
    } catch {
      finish(onError);
    }
  }

  if (speech.voice && globalThis.SpeechSynthesisUtterance) {
    try {
      utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = speech.voice;
      utterance.lang = speech.voice.lang;
      utterance.rate = rate;
      utterance.pitch = 0.95 * (prosody?.pitch ?? 1);
      utterance.onstart = () => { clearTimeout(startTimeout); onStart(); };
      utterance.onboundary = onBoundary;
      utterance.onend = () => finish(onDone);
      utterance.onerror = playFallback;
      startTimeout = setTimeout(playFallback, BROWSER_VOICE_TIMEOUT);
      globalThis.speechSynthesis.speak(utterance);
    } catch {
      playFallback();
    }
  } else {
    playFallback();
  }
}
