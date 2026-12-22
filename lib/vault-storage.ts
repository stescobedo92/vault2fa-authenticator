import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { VaultAccount } from "@/shared/otp";

const ACCOUNTS_KEY = "vault2fa_accounts_v1";
const SETTINGS_KEY = "vault2fa_settings_v1";
const PIN_KEY = "vault2fa_pin_hash_v1";

export interface VaultSettings {
  privacyMode: boolean;
  pinEnabled: boolean;
  biometricEnabled: boolean;
  lockOnBackground: boolean;
  demoBannerDismissed: boolean;
}

export const DEFAULT_VAULT_SETTINGS: VaultSettings = {
  privacyMode: false,
  pinEnabled: false,
  biometricEnabled: false,
  lockOnBackground: true,
  demoBannerDismissed: false,
};

async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(`@vault2fa:${key}`, value);
    return;
  }
  try {
    // expo-secure-store has a ~2KB limit on Android for single items; use SecureStore for small secrets
    // and fall back gracefully to AsyncStorage if a large account list exceeds hardware keystore chunk size.
    if (value.length < 1800) {
      await SecureStore.setItemAsync(key, value);
      await AsyncStorage.removeItem(`@vault2fa:${key}:overflow`);
    } else {
      await AsyncStorage.setItem(`@vault2fa:${key}:overflow`, value);
      await SecureStore.deleteItemAsync(key).catch(() => {});
    }
  } catch {
    await AsyncStorage.setItem(`@vault2fa:${key}:overflow`, value);
  }
}

async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(`@vault2fa:${key}`);
  }
  try {
    const overflow = await AsyncStorage.getItem(`@vault2fa:${key}:overflow`);
    if (overflow !== null) return overflow;
    return await SecureStore.getItemAsync(key);
  } catch {
    return AsyncStorage.getItem(`@vault2fa:${key}:overflow`);
  }
}

async function removeSecureItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(`@vault2fa:${key}`);
    return;
  }
  await AsyncStorage.removeItem(`@vault2fa:${key}:overflow`).catch(() => {});
  await SecureStore.deleteItemAsync(key).catch(() => {});
}

export async function loadVaultAccounts(): Promise<VaultAccount[] | null> {
  const raw = await getSecureItem(ACCOUNTS_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      let migrated = false;
      const normalized = (parsed as VaultAccount[]).map((acc) => {
        if (!acc.isDemo) return acc;
        const next = { ...acc };
        if (next.issuer === "Mi App Backend") {
          next.issuer = "My App Backend";
          migrated = true;
        }
        if (next.accountName === "admin@miapp.com") {
          next.accountName = "admin@myapp.com";
          migrated = true;
        }
        if (next.accountName === "demo@empresa.com") {
          next.accountName = "demo@company.com";
          migrated = true;
        }
        return next;
      });
      if (migrated) {
        saveVaultAccounts(normalized).catch(() => {});
      }
      return normalized;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveVaultAccounts(accounts: VaultAccount[]): Promise<void> {
  await setSecureItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export async function loadVaultSettings(): Promise<VaultSettings> {
  const raw = await getSecureItem(SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_VAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<VaultSettings>;
    return { ...DEFAULT_VAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_VAULT_SETTINGS };
  }
}

export async function saveVaultSettings(settings: VaultSettings): Promise<void> {
  await setSecureItem(SETTINGS_KEY, JSON.stringify(settings));
}

/**
 * Lightweight salted hash for PIN storage (never stores plaintext PIN in AsyncStorage/SecureStore).
 */
export function hashPin(pin: string): string {
  const salted = `vault2fa::pin::${pin}::rfc6238`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

export async function saveVaultPin(pin: string): Promise<void> {
  await setSecureItem(PIN_KEY, hashPin(pin));
}

export async function verifyVaultPin(pin: string): Promise<boolean> {
  const stored = await getSecureItem(PIN_KEY);
  if (!stored) return false;
  return stored === hashPin(pin);
}

export async function clearVaultPin(): Promise<void> {
  await removeSecureItem(PIN_KEY);
}
