import React, { createContext, useCallback, useContext, useEffect, useEffectEvent, useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { useAudioPlayer } from 'expo-audio';
import { addNetworkStateListener } from 'expo-network';
import { AppState } from 'react-native';
import readingMusic from '../data/readingMusic';
import { listLocalTracks } from '../services/localTracks';
import { useAccount } from '../services/bookhavenAuth';
import {
  addPersonalFiles, deletePersonalTrack, getPrivateTrackUrl, listPersonalTracks, syncPersonalTracks,
} from '../services/accountMusic';
import { preparePlaybackAudioSession } from '../services/playbackAudioSession';

const MusicContext = createContext(null);
const MusicInterruptionContext = createContext(null);
const SYNC_ERROR = 'Chưa đồng bộ được nhạc. Tệp đã lưu trên thiết bị sẽ được thử lại khi có kết nối.';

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
  const userId = useAccount((state) => state.session?.user.id);
  const [library, setLibrary] = useState({ owner: undefined, tracks: [] });
  const [guestTracksAvailable, setGuestTracksAvailable] = useState(false);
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
  const visible = library.owner === userId;
  const personalTracks = visible ? library.tracks : [];

  const updateIntent = useCallback((value) => {
    intent.current = value;
    setAudioPlayIntent(value);
  }, []);

  const refreshLibrary = useCallback(async () => {
    const current = () => useAccount.getState().session?.user.id === userId;
    try {
      const tracks = await listPersonalTracks(userId);
      if (!current()) return;
      setLibrary({ owner: userId, tracks });
      if (!userId) return;
      await syncPersonalTracks(userId);
      const updated = await listPersonalTracks(userId);
      if (current()) {
        setLibrary({ owner: userId, tracks: updated });
        setLibraryMessage((message) => message === SYNC_ERROR ? '' : message);
      }
    } catch {
      if (current()) setLibraryMessage(userId
        ? SYNC_ERROR
        : 'Không mở được danh sách nhạc đã lưu.');
    }
  }, [userId]);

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

  useEffect(() => useAccount.subscribe((next, previous) => {
    if (next.session?.user.id === previous.session?.user.id) return;
    pause();
    if (selected.current) player.replace(null);
    selected.current = null;
    resumeTrack.current = null;
    setActiveTrack(null);
    setImporting(false);
    setLibraryMessage('');
    setGuestTracksAvailable(false);
  }), [pause, player]);

  useEffect(() => {
    let live = true;
    queueMicrotask(() => { if (live) refreshLibrary(); });
    if (userId) {
      listLocalTracks().then((tracks) => {
        if (live) setGuestTracksAvailable(tracks.length > 0);
      }).catch(() => {});
    }
    const network = userId ? addNetworkStateListener(({ isConnected }) => { if (isConnected) refreshLibrary(); }) : null;
    const app = userId ? AppState.addEventListener('change', (state) => { if (state === 'active') refreshLibrary(); }) : null;
    return () => {
      live = false;
      network?.remove();
      app?.remove();
    };
  }, [refreshLibrary, userId]);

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

  const chooseTrack = async (track, loop = loopEnabled) => {
    if (interruptions.current) return;
    const request = ++command.current;
    shuffleAllowed.current = false;
    let uri = track.uri;
    if (!track.file && !uri && track.cloudName && userId) {
      try {
        uri = await getPrivateTrackUrl(userId, track.cloudName);
      } catch {
        if (request === command.current && useAccount.getState().session?.user.id === userId) {
          setLibraryMessage('Cần kết nối mạng để phát bản nhạc này.');
        }
        return;
      }
    }
    if (request !== command.current || interruptions.current || useAccount.getState().session?.user.id !== userId) return;
    const next = { ...track, uri: track.file ? URL.createObjectURL(track.file) : uri };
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

  const importTracks = async (getAssets) => {
    const current = () => useAccount.getState().session?.user.id === userId;
    setLibraryMessage('');
    setImporting(true);
    try {
      const assets = await getAssets();
      if (!assets?.length || !current()) return;
      await addPersonalFiles(assets, userId);
      if (current()) refreshLibrary();
    } catch {
      if (current()) setLibraryMessage('Không lưu được tệp nhạc. Hãy thử chọn lại.');
    } finally {
      if (current()) setImporting(false);
    }
  };

  const addPersonalTracks = () => importTracks(async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'audio/*', multiple: true, copyToCacheDirectory: true, base64: false });
    return result.canceled ? [] : result.assets;
  });

  const copyGuestTracks = () => importTracks(() => listLocalTracks());

  const removeTrack = async (track) => {
    if (selected.current?.id === track.id) {
      pause();
      player.replace(null);
      selected.current = null;
      setActiveTrack(null);
    }
    try {
      await deletePersonalTrack(track, userId);
      refreshLibrary();
    } catch {
      if (useAccount.getState().session?.user.id === userId) setLibraryMessage('Không xóa được tệp khỏi danh sách nhạc.');
    }
  };

  const togglePlayback = (hasError) => {
    const track = selected.current;
    if (!track || interruptions.current) return;
    if (intent.current ?? player.playing) pause();
    else {
      if (hasError && track.cloudName && !track.file && track.id.startsWith('cloud:')) {
        chooseTrack({ ...track, uri: undefined });
        return;
      }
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

  const value = { player, activeTrack: visible ? activeTrack : null, personalTracks, audioPlayIntent, volume, setVolume, loopEnabled, shuffleEnabled,
    libraryMessage, importing, addPersonalTracks, removeTrack, chooseTrack, togglePlayback, toggleLoop, toggleShuffle,
    userId, guestTracksAvailable, copyGuestTracks, refreshLibrary };

  return (
    <MusicInterruptionContext.Provider value={suspendMusic}>
      <MusicContext.Provider value={value}>{children}</MusicContext.Provider>
    </MusicInterruptionContext.Provider>
  );
}

export const usePersonalMusic = () => useContext(MusicContext);
export const useSuspendPersonalMusic = () => useContext(MusicInterruptionContext);
