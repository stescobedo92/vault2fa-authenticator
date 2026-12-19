import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/use-colors";
import {
  formatOtpCode,
  generateAccountCode,
  getTOTPTimeInfo,
  type VaultAccount,
} from "@/shared/otp";
import { ServiceBadge } from "./service-badge";
import { CountdownRing } from "./countdown-ring";
import { IconSymbol } from "./ui/icon-symbol";

interface AccountCardProps {
  account: VaultAccount;
  nowMs: number;
  privacyMode: boolean;
  onPressDetail: (account: VaultAccount) => void;
  onCopied: (label: string) => void;
  onIncrementHotp: (id: string) => void;
}

export function AccountCard({
  account,
  nowMs,
  privacyMode,
  onPressDetail,
  onCopied,
  onIncrementHotp,
}: AccountCardProps) {
  const colors = useColors();
  const [revealed, setRevealed] = useState(false);
  const [justCopied, setJustCopied] = useState(false);

  // Auto-rehide revealed code after 5 seconds in privacy mode
  useEffect(() => {
    if (!revealed) return;
    const t = setTimeout(() => setRevealed(false), 5000);
    return () => clearTimeout(t);
  }, [revealed]);

  const rawCode = generateAccountCode(account, nowMs);
  const formattedCode = formatOtpCode(rawCode);
  const maskedCode = account.digits === 8 ? "•••• ••••" : "••• •••";
  const isHidden = privacyMode && !revealed;

  const timeInfo =
    account.type === "totp" ? getTOTPTimeInfo(account.period, nowMs) : null;

  const isUrgent = timeInfo !== null && timeInfo.remainingSeconds <= 5;

  const handleCopyCode = async () => {
    if (isHidden) {
      setRevealed(true);
      if (Platform.OS !== "web") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      return;
    }
    await Clipboard.setStringAsync(rawCode);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setJustCopied(true);
    onCopied(`${account.issuer} (${formattedCode})`);
    setTimeout(() => setJustCopied(false), 1600);
  };

  return (
    <Pressable
      onPress={() => onPressDetail(account)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: justCopied ? colors.success : colors.border,
          opacity: pressed ? 0.96 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <ServiceBadge issuer={account.issuer} accentColor={account.accentColor} size={42} />

        <View style={styles.metaCol}>
          <View style={styles.issuerRow}>
            <Text
              style={[styles.issuer, { color: colors.foreground }]}
              numberOfLines={1}
            >
              {account.issuer}
            </Text>
            {account.favorite && (
              <IconSymbol name="star.fill" size={14} color="#F59E0B" />
            )}
            {account.isDemo && (
              <View style={[styles.demoPill, { backgroundColor: `${colors.primary}15` }]}>
                <Text style={[styles.demoPillText, { color: colors.primary }]}>
                  Ejemplo
                </Text>
              </View>
            )}
          </View>
          <Text
            style={[styles.accountName, { color: colors.muted }]}
            numberOfLines={1}
          >
            {account.accountName}
          </Text>
        </View>

        <IconSymbol name="chevron.right" size={18} color={colors.muted} />
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.codeRow}>
        <Pressable
          onPress={handleCopyCode}
          style={({ pressed }) => [
            styles.codeTapArea,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text
            style={[
              styles.otpCode,
              {
                color: isHidden
                  ? colors.muted
                  : isUrgent
                    ? colors.error
                    : colors.primary,
                fontSize: account.digits === 8 ? 25 : 30,
              },
            ]}
          >
            {isHidden ? maskedCode : formattedCode}
          </Text>

          <View style={styles.copyHintRow}>
            <IconSymbol
              name={justCopied ? "checkmark" : isHidden ? "eye.fill" : "doc.on.doc"}
              size={13}
              color={justCopied ? colors.success : colors.muted}
            />
            <Text
              style={[
                styles.copyHint,
                { color: justCopied ? colors.success : colors.muted },
              ]}
            >
              {justCopied
                ? "Copiado"
                : isHidden
                  ? "Toca para revelar"
                  : `${account.type.toUpperCase()} · ${account.algorithm}`}
            </Text>
          </View>
        </Pressable>

        {account.type === "totp" && timeInfo ? (
          <CountdownRing
            remainingSeconds={timeInfo.remainingSeconds}
            progress={timeInfo.progress}
            size={44}
            strokeWidth={3.5}
          />
        ) : (
          <Pressable
            onPress={() => {
              if (Platform.OS !== "web") {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
              }
              onIncrementHotp(account.id);
            }}
            style={({ pressed }) => [
              styles.hotpButton,
              {
                backgroundColor: `${colors.primary}15`,
                borderColor: `${colors.primary}40`,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <IconSymbol name="arrow.clockwise" size={16} color={colors.primary} />
            <Text style={[styles.hotpCounter, { color: colors.primary }]}>
              #{account.counter}
            </Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  metaCol: {
    flex: 1,
    minWidth: 0,
  },
  issuerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  issuer: {
    fontSize: 16,
    fontWeight: "700",
    flexShrink: 1,
  },
  demoPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  demoPillText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  accountName: {
    fontSize: 13,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
    opacity: 0.85,
  },
  codeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  codeTapArea: {
    flex: 1,
  },
  otpCode: {
    fontWeight: "800",
    letterSpacing: 2.2,
    fontVariant: ["tabular-nums"],
    fontFamily: Platform.select({
      ios: "Menlo",
      android: "monospace",
      default: "monospace",
    }),
  },
  copyHintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 3,
  },
  copyHint: {
    fontSize: 11,
    fontWeight: "600",
  },
  hotpButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  hotpCounter: {
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
