import React, { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import {
  INTEGRATION_SNIPPETS,
  type IntegrationLang,
} from "@/shared/service-catalog";

const LANG_ORDER: IntegrationLang[] = ["nodejs", "python", "go", "php"];

const FLOW_STEPS = [
  {
    step: "01",
    title: "Backend Enrollment",
    detail:
      "When a user enables 2FA, your server generates a random 160-bit (20-byte) Base32 secret, stores it encrypted with AES-256 in your DB (totpEnabled = false), and returns a QR code for the otpauth://totp/... URI.",
  },
  {
    step: "02",
    title: "QR Scan & Mandatory Confirmation",
    detail:
      "The user scans the QR with Vault2FA (or Microsoft/Google Authenticator) and submits their first 6-digit code. Only after verifying it should you set totpEnabled = true and issue 8–10 single-use backup codes.",
  },
  {
    step: "03",
    title: "Login Verification",
    detail:
      "After validating the primary credential (password or SSO), prompt for the OTP code. Your backend verifies it against the stored secret using a ±1 step (±30s) tolerance window for clock drift.",
  },
  {
    step: "04",
    title: "Anti-Replay & Rate Limiting",
    detail:
      "Store the last accepted timeStep (Math.floor(Date.now()/30000) + delta) per user so the same code cannot be replayed within 30s, and apply rate limiting (max 5 failed attempts per 15 min).",
  },
];

export default function IntegrateScreen() {
  const colors = useColors();
  const [lang, setLang] = useState<IntegrationLang>("nodejs");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const snippet = INTEGRATION_SNIPPETS[lang];

  const handleCopy = async (id: string, text: string) => {
    await Clipboard.setStringAsync(text);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1600);
  };

  return (
    <ScreenContainer>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          2FA Integration Center
        </Text>
        <Text style={[styles.headerSub, { color: colors.muted }]}>
          Connect your other apps with Vault2FA — no intermediary server required
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View
          style={[
            styles.highlightCard,
            {
              backgroundColor: `${colors.primary}12`,
              borderColor: `${colors.primary}35`,
            },
          ]}
        >
          <View style={styles.highlightHeader}>
            <IconSymbol name="lock.shield.fill" size={20} color={colors.primary} />
            <Text style={[styles.highlightTitle, { color: colors.foreground }]}>
              Universal RFC 6238 Standard (Zero Proprietary SDK)
            </Text>
          </View>
          <Text style={[styles.highlightBody, { color: colors.foreground }]}>
            Vault2FA does not need a network connection to your other applications. Both sides
            compute the exact same code using only a shared Base32 secret and UTC time (NTP).
            Any backend implementing standard TOTP works instantly with Vault2FA, Microsoft
            Authenticator, and Google Authenticator.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Step-by-Step Integration Flow
          </Text>
          <View style={styles.stepsList}>
            {FLOW_STEPS.map((item) => (
              <View key={item.step} style={styles.stepRow}>
                <View style={[styles.stepBadge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.stepBadgeText}>{item.step}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stepTitle, { color: colors.foreground }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.stepDetail, { color: colors.muted }]}>
                    {item.detail}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Standard QR Provisioning Format (otpauth://)
          </Text>
          <View
            style={[
              styles.codeBlock,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.codeText, { color: colors.primary }]} selectable>
              otpauth://totp/MyApp:user@example.com?secret=JBSWY3DPEHPK3PXP&issuer=MyApp&algorithm=SHA1&digits=6&period=30
            </Text>
          </View>
          <Text style={[styles.uriNote, { color: colors.muted }]}>
            Recommended defaults for maximum compatibility: SHA1, 6 digits, and 30-second period.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Ready-to-Copy Backend Snippets
          </Text>

          <View style={styles.langTabs}>
            {LANG_ORDER.map((id) => {
              const active = lang === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setLang(id)}
                  style={[
                    styles.langPill,
                    {
                      backgroundColor: active ? colors.primary : colors.background,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.langPillText,
                      { color: active ? "#FFFFFF" : colors.foreground },
                    ]}
                  >
                    {INTEGRATION_SNIPPETS[id].name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.snippetHeader}>
            <Text style={[styles.snippetLabel, { color: colors.muted }]}>
              INSTALLATION
            </Text>
            <Pressable
              onPress={() => handleCopy("install", snippet.packageInstall)}
              style={styles.copyChip}
            >
              <IconSymbol
                name={copiedId === "install" ? "checkmark" : "doc.on.doc"}
                size={13}
                color={copiedId === "install" ? colors.success : colors.primary}
              />
              <Text
                style={[
                  styles.copyChipText,
                  { color: copiedId === "install" ? colors.success : colors.primary },
                ]}
              >
                {copiedId === "install" ? "Copied" : "Copy"}
              </Text>
            </Pressable>
          </View>
          <View
            style={[
              styles.codeBlock,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.codeText, { color: colors.foreground }]} selectable>
              {snippet.packageInstall}
            </Text>
          </View>

          <View style={styles.snippetHeader}>
            <Text style={[styles.snippetLabel, { color: colors.muted }]}>
              1. GENERATE SECRET & QR (ENROLLMENT)
            </Text>
            <Pressable
              onPress={() => handleCopy("enroll", snippet.enrollCode)}
              style={styles.copyChip}
            >
              <IconSymbol
                name={copiedId === "enroll" ? "checkmark" : "doc.on.doc"}
                size={13}
                color={copiedId === "enroll" ? colors.success : colors.primary}
              />
              <Text
                style={[
                  styles.copyChipText,
                  { color: copiedId === "enroll" ? colors.success : colors.primary },
                ]}
              >
                {copiedId === "enroll" ? "Copied" : "Copy"}
              </Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            style={[
              styles.codeBlock,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.codeText, { color: colors.foreground }]} selectable>
              {snippet.enrollCode}
            </Text>
          </ScrollView>

          <View style={styles.snippetHeader}>
            <Text style={[styles.snippetLabel, { color: colors.muted }]}>
              2. VERIFY CODE ON LOGIN
            </Text>
            <Pressable
              onPress={() => handleCopy("verify", snippet.verifyCode)}
              style={styles.copyChip}
            >
              <IconSymbol
                name={copiedId === "verify" ? "checkmark" : "doc.on.doc"}
                size={13}
                color={copiedId === "verify" ? colors.success : colors.primary}
              />
              <Text
                style={[
                  styles.copyChipText,
                  { color: copiedId === "verify" ? colors.success : colors.primary },
                ]}
              >
                {copiedId === "verify" ? "Copied" : "Copy"}
              </Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            style={[
              styles.codeBlock,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.codeText, { color: colors.foreground }]} selectable>
              {snippet.verifyCode}
            </Text>
          </ScrollView>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Production Checklist & Push Approval Note
          </Text>
          <Text style={[styles.checklistItem, { color: colors.muted }]}>
            • Keep your server clock synced via NTP to avoid TOTP clock-drift rejections.
          </Text>
          <Text style={[styles.checklistItem, { color: colors.muted }]}>
            • Encrypt Base32 secrets at rest (AES-256-GCM) and never return them in APIs after enrollment.
          </Text>
          <Text style={[styles.checklistItem, { color: colors.muted }]}>
            • Issue 8–10 hashed recovery codes (bcrypt/Argon2) in case a user loses their phone.
          </Text>
          <Text style={[styles.checklistItem, { color: colors.muted }]}>
            • Need one-tap Push Approval ("Approve / Deny" like Microsoft Push)? That requires a central challenge backend + FCM/APNs in addition to the offline TOTP standard built here.
          </Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: "800",
  },
  headerSub: {
    fontSize: 12,
    marginTop: 2,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  highlightCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 8,
  },
  highlightHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  highlightTitle: {
    fontSize: 14,
    fontWeight: "800",
    flex: 1,
  },
  highlightBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 10,
  },
  stepsList: {
    gap: 14,
  },
  stepRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  stepBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 3,
  },
  stepDetail: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  langTabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  langPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  langPillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  snippetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    marginBottom: 6,
  },
  snippetLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  copyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  copyChipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  codeBlock: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  codeText: {
    fontSize: 11.5,
    lineHeight: 17,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  uriNote: {
    fontSize: 11.5,
    marginTop: 8,
  },
  checklistItem: {
    fontSize: 12.5,
    lineHeight: 19,
    marginBottom: 6,
  },
});
