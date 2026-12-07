import AsyncStorage from '@react-native-async-storage/async-storage';
import { addNetworkStateListener } from 'expo-network';
import { AppState } from 'react-native';
import { supabase, useAccount } from './bookhavenAuth';

const prefix = (userId) => `@bookhaven_sync:${userId}:`;
const currentUser = () => useAccount.getState().session?.user.id;
const queues = new Map();
const pushes = new Map();
let lastChange = 0;

function serial(key, action) {
  const next = (queues.get(key) ?? Promise.resolve()).catch(() => {}).then(action);
  queues.set(key, next);
  const clear = () => { if (queues.get(key) === next) queues.delete(key); };
  next.then(clear, clear);
  return next;
}

async function read(key) {
  return JSON.parse(await AsyncStorage.getItem(key));
}

function push(userId, item) {
  const key = prefix(userId) + item;
  if (!supabase || currentUser() !== userId) return Promise.resolve();
  if (pushes.has(key)) return pushes.get(key);
  const flight = (async () => {
    let entry = await read(key);
    while (entry?.pending && currentUser() === userId) {
      const request = new AbortController();
      const timeout = setTimeout(() => request.abort(), 5000);
      try {
        const { error } = await supabase.rpc('bookhaven_save_reader_item', {
          owner_id: userId, item, value: entry.payload, version_at: entry.changedAt,
        }).abortSignal(request.signal);
        if (error) throw error;
      } finally {
        clearTimeout(timeout);
      }
      entry = await serial(key, async () => {
        const latest = await read(key);
        if (latest?.changedAt !== entry.changedAt) return latest;
        await AsyncStorage.setItem(key, JSON.stringify({ ...latest, pending: false }));
        return null;
      });
    }
  })().finally(() => pushes.delete(key));
  pushes.set(key, flight);
  return flight;
}

export async function saveReaderItem(userId, item, payload) {
  const key = prefix(userId) + item;
  await serial(key, async () => {
    const previous = await read(key);
    lastChange = Math.max(Date.now(), lastChange + 1, previous ? Date.parse(previous.changedAt) + 1 : 0);
    await AsyncStorage.setItem(key, JSON.stringify({ payload, changedAt: new Date(lastChange).toISOString(), pending: true }));
  });
  push(userId, item).catch(() => {});
}

export function loadLocalReaderItem(userId, item) {
  return read(prefix(userId) + item);
}

async function pullReaderItems(userId, select) {
  if (!supabase || currentUser() !== userId) return {};
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);
  try {
    const { data, error } = await select(supabase.from('bookhaven_reader_data')
      .select('item_key,payload,changed_at').eq('user_id', userId)).abortSignal(controller.signal);
    if (error) return {};
    const entries = await Promise.all(data.map((row) => {
      const key = prefix(userId) + row.item_key;
      return serial(key, async () => {
        const local = await read(key);
        if (local && Date.parse(local.changedAt) >= Date.parse(row.changed_at)) return [row.item_key, local.payload];
        await AsyncStorage.setItem(key, JSON.stringify({ changedAt: row.changed_at, payload: row.payload, pending: false }));
        return [row.item_key, row.payload];
      });
    }));
    return Object.fromEntries(entries);
  } catch {
    return {};
  } finally {
    clearTimeout(timeout);
  }
}

export function loadReaderItems(userId, items) {
  return pullReaderItems(userId, (query) => query.in('item_key', items));
}

export async function listReaderItems(userId, itemPrefix) {
  // Use the immutable key for pagination while another device can still be writing.
  let after = '';
  for (;;) {
    const batch = await pullReaderItems(userId, (query) => query.like('item_key', itemPrefix + '%')
      .gt('item_key', after).order('item_key').limit(250));
    const items = Object.keys(batch).sort();
    if (items.length < 250) break;
    after = items.at(-1);
  }
  const start = prefix(userId) + itemPrefix;
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(start));
  return (await AsyncStorage.multiGet(keys)).map(([key, value]) => [key.slice(prefix(userId).length), JSON.parse(value)?.payload]);
}

export function watchReaderSync(userId) {
  if (!userId || !supabase) return;
  const sync = async () => {
    const start = prefix(userId);
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(start));
    await Promise.allSettled(keys.map((key) => push(userId, key.slice(start.length))));
  };
  const retry = () => { sync().catch(() => {}); };
  retry();
  const network = addNetworkStateListener(({ isConnected }) => { if (isConnected) retry(); });
  const app = AppState.addEventListener('change', (state) => { if (state === 'active') retry(); });
  return () => {
    network.remove();
    app.remove();
  };
}
