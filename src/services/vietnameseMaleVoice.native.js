import { Asset } from 'expo-asset';
import { createAudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { extractArchive } from 'react-native-sherpa-onnx/extraction';
import { createTTS, saveAudioToFile } from 'react-native-sherpa-onnx/tts';

let engine;
let work = Promise.resolve();
let sequence = 0;
const pathFromUri = (uri) => decodeURIComponent(uri.replace(/^file:\/\//, ''));

async function loadEngine() {
  const asset = Asset.fromModule(require('../../assets/narration/namtutin.tar.bz2'));
  const directory = new Directory(Paths.document, 'bookhaven-namtutin-' + asset.hash);
  directory.create({ idempotent: true, intermediates: true });
  const ready = new File(directory, '.ready');
  if (!ready.exists) {
    await asset.downloadAsync();
    if (!asset.localUri) throw new Error('Voice archive unavailable');
    const result = await extractArchive({
      modelId: 'namtutin',
      archivePath: pathFromUri(asset.localUri),
      format: 'tar.bz2',
    }, pathFromUri(directory.uri), { force: true, showNotificationsEnabled: false });
    if (!result.success) throw new Error(result.reason || 'Voice extraction failed');
    ready.create();
  }
  return createTTS({
    modelPath: { type: 'file', path: pathFromUri(directory.uri) },
    modelType: 'vits',
    numThreads: 2,
  });
}

export function bufferMaleVoice(session, text, rate) {
  const task = work.then(async () => {
    if (session.stopped) return null;
    engine ??= loadEngine().catch((error) => {
      engine = undefined;
      throw error;
    });
    const tts = await engine;
    if (session.stopped) return null;
    const audio = await tts.generateSpeech(text.normalize('NFC'), { speed: rate });
    return audio.samples.length > 0 ? audio : null;
  });
  work = task.catch(() => {});
  return task;
}

export async function playMaleVoice(audioTask, session, { onBuffer, onStart, onDone, onError }) {
  let file;
  let player;
  let subscription;
  let writing = false;
  let closed = false;
  const cleanUp = () => {
    closed = true;
    session.cancel = null;
    subscription?.remove();
    player?.pause();
    player?.remove();
    if (!writing && file?.exists) file.delete();
  };
  session.cancel = cleanUp;
  try {
    onBuffer();
    const audio = await audioTask;
    if (closed) return;
    if (!audio) throw new Error('Voice returned no audio');
    file = new File(Paths.cache, 'bookhaven-voice-' + Date.now() + '-' + ++sequence + '.wav');
    writing = true;
    try {
      await saveAudioToFile(audio, pathFromUri(file.uri));
    } finally {
      writing = false;
      if (closed && file.exists) file.delete();
    }
    if (closed) return;
    player = createAudioPlayer(file.uri);
    let started = false;
    subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (closed) return;
      if (status.didJustFinish || status.error) {
        cleanUp();
        if (status.error) onError();
        else onDone();
      } else if (status.playing && !started) {
        started = true;
        onStart({ duration: audio.samples.length / audio.sampleRate });
      }
    });
    player.play();
  } catch {
    if (closed) return;
    cleanUp();
    onError();
  }
}
