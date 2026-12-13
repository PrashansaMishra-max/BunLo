import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'scholera_v1:';

export async function readCache<T>(key: string): Promise<{ data: T; savedAt: string } | null> {
  try {
    const raw = await AsyncStorage.getItem(`${PREFIX}${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as { data: T; savedAt: string };
  } catch {
    return null;
  }
}

export async function writeCache<T>(key: string, data: T): Promise<string> {
  const savedAt = new Date().toISOString();
  try {
    await AsyncStorage.setItem(`${PREFIX}${key}`, JSON.stringify({ data, savedAt }));
  } catch {
    // Ignore storage quota errors so bad-wifi fallback never crashes UI
  }
  return savedAt;
}

export async function clearAllCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const ours = keys.filter((k) => k.startsWith(PREFIX));
    if (ours.length > 0) {
      await AsyncStorage.multiRemove(ours);
    }
  } catch {
    // Ignore
  }
}
