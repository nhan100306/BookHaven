import React, { createContext, useCallback, useContext, useEffect, useEffectEvent, useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { useAudioPlayer } from 'expo-audio';
import readingMusic from '../data/readingMusic';
import { listLocalTracks, removeLocalTrack, saveLocalTracks } from '../services/localTracks';
import { preparePlaybackAudioSession } from '../services/playbackAudioSession';

const MusicContext = createContext(null);
const MusicInterruptionContext = createContext(null);

function pickRandomTrack(personalTracks, currentTrackId) {
  const candidates = [...readingMusic, ...personalTracks].filter((track) => track.id !== currentTrackId);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function replaceSource(player, uri, volume, loop) {
  player.pause();
  player.replace(uri);
  // The web player creates a new media element when the source changes.
  player.volume = volume;
  player.loop = loop;
}

export function PersonalMusicProvider({ children }) {
  const player = useAudioPlayer(null);
  const [personalTracks, setPersonalTracks] = useState([]);
  const [libraryMessage, setLibraryMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const [audioPlayIntent, setAudioPlayIntent] = useState(null);
  const [activeTrack, setActiveTrack] = useState(null);
  const [volume, setVolume] = useState(0.4);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const command = useRef(0);
  const intent = useRef(null);
  const selected = useRef(null);
  const shuffleAllowed = useRef(false);
  const interruptions = useRef(0);
  const resumeTrack = useRef(null);
  const libraryRevision = useRef(0);

  const updateIntent = useCallback((value) => {
    intent.current = value;
    setAudioPlayIntent(value);
  }, []);

  useEffect(() => {
    let mounted = true;
    const revision = libraryRevision.current;
    listLocalTracks().then((tracks) => {
      if (mounted && revision === libraryRevision.current) setPersonalTracks(tracks);
    }).catch(() => {
      if (mounted && revision === libraryRevision.current) setLibraryMessage('Không mở được danh sách nhạc đã lưu.');
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    // AudioPlayer exposes mutable playback properties.
    // eslint-disable-next-line react-hooks/immutability
    player.volume = volume;
  }, [player, volume]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability
    player.loop = Boolean(activeTrack && loopEnabled);
  }, [player, activeTrack, loopEnabled]);

  useEffect(() => () => {
    if (activeTrack?.file) URL.revokeObjectURL(activeTrack.uri);
  }, [activeTrack]);

  const pause = useCallback(() => {
    command.current += 1;
    shuffleAllowed.current = false;
    updateIntent(player.playing ? false : null);
    player.pause();
  }, [player, updateIntent]);

  const play = useCallback(async () => {
    if (interruptions.current) return;
    const request = ++command.current;
    shuffleAllowed.current = true;
    updateIntent(true);
    setLibraryMessage('');
    try {
      await preparePlaybackAudioSession();
    } catch {
      if (request === command.current) {
        shuffleAllowed.current = false;
        updateIntent(null);
        setLibraryMessage('Không mở được phiên âm thanh. Hãy thử phát lại.');
      }
      return;
    }
    if (request !== command.current || interruptions.current) return;
    player.play();
  }, [player, updateIntent]);

  const suspendMusic = useCallback(() => {
    if (interruptions.current === 0) {
      resumeTrack.current = (intent.current ?? player.playing) ? selected.current : null;
      if (selected.current) pause();
    }
    interruptions.current += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      interruptions.current -= 1;
      if (interruptions.current) return;
      const track = resumeTrack.current;
      resumeTrack.current = null;
      if (track && track === selected.current) play().catch(() => updateIntent(null));
    };
  }, [pause, play, player, updateIntent]);

  const chooseTrack = (track, loop = loopEnabled) => {
    if (interruptions.current) return;
    command.current += 1;
    shuffleAllowed.current = false;
    const next = { ...track, uri: track.file ? URL.createObjectURL(track.file) : track.uri };
    selected.current = next;
    setActiveTrack(next);
    replaceSource(player, next.uri, volume, loop);
    play().catch(() => updateIntent(null));
  };

  const onPlaybackUpdate = useEffectEvent(({ didJustFinish, error, playing }) => {
    if (intent.current !== null && (error || intent.current === Boolean(playing))) updateIntent(null);
    if (!didJustFinish || !shuffleEnabled || !shuffleAllowed.current || interruptions.current || !selected.current) return;
    const nextTrack = pickRandomTrack(personalTracks, selected.current.id);
    if (nextTrack) chooseTrack(nextTrack);
  });
  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', (status) => onPlaybackUpdate(status));
    return () => subscription.remove();
  }, [player]);

  const addPersonalTracks = async () => {
    setLibraryMessage('');
    setImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'audio/*', multiple: true, copyToCacheDirectory: true, base64: false });
      if (result.canceled || !result.assets?.length) return;
      libraryRevision.current += 1;
      setPersonalTracks(await saveLocalTracks(result.assets));
    } catch {
      setLibraryMessage('Không lưu được tệp nhạc. Hãy thử chọn lại.');
    } finally {
      setImporting(false);
    }
  };

  const removeTrack = async (track) => {
    if (selected.current?.id === track.id) {
      pause();
      player.replace(null);
      selected.current = null;
      setActiveTrack(null);
    }
    try {
      libraryRevision.current += 1;
      setPersonalTracks(await removeLocalTrack(track.id));
    } catch {
      setLibraryMessage('Không xóa được tệp khỏi danh sách nhạc.');
    }
  };

  const togglePlayback = (hasError) => {
    const track = selected.current;
    if (!track || interruptions.current) return;
    if (intent.current ?? player.playing) pause();
    else {
      if (hasError) replaceSource(player, track.uri, volume, loopEnabled);
      play().catch(() => updateIntent(null));
    }
  };

  const toggleLoop = () => {
    const nextLoop = !loopEnabled;
    if (nextLoop) setShuffleEnabled(false);
    setLoopEnabled(nextLoop);
  };

  const toggleShuffle = () => {
    if (shuffleEnabled) {
      setShuffleEnabled(false);
      return;
    }
    const nextTrack = pickRandomTrack(personalTracks, selected.current?.id);
    if (!nextTrack || interruptions.current) return;
    setLoopEnabled(false);
    setShuffleEnabled(true);
    chooseTrack(nextTrack, false);
  };

  const value = { player, activeTrack, personalTracks, audioPlayIntent, volume, setVolume, loopEnabled, shuffleEnabled,
    libraryMessage, importing, addPersonalTracks, removeTrack, chooseTrack, togglePlayback, toggleLoop, toggleShuffle };

  return (
    <MusicInterruptionContext.Provider value={suspendMusic}>
      <MusicContext.Provider value={value}>{children}</MusicContext.Provider>
    </MusicInterruptionContext.Provider>
  );
}

export const usePersonalMusic = () => useContext(MusicContext);
export const useSuspendPersonalMusic = () => useContext(MusicInterruptionContext);
