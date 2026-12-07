import { useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { accountKey, useAccount } from '../services/bookhavenAuth';
import { loadLocalReaderItem, loadReaderItems, saveReaderItem } from '../services/readerSync';

const sharedKeys = new Set(['@bookhaven_favorites', '@bookhaven_last_read']);

export default function useAccountStorage() {
  const userId = useAccount((state) => state.session?.user.id);
  return useMemo(() => ({
    async multiGet(keys) {
      if (!userId) return AsyncStorage.multiGet(keys);
      const shared = keys.filter((key) => sharedKeys.has(key));
      if (shared.length) await loadReaderItems(userId, shared);
      return Promise.all(keys.map(async (key) => {
        const local = sharedKeys.has(key) ? await loadLocalReaderItem(userId, key) : null;
        return [key, local?.payload ?? await AsyncStorage.getItem(accountKey(userId, key))];
      }));
    },
    async getItem(key) {
      return (await this.multiGet([key]))[0][1];
    },
    async setItem(key, value) {
      if (userId && sharedKeys.has(key)) await saveReaderItem(userId, key, value);
      await AsyncStorage.setItem(accountKey(userId, key), value);
    },
  }), [userId]);
}
