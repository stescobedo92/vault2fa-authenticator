import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import {
  buildOtpAuthUri,
  normalizeBase32,
  parseOtpAuthUri,
  type OtpAlgorithm,
  type OtpDigits,
  type OtpType,
  type VaultAccount,
} from "@/shared/otp";
import { INITIAL_DEMO_ACCOUNTS } from "@/shared/service-catalog";
import {
  clearVaultPin,
  DEFAULT_VAULT_SETTINGS,
  loadVaultAccounts,
  loadVaultSettings,
  saveVaultAccounts,
  saveVaultPin,
  saveVaultSettings,
  verifyVaultPin,
  type VaultSettings,
} from "./vault-storage";

export interface AddAccountInput {
  issuer: string;
  accountName: string;
  secret: string;
  type: OtpType;
  algorithm: OtpAlgorithm;
  digits: OtpDigits;
  period: number;
  counter: number;
  accentColor?: string;
}

interface VaultContextValue {
  accounts: VaultAccount[];
  settings: VaultSettings;
  hydrated: boolean;
  nowMs: number;
  isLocked: boolean;
  biometricAvailable: boolean;
  biometricLabel: string;
  addAccount: (input: AddAccountInput) => Promise<VaultAccount>;
  updateAccount: (id: string, patch: Partial<Pick<VaultAccount, "issuer" | "accountName" | "favorite" | "accentColor">>) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  incrementHotpCounter: (id: string) => Promise<void>;
  importFromUris: (text: string) => Promise<{ added: number; skipped: number }>;
  exportAsUris: () => string;
  restoreDemoAccounts: () => Promise<void>;
  updateSettings: (patch: Partial<VaultSettings>) => Promise<void>;
  enablePinLock: (pin: string) => Promise<void>;
  disablePinLock: () => Promise<void>;
  lockVault: () => void;
  unlockWithPin: (pin: string) => Promise<boolean>;
  unlockWithBiometrics: () => Promise<boolean>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

function makeId(): string {
  return `acc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<VaultAccount[]>([]);
  const [settings, setSettings] = useState<VaultSettings>(DEFAULT_VAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState("Biometría");

  const appStateRef = useRef<AppStateStatus>((AppState.currentState as AppStateStatus) || "active");
  const settingsRef = useRef<VaultSettings>(settings);
  settingsRef.current = settings;

  // Synchronized 500ms clock shared across all cards and detail views
  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => clearInterval(id);
  }, []);

  // Hydrate persisted accounts, settings, and hardware biometric capability
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [storedAccounts, storedSettings] = await Promise.all([
        loadVaultAccounts(),
        loadVaultSettings(),
      ]);

      if (Platform.OS !== "web") {
        try {
          const hasHardware = await LocalAuthentication.hasHardwareAsync();
          const enrolled = await LocalAuthentication.isEnrolledAsync();
          const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
          if (mounted) {
            setBiometricAvailable(hasHardware && enrolled);
            if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
              setBiometricLabel(Platform.OS === "ios" ? "Face ID" : "Reconocimiento facial");
            } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
              setBiometricLabel(Platform.OS === "ios" ? "Touch ID" : "Huella digital");
            } else {
              setBiometricLabel("Biometría");
            }
          }
        } catch {
          if (mounted) setBiometricAvailable(false);
        }
      }

      if (!mounted) return;

      if (storedAccounts === null) {
        setAccounts(INITIAL_DEMO_ACCOUNTS);
        await saveVaultAccounts(INITIAL_DEMO_ACCOUNTS);
      } else {
        setAccounts(storedAccounts);
      }

      setSettings(storedSettings);
      if (storedSettings.pinEnabled) {
        setIsLocked(true);
      }
      setHydrated(true);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Auto-lock when returning from background if enabled
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      if (
        (prev === "background" || prev === "inactive") &&
        nextState === "active" &&
        settingsRef.current.pinEnabled &&
        settingsRef.current.lockOnBackground
      ) {
        setIsLocked(true);
      }
    });
    return () => sub.remove();
  }, []);

  const persistAccounts = useCallback(async (next: VaultAccount[]) => {
    setAccounts(next);
    await saveVaultAccounts(next);
  }, []);

  const addAccount = useCallback(
    async (input: AddAccountInput): Promise<VaultAccount> => {
      const newAccount: VaultAccount = {
        id: makeId(),
        issuer: input.issuer.trim() || "Servicio 2FA",
        accountName: input.accountName.trim() || "Cuenta",
        secret: normalizeBase32(input.secret),
        type: input.type,
        algorithm: input.algorithm,
        digits: input.digits,
        period: input.period || 30,
        counter: input.counter || 0,
        favorite: false,
        isDemo: false,
        accentColor: input.accentColor,
        createdAt: Date.now(),
      };
      const next = [newAccount, ...accounts];
      await persistAccounts(next);
      return newAccount;
    },
    [accounts, persistAccounts],
  );

  const updateAccount = useCallback(
    async (
      id: string,
      patch: Partial<Pick<VaultAccount, "issuer" | "accountName" | "favorite" | "accentColor">>,
    ) => {
      const next = accounts.map((acc) => (acc.id === id ? { ...acc, ...patch } : acc));
      await persistAccounts(next);
    },
    [accounts, persistAccounts],
  );

  const deleteAccount = useCallback(
    async (id: string) => {
      const next = accounts.filter((acc) => acc.id !== id);
      await persistAccounts(next);
    },
    [accounts, persistAccounts],
  );

  const incrementHotpCounter = useCallback(
    async (id: string) => {
      const next = accounts.map((acc) =>
        acc.id === id ? { ...acc, counter: (acc.counter || 0) + 1 } : acc,
      );
      await persistAccounts(next);
    },
    [accounts, persistAccounts],
  );

  const importFromUris = useCallback(
    async (text: string): Promise<{ added: number; skipped: number }> => {
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const addedList: VaultAccount[] = [];
      let skipped = 0;

      for (const line of lines) {
        try {
          const parsed = parseOtpAuthUri(line);
          addedList.push({
            id: makeId(),
            ...parsed,
            favorite: false,
            isDemo: false,
            createdAt: Date.now(),
          });
        } catch {
          skipped++;
        }
      }

      if (addedList.length > 0) {
        await persistAccounts([...addedList, ...accounts]);
      }
      return { added: addedList.length, skipped };
    },
    [accounts, persistAccounts],
  );

  const exportAsUris = useCallback(() => {
    return accounts.map((acc) => buildOtpAuthUri(acc)).join("\n");
  }, [accounts]);

  const restoreDemoAccounts = useCallback(async () => {
    const existingIds = new Set(accounts.map((a) => a.id));
    const missing = INITIAL_DEMO_ACCOUNTS.filter((d) => !existingIds.has(d.id));
    if (missing.length > 0) {
      await persistAccounts([...missing, ...accounts]);
    }
  }, [accounts, persistAccounts]);

  const updateSettings = useCallback(
    async (patch: Partial<VaultSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      await saveVaultSettings(next);
    },
    [settings],
  );

  const enablePinLock = useCallback(
    async (pin: string) => {
      await saveVaultPin(pin);
      const next = { ...settings, pinEnabled: true };
      setSettings(next);
      await saveVaultSettings(next);
    },
    [settings],
  );

  const disablePinLock = useCallback(async () => {
    await clearVaultPin();
    const next = { ...settings, pinEnabled: false, biometricEnabled: false };
    setSettings(next);
    await saveVaultSettings(next);
    setIsLocked(false);
  }, [settings]);

  const lockVault = useCallback(() => {
    if (settings.pinEnabled) {
      setIsLocked(true);
    }
  }, [settings.pinEnabled]);

  const unlockWithPin = useCallback(async (pin: string) => {
    const ok = await verifyVaultPin(pin);
    if (ok) {
      setIsLocked(false);
    }
    return ok;
  }, []);

  const unlockWithBiometrics = useCallback(async () => {
    if (Platform.OS === "web" || !biometricAvailable) return false;
    try {
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: "Desbloquear Vault2FA Authenticator",
        cancelLabel: "Usar PIN",
        fallbackLabel: "Usar PIN",
      });
      if (res.success) {
        setIsLocked(false);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [biometricAvailable]);

  const value = useMemo<VaultContextValue>(
    () => ({
      accounts,
      settings,
      hydrated,
      nowMs,
      isLocked,
      biometricAvailable,
      biometricLabel,
      addAccount,
      updateAccount,
      deleteAccount,
      incrementHotpCounter,
      importFromUris,
      exportAsUris,
      restoreDemoAccounts,
      updateSettings,
      enablePinLock,
      disablePinLock,
      lockVault,
      unlockWithPin,
      unlockWithBiometrics,
    }),
    [
      accounts,
      settings,
      hydrated,
      nowMs,
      isLocked,
      biometricAvailable,
      biometricLabel,
      addAccount,
      updateAccount,
      deleteAccount,
      incrementHotpCounter,
      importFromUris,
      exportAsUris,
      restoreDemoAccounts,
      updateSettings,
      enablePinLock,
      disablePinLock,
      lockVault,
      unlockWithPin,
      unlockWithBiometrics,
    ],
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error("useVault must be used within a VaultProvider");
  }
  return ctx;
}
