import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Stores which account pre-fills when a quick-add is opened from the home-screen widget, per
 * domain — set on the Home Screen Widgets settings screen. On-device only, same AsyncStorage
 * trust level as quickAddKey.ts; nothing here is sensitive.
 */
const STORAGE_KEY = 'kashmap_widget_default_accounts';

export interface WidgetDefaultAccounts {
  transactionAccountId?: string;
  investmentAccountId?: string;
  cashbookAccountId?: string;
}

export async function getWidgetDefaultAccounts(): Promise<WidgetDefaultAccounts> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as WidgetDefaultAccounts;
  } catch {
    return {};
  }
}

export async function setWidgetDefaultAccounts(value: WidgetDefaultAccounts): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage write failures are non-fatal — quick-add just falls back to no default account.
  }
}
