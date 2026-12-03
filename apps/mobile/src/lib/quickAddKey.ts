import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Stores the user's BYOK Groq API key for quick-add refinement, on-device only.
 * Uses AsyncStorage rather than expo-secure-store — that package isn't a dependency of
 * this app and CLAUDE.md forbids adding new runtime dependencies for this feature; the
 * key is the same low-sensitivity BYOK credential web already stores in plain
 * localStorage (see groqStorage.ts), so this matches that trust level rather than
 * under- or over-protecting it.
 */
const QUICK_ADD_GROQ_KEY_STORAGE_KEY = 'kashmap_quickadd_groq_api_key';

export async function getGroqKey(): Promise<string | undefined> {
  try {
    const value = await AsyncStorage.getItem(QUICK_ADD_GROQ_KEY_STORAGE_KEY);
    return value?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export async function setGroqKey(key: string): Promise<void> {
  const trimmed = key.trim();
  try {
    if (trimmed) {
      await AsyncStorage.setItem(QUICK_ADD_GROQ_KEY_STORAGE_KEY, trimmed);
    } else {
      await AsyncStorage.removeItem(QUICK_ADD_GROQ_KEY_STORAGE_KEY);
    }
  } catch {
    // Storage write failures are non-fatal — quick-add just falls back to local parsing.
  }
}

export async function clearGroqKey(): Promise<void> {
  try {
    await AsyncStorage.removeItem(QUICK_ADD_GROQ_KEY_STORAGE_KEY);
  } catch {
    // Non-fatal — see setGroqKey.
  }
}
