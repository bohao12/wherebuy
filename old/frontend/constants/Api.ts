import Constants from 'expo-constants';
import { Platform } from 'react-native';

function defaultUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.protocol}//${window.location.hostname}:3001`;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host || (Platform.OS === 'android' ? '10.0.2.2' : 'localhost')}:3001`;
}

export let API_BASE_URL = defaultUrl();
export let WS_URL = API_BASE_URL.replace(/^http/, 'ws');

/** Session-only override. Use EXPO_PUBLIC_API_URL for persistent configuration. */
export function setBackendUrl(value: string): void {
  const url = new URL(value.trim());
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) throw new Error('Enter a server origin such as http://192.168.1.10:3001');
  API_BASE_URL = url.origin;
  WS_URL = API_BASE_URL.replace(/^http/, 'ws');
}
