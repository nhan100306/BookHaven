import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const readerKey = '@bookhaven_reader_settings';
const themeKey = '@bookhaven_app_theme';
let loadPromise;
let pendingSave;

export const useReaderSettings = create((set, get) => ({
  settings: { fontSize: 17, lineHeightMultiplier: 1.6, themeId: 'app' },
  mode: null,
  ready: false,
  load() {
    loadPromise ??= AsyncStorage.multiGet([themeKey, readerKey]).then(([[, mode], [, saved]]) => {
      set((state) => ({ mode: state.mode ?? (mode === 'dark' ? 'dark' : 'light') }));
      if (saved) set(({ settings }) => ({ settings: { ...settings, ...JSON.parse(saved) } }));
    }).catch(() => {}).finally(() => set({ ready: true }));
    return loadPromise;
  },
  toggleMode() {
    const mode = get().mode === 'dark' ? 'light' : 'dark';
    set({ mode });
    AsyncStorage.setItem(themeKey, mode).catch(() => {});
  },
  update(change) {
    set(({ settings }) => ({ settings: { ...settings, ...change } }));
    clearTimeout(pendingSave);
    pendingSave = setTimeout(() => {
      AsyncStorage.setItem(readerKey, JSON.stringify(get().settings)).catch(() => {});
    }, 150);
  },
}));
