import React, { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { ConfirmModal } from "@/components/confirm-modal";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useVault } from "@/lib/vault-context";
import { useThemeContext, type ThemePreference } from "@/lib/theme-provider";

const THEME_OPTIONS: Array<{ id: ThemePreference; label: string }> = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "system", label: "System" },
];

export default function SecuritySettingsScreen() {
  const colors = useColors();
  const { themePreference, setThemePreference } = useThemeContext();
  const {
    accounts,
    settings,
    biometricAvailable,
    biometricLabel,
    updateSettings,
    enablePinLock,
    disablePinLock,
    lockVault,
    exportAsUris,
    importFromUris,
    restoreDemoAccounts,
  } = useVault();

  const [pinDraft, setPinDraft] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [showPinForm, setShowPinForm] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [confirmDisablePin, setConfirmDisablePin] = useState(false);

  const [importText, setImportText] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const notify = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage((c) => (c === msg ? null : c)), 2500);
  };

  const handleSavePin = async () => {
    setPinError(null);
    if (!/^\d{4}$|^\d{6}$/.test(pinDraft)) {
      setPinError("PIN must be exactly 4 or 6 numeric digits.");
      return;
    }
    if (pinDraft !== pinConfirm) {
      setPinError("PIN confirmation does not match.");
      return;
    }
    await enablePinLock(pinDraft);
    setPinDraft("");
    setPinConfirm("");
    setShowPinForm(false);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    notify("Vault PIN lock enabled.");
  };

  const handleExportUris = async () => {
    const exported = exportAsUris();
    if (!exported) {
      notify("No accounts available to export.");
      return;
    }
    await Clipboard.setStringAsync(exported);
    notify(`${accounts.length} otpauth:// URIs copied to clipboard.`);
  };

  const handleImportUris = async () => {
    const res = await importFromUris(importText);
    setImportText("");
    setShowImport(false);
    notify(
      `Import complete: ${res.added} added${res.skipped > 0 ? `, ${res.skipped} skipped` : ""}.`,
    );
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
          Vault Security
        </Text>
        <Text style={[styles.headerSub, { color: colors.muted }]}>
          PIN lock, biometrics, privacy, appearance & portability
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {statusMessage && (
          <View
            style={[
              styles.statusBanner,
              {
                backgroundColor: `${colors.success}16`,
                borderColor: `${colors.success}45`,
              },
            ]}
          >
            <IconSymbol name="checkmark" size={16} color={colors.success} />
            <Text style={[styles.statusText, { color: colors.success }]}>
              {statusMessage}
            </Text>
          </View>
        )}

        {/* Access Protection Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Access Protection
          </Text>

          <View style={styles.rowItem}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                PIN Lock
              </Text>
              <Text style={[styles.rowSub, { color: colors.muted }]}>
                {settings.pinEnabled
                  ? "Enabled — requires your PIN to open the vault."
                  : "Protect your 2FA secrets with a 4- or 6-digit PIN."}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                if (settings.pinEnabled) {
                  setConfirmDisablePin(true);
                } else {
                  setPinError(null);
                  setShowPinForm((v) => !v);
                }
              }}
              style={[
                styles.actionPill,
                {
                  backgroundColor: settings.pinEnabled
                    ? `${colors.error}15`
                    : colors.primary,
                },
              ]}
            >
              <Text
                style={[
                  styles.actionPillText,
                  { color: settings.pinEnabled ? colors.error : "#FFFFFF" },
                ]}
              >
                {settings.pinEnabled ? "Disable" : "Set Up"}
              </Text>
            </Pressable>
          </View>

          {settings.pinEnabled && (
            <View style={styles.pinQuickActions}>
              <Pressable
                onPress={() => {
                  setPinError(null);
                  setShowPinForm((v) => !v);
                }}
                style={[
                  styles.smallBtn,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.smallBtnText, { color: colors.foreground }]}>
                  Change PIN
                </Text>
              </Pressable>
              <Pressable
                onPress={lockVault}
                style={[
                  styles.smallBtn,
                  { backgroundColor: `${colors.primary}15`, borderColor: `${colors.primary}40` },
                ]}
              >
                <IconSymbol name="lock.fill" size={14} color={colors.primary} />
                <Text style={[styles.smallBtnText, { color: colors.primary }]}>
                  Lock Now
                </Text>
              </Pressable>
            </View>
          )}

          {showPinForm && (
            <View
              style={[
                styles.pinForm,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.pinFormTitle, { color: colors.foreground }]}>
                {settings.pinEnabled ? "New PIN (4 or 6 digits)" : "Create Vault PIN"}
              </Text>
              <TextInput
                value={pinDraft}
                onChangeText={setPinDraft}
                placeholder="Enter 4 or 6 digits"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                style={[
                  styles.pinInput,
                  {
                    color: colors.foreground,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              />
              <TextInput
                value={pinConfirm}
                onChangeText={setPinConfirm}
                placeholder="Confirm your PIN"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                style={[
                  styles.pinInput,
                  {
                    color: colors.foreground,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              />
              {pinError && (
                <Text style={[styles.errorText, { color: colors.error }]}>{pinError}</Text>
              )}
              <View style={styles.pinFormBtns}>
                <Pressable
                  onPress={() => {
                    setShowPinForm(false);
                    setPinDraft("");
                    setPinConfirm("");
                  }}
                  style={[
                    styles.smallBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.smallBtnText, { color: colors.foreground }]}>
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSavePin}
                  style={[
                    styles.smallBtn,
                    { backgroundColor: colors.primary, borderColor: colors.primary },
                  ]}
                >
                  <Text style={[styles.smallBtnText, { color: "#FFFFFF" }]}>
                    Save PIN
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.rowItem}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Unlock with {biometricLabel}
              </Text>
              <Text style={[styles.rowSub, { color: colors.muted }]}>
                {Platform.OS === "web"
                  ? "Available when running on iOS or Android with biometric hardware."
                  : !biometricAvailable
                    ? "No enrolled biometrics detected on this device."
                    : !settings.pinEnabled
                      ? "Enable a fallback PIN first to turn on biometric unlock."
                      : `Use ${biometricLabel} for instant vault unlock.`}
              </Text>
            </View>
            <Switch
              value={settings.biometricEnabled}
              disabled={!settings.pinEnabled || !biometricAvailable || Platform.OS === "web"}
              onValueChange={(val) => updateSettings({ biometricEnabled: val })}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.rowItem}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Lock when backgrounded
              </Text>
              <Text style={[styles.rowSub, { color: colors.muted }]}>
                Automatically require unlock whenever you return to the app.
              </Text>
            </View>
            <Switch
              value={settings.lockOnBackground}
              disabled={!settings.pinEnabled}
              onValueChange={(val) => updateSettings({ lockOnBackground: val })}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
        </View>

        {/* Privacy & Appearance Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Privacy & Appearance
          </Text>
          <View style={styles.rowItem}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Privacy Mode (hide codes)
              </Text>
              <Text style={[styles.rowSub, { color: colors.muted }]}>
                Masks codes as "••• •••" in the vault and reveals each code for 5 seconds
                when tapped.
              </Text>
            </View>
            <Switch
              value={settings.privacyMode}
              onValueChange={(val) => updateSettings({ privacyMode: val })}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Text style={[styles.rowTitle, { color: colors.foreground, marginBottom: 8 }]}>
            Theme
          </Text>
          <View style={styles.themeRow}>
            {THEME_OPTIONS.map((opt) => {
              const active = themePreference === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setThemePreference(opt.id)}
                  style={[
                    styles.themePill,
                    {
                      backgroundColor: active ? colors.primary : colors.background,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.themePillText,
                      { color: active ? "#FFFFFF" : colors.foreground },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Portability / Import-Export */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Portability (otpauth:// URIs)
          </Text>
          <Text style={[styles.rowSub, { color: colors.muted, marginBottom: 12 }]}>
            Export your accounts in standard URI format to migrate devices, or bulk-import
            multiple otpauth:// lines at once.
          </Text>

          <View style={styles.portBtns}>
            <Pressable
              onPress={handleExportUris}
              style={({ pressed }) => [
                styles.portBtn,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <IconSymbol name="square.and.arrow.up" size={16} color={colors.primary} />
              <Text style={[styles.portBtnText, { color: colors.foreground }]}>
                Copy URI Backup
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setShowImport((v) => !v)}
              style={({ pressed }) => [
                styles.portBtn,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <IconSymbol name="square.and.arrow.down" size={16} color={colors.primary} />
              <Text style={[styles.portBtnText, { color: colors.foreground }]}>
                Import URIs
              </Text>
            </Pressable>
          </View>

          {showImport && (
            <View style={{ marginTop: 12, gap: 10 }}>
              <TextInput
                value={importText}
                onChangeText={setImportText}
                placeholder="Paste one or more otpauth://totp/... lines"
                placeholderTextColor={colors.muted}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.importArea,
                  {
                    color: colors.foreground,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
              <Pressable
                onPress={handleImportUris}
                disabled={!importText.trim()}
                style={[
                  styles.importConfirmBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: !importText.trim() ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={styles.importConfirmText}>Import Accounts</Text>
              </Pressable>
            </View>
          )}

          <Pressable
            onPress={async () => {
              await restoreDemoAccounts();
              notify("Sample accounts restored.");
            }}
            style={styles.restoreLink}
          >
            <Text style={[styles.restoreLinkText, { color: colors.primary }]}>
              Restore sample accounts
            </Text>
          </Pressable>
        </View>

        <View style={styles.footerInfo}>
          <Text style={[styles.footerText, { color: colors.muted }]}>
            Vault2FA Authenticator · RFC 6238 (TOTP) & RFC 4226 (HOTP)
          </Text>
          <Text style={[styles.footerText, { color: colors.muted }]}>
            All secrets are stored locally in your device's secure storage.
          </Text>
        </View>
      </ScrollView>

      <ConfirmModal
        visible={confirmDisablePin}
        title="Disable PIN lock?"
        message="The vault will open directly without requesting a PIN or biometrics."
        confirmLabel="Disable"
        cancelLabel="Keep Enabled"
        destructive
        onConfirm={async () => {
          setConfirmDisablePin(false);
          await disablePinLock();
          notify("Vault PIN lock disabled.");
        }}
        onCancel={() => setConfirmDisablePin(false)}
      />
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
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 13,
    fontWeight: "700",
    flex: 1,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 12,
  },
  rowItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  rowSub: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 14,
  },
  actionPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  pinQuickActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  smallBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  pinForm: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  pinFormTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  pinInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  errorText: {
    fontSize: 12,
    fontWeight: "600",
  },
  pinFormBtns: {
    flexDirection: "row",
    gap: 10,
  },
  themeRow: {
    flexDirection: "row",
    gap: 8,
  },
  themePill: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  themePillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  portBtns: {
    flexDirection: "row",
    gap: 10,
  },
  portBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
  },
  portBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  importArea: {
    minHeight: 84,
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
    fontSize: 12,
    textAlignVertical: "top",
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  importConfirmBtn: {
    height: 42,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  importConfirmText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  restoreLink: {
    marginTop: 14,
    alignSelf: "flex-start",
  },
  restoreLinkText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  footerInfo: {
    alignItems: "center",
    gap: 4,
    paddingVertical: 10,
  },
  footerText: {
    fontSize: 11,
    textAlign: "center",
  },
});
