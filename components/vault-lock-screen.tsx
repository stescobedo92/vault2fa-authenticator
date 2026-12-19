import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/use-colors";
import { useVault } from "@/lib/vault-context";
import { IconSymbol } from "@/components/ui/icon-symbol";

const KEYPAD = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["bio", "0", "del"],
];

export function VaultLockScreen() {
  const colors = useColors();
  const {
    settings,
    biometricAvailable,
    biometricLabel,
    unlockWithPin,
    unlockWithBiometrics,
  } = useVault();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (settings.biometricEnabled && biometricAvailable && Platform.OS !== "web") {
      unlockWithBiometrics();
    }
  }, [settings.biometricEnabled, biometricAvailable, unlockWithBiometrics]);

  const handleDigit = async (digit: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setError(null);
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);

    // Attempt auto-unlock at 4 or 6 digits
    if (next.length === 4 || next.length === 6) {
      const ok = await unlockWithPin(next);
      if (ok) {
        setPin("");
        return;
      }
      if (next.length === 6) {
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        }
        setError("PIN incorrecto. Inténtalo de nuevo.");
        setPin("");
      }
    }
  };

  const handleDelete = () => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async () => {
    if (pin.length < 4) {
      setError("Ingresa tu PIN de 4 o 6 dígitos.");
      return;
    }
    const ok = await unlockWithPin(pin);
    if (!ok) {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
      setError("PIN incorrecto. Inténtalo de nuevo.");
      setPin("");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <View style={[styles.shieldCircle, { backgroundColor: `${colors.primary}18` }]}>
          <IconSymbol name="lock.shield.fill" size={40} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.foreground }]}>
          Bóveda Vault2FA bloqueada
        </Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          Ingresa tu PIN para acceder a tus códigos 2FA
        </Text>

        <View style={styles.dotsRow}>
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const filled = idx < pin.length;
            return (
              <View
                key={idx}
                style={[
                  styles.dot,
                  {
                    backgroundColor: filled ? colors.primary : "transparent",
                    borderColor: error ? colors.error : filled ? colors.primary : colors.border,
                  },
                ]}
              />
            );
          })}
        </View>

        <Text style={[styles.errorText, { color: colors.error }]}>{error ?? " "}</Text>
      </View>

      <View style={styles.keypad}>
        {KEYPAD.map((row, rIdx) => (
          <View key={rIdx} style={styles.keyRow}>
            {row.map((key) => {
              if (key === "bio") {
                const showBio = settings.biometricEnabled && biometricAvailable && Platform.OS !== "web";
                return (
                  <Pressable
                    key={key}
                    disabled={!showBio}
                    onPress={() => unlockWithBiometrics()}
                    style={({ pressed }) => [
                      styles.keyButton,
                      {
                        backgroundColor: showBio ? colors.surface : "transparent",
                        borderColor: showBio ? colors.border : "transparent",
                        opacity: showBio ? (pressed ? 0.7 : 1) : 0,
                      },
                    ]}
                  >
                    {showBio && (
                      <IconSymbol name="faceid" size={26} color={colors.primary} />
                    )}
                  </Pressable>
                );
              }
              if (key === "del") {
                return (
                  <Pressable
                    key={key}
                    onPress={handleDelete}
                    style={({ pressed }) => [
                      styles.keyButton,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.keySpecial, { color: colors.foreground }]}>⌫</Text>
                  </Pressable>
                );
              }
              return (
                <Pressable
                  key={key}
                  onPress={() => handleDigit(key)}
                  style={({ pressed }) => [
                    styles.keyButton,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.keyDigit, { color: colors.foreground }]}>{key}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}

        <View style={styles.bottomActions}>
          <Pressable
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.unlockBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={styles.unlockBtnText}>Desbloquear</Text>
          </Pressable>
          {settings.biometricEnabled && biometricAvailable && Platform.OS !== "web" && (
            <Pressable
              onPress={() => unlockWithBiometrics()}
              style={({ pressed }) => [styles.bioLink, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.bioLinkText, { color: colors.primary }]}>
                Usar {biometricLabel}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    justifyContent: "space-between",
    paddingHorizontal: 28,
    paddingTop: 72,
    paddingBottom: 40,
  },
  header: {
    alignItems: "center",
  },
  shieldCircle: {
    width: 78,
    height: 78,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 6,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
  },
  dotsRow: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 10,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    minHeight: 18,
  },
  keypad: {
    width: "100%",
    maxWidth: 320,
    alignSelf: "center",
    gap: 12,
  },
  keyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 14,
  },
  keyButton: {
    flex: 1,
    height: 62,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  keyDigit: {
    fontSize: 24,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  keySpecial: {
    fontSize: 20,
    fontWeight: "600",
  },
  bottomActions: {
    marginTop: 8,
    gap: 10,
    alignItems: "center",
  },
  unlockBtn: {
    width: "100%",
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  unlockBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  bioLink: {
    paddingVertical: 6,
  },
  bioLinkText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
