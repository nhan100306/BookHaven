import AsyncStorage from '@react-native-async-storage/async-storage';
import { accountKey } from './bookhavenAuth';
import { listReaderItems, loadLocalReaderItem, saveReaderItem } from './readerSync';

const itemPrefix = 'history:';
const deviceKey = '@bookhaven_history_installation';
const oldKeys = ['@bookhaven_history', '@bookhaven_reading_time', '@bookhaven_read_events'];

let installation;
const newId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);

function installationId() {
  installation ??= AsyncStorage.getItem(deviceKey).then(async (saved) => {
    if (saved) return saved;
    const id = newId();
    await AsyncStorage.setItem(deviceKey, id);
    return id;
  }).catch((error) => {
    installation = undefined;
    throw error;
  });
  return installation;
}

const guestPrefix = '@bookhaven_guest_history:';

export function startReadingHistory(userId, bookId) {
  const openedAt = new Date().toISOString();
  const item = itemPrefix + 'session:' + newId();
  return (seconds) => {
    const entry = { bookId, openedAt, seconds };
    return userId ? saveReaderItem(userId, item, entry)
      : AsyncStorage.setItem(guestPrefix + item, JSON.stringify(entry));
  };
}

async function getLegacyHistory(userId) {
  const [[, books], [, time], [, days]] = await AsyncStorage.multiGet(oldKeys.map((key) => accountKey(userId, key)));
  return {
    books: JSON.parse(books ?? '[]').map(({ id, openedAt }) => ({ id, openedAt })),
    seconds: Number(time) || 0,
    days: JSON.parse(days ?? '[]'),
  };
}

export async function migrateReadingHistory(userId) {
  if (!userId) return;
  const legacy = await getLegacyHistory(userId);
  if (!legacy.books.length && !legacy.seconds && !legacy.days.length) return;
  const key = itemPrefix + 'legacy:' + await installationId();
  if (!await loadLocalReaderItem(userId, key)) await saveReaderItem(userId, key, legacy);
}

export async function loadReadingHistory(userId) {
  let entries;
  if (userId) {
    await migrateReadingHistory(userId);
    entries = await listReaderItems(userId, itemPrefix);
  } else {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(guestPrefix));
    entries = await AsyncStorage.multiGet(keys);
    entries = entries.map(([key, value]) => [key, JSON.parse(value)]);
    entries.push(['legacy', await getLegacyHistory()]);
  }

  const books = new Map();
  const days = new Set();
  let seconds = 0;
  const addDay = (value) => {
    const date = new Date(value);
    if (Number.isFinite(date.getTime())) days.add(date.toDateString());
  };
  const addBook = (id, openedAt) => {
    if (id && (!books.has(id) || books.get(id).openedAt < openedAt)) books.set(id, { id, openedAt });
  };
  for (const [, entry] of entries) {
    if (!entry) continue;
    seconds += Number(entry.seconds) || 0;
    if (entry.bookId) {
      addBook(entry.bookId, entry.openedAt);
      addDay(entry.openedAt);
    } else {
      entry.books?.forEach(({ id, openedAt }) => { addBook(id, openedAt); addDay(openedAt); });
      entry.days?.forEach(addDay);
    }
  }
  return {
    books: [...books.values()].sort((a, b) => String(b.openedAt).localeCompare(String(a.openedAt))),
    minutesRead: Math.floor(seconds / 60),
    daysRead: days.size,
  };
}
