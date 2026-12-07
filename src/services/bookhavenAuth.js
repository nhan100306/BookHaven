import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key, {
  auth: {
    ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
}) : null;

export const useAccount = create(() => ({ session: null }));

export function accountDisplayName(user) {
  const name = user?.user_metadata?.display_name;
  if (typeof name === 'string' && name.trim()) return name.trim();
  return user?.email?.split('@')[0] || 'Tài khoản';
}

export function watchAccount() {
  if (!supabase) return;
  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    useAccount.setState({ session });
  });
  const lifecycle = Platform.OS === 'web' ? null : AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
  return () => {
    subscription.unsubscribe();
    lifecycle?.remove();
  };
}

export function accountKey(userId, key) {
  return userId ? `@bookhaven_account:${userId}:${key}` : key;
}
