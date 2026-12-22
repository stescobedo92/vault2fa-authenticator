import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { ServiceBadge } from "@/components/service-badge";
import { CountdownRing } from "@/components/countdown-ring";
import { QrMatrix } from "@/components/qr-matrix";
import { ConfirmModal } from "@/components/confirm-modal";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useVault } from "@/lib/vault-context";
import {
  buildOtpAuthUri,
  formatOtpCode,
  generateAccountCode,
  generateNextAccountCode,
  getTOTPTimeInfo,
} from "@/shared/otp";
import { ACCENT_SWATCHES } from "@/shared/service-catalog";

export default function AccountDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const router = useRouter();
  const {
    accounts,
    nowMs,
    updateAccount,
    deleteAccount,
    incrementHotpCounter,
  } = useVault();

  const account = useMemo(
    () => accounts.find((a) => a.id === id),
    [accounts, id],
  );

  const [editing, setEditing] = useState(false);
  const [editIssuer, setEditIssuer] = useState(account?.issuer ?? "");
  const [editAccountName, setEditAccountName] = useState(account?.accountName ?? "");
  const [editColor, setEditColor] = useState(account?.accentColor ?? ACCENT_SWATCHES[0]);
  const [showQr, setShowQr] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);

  if (!account) {
    return (
      <ScreenContainer edges={["top", "left", "right", "bottom"]}>
        <View style={styles.missingWrap}>
          <Text style={[styles.missingTitle, { color: colors.foreground }]}>
            Account not found
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backBtnPill, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.backBtnText}>Back to Vault</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  const rawCode = generateAccountCode(account, nowMs);
  const formattedCode = formatOtpCode(rawCode);
  const nextRawCode = generateNextAccountCode(account, nowMs);
  const nextFormatted = formatOtpCode(nextRawCode);
  const timeInfo =
    account.type === "totp" ? getTOTPTimeInfo(account.period, nowMs) : null;
  const otpauthUri = buildOtpAuthUri(account);

  const copyWithFeedback = async (value: string, label: string) => {
    await Clipboard.setStringAsync(value);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setCopiedBanner(label);
    setTimeout(() => setCopiedBanner((c) => (c === label ? null : c)), 1800);
  };

  const handleStartEdit = () => {
    setEditIssuer(account.issuer);
    setEditAccountName(account.accountName);
    setEditColor(account.accentColor ?? ACCENT_SWATCHES[0]);
    setEditing(true);
  };

  const handleSaveEdit = async () => {
    if (!editIssuer.trim()) return;
    await updateAccount(account.id, {
      issuer: editIssuer.trim(),
      accountName: editAccountName.trim() || "user",
      accentColor: editColor,
    });
    setEditing(false);
  };

  const handleConfirmDelete = async () => {
    setConfirmDelete(false);
    await deleteAccount(account.id);
    router.back();
  };

  return (
    <ScreenContainer edges={["top", "left", "right", "bottom"]}>
      {/* Top bar */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <IconSymbol name="chevron.left" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
          Account Detail
        </Text>
        <Pressable
          onPress={() => updateAccount(account.id, { favorite: !account.favorite })}
          style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <IconSymbol
            name={account.favorite ? "star.fill" : "star"}
            size={22}
            color={account.favorite ? "#F59E0B" : colors.muted}
          />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Hero OTP Card */}
        <View
          style={[
            styles.heroCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.identityRow}>
            <ServiceBadge
              issuer={account.issuer}
              accentColor={account.accentColor}
              size={52}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.issuerTitle, { color: colors.foreground }]}>
                {account.issuer}
              </Text>
              <Text style={[styles.accountSub, { color: colors.muted }]}>
                {account.accountName}
              </Text>
            </View>
          </View>

          <Text style={[styles.codeCaption, { color: colors.muted }]}>
            ONE-TIME VERIFICATION CODE
          </Text>

          <Pressable
            onPress={() => copyWithFeedback(rawCode, "OTP code copied")}
            style={({ pressed }) => [
              styles.bigCodeBox,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.bigCode,
                {
                  color:
                    timeInfo && timeInfo.remainingSeconds <= 5
                      ? colors.error
                      : colors.primary,
                  fontSize: account.digits === 8 ? 31 : 38,
                },
              ]}
            >
              {formattedCode}
            </Text>

            {timeInfo ? (
              <CountdownRing
                remainingSeconds={timeInfo.remainingSeconds}
                progress={timeInfo.progress}
                size={54}
                strokeWidth={4.5}
                fontSize={16}
              />
            ) : (
              <Pressable
                onPress={() => incrementHotpCounter(account.id)}
                style={[
                  styles.hotpNextBtn,
                  { backgroundColor: `${colors.primary}18` },
                ]}
              >
                <IconSymbol name="arrow.clockwise" size={18} color={colors.primary} />
                <Text style={[styles.hotpNextText, { color: colors.primary }]}>
                  #{account.counter}
                </Text>
              </Pressable>
            )}
          </Pressable>

          {/* Next code preview */}
          <View
            style={[
              styles.nextCodeRow,
              { backgroundColor: `${colors.primary}0D`, borderColor: `${colors.primary}25` },
            ]}
          >
            <Text style={[styles.nextCodeLabel, { color: colors.muted }]}>
              {account.type === "totp"
                ? `Next code (${timeInfo?.remainingSeconds}s)`
                : `Next counter (#${account.counter + 1})`}
            </Text>
            <Text style={[styles.nextCodeValue, { color: colors.foreground }]}>
              {nextFormatted}
            </Text>
          </View>

          <Pressable
            onPress={() => copyWithFeedback(rawCode, "OTP code copied")}
            style={({ pressed }) => [
              styles.copyPrimaryBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <IconSymbol name="doc.on.doc" size={18} color="#FFFFFF" />
            <Text style={styles.copyPrimaryText}>Copy Code Now</Text>
          </Pressable>
        </View>

        {/* Technical Metadata */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Cryptographic Specification
          </Text>
          <View style={styles.specGrid}>
            <View style={[styles.specCell, { backgroundColor: colors.background }]}>
              <Text style={[styles.specKey, { color: colors.muted }]}>Standard</Text>
              <Text style={[styles.specVal, { color: colors.foreground }]}>
                {account.type === "totp" ? "TOTP (RFC 6238)" : "HOTP (RFC 4226)"}
              </Text>
            </View>
            <View style={[styles.specCell, { backgroundColor: colors.background }]}>
              <Text style={[styles.specKey, { color: colors.muted }]}>HMAC</Text>
              <Text style={[styles.specVal, { color: colors.foreground }]}>
                {account.algorithm}
              </Text>
            </View>
            <View style={[styles.specCell, { backgroundColor: colors.background }]}>
              <Text style={[styles.specKey, { color: colors.muted }]}>Digits</Text>
              <Text style={[styles.specVal, { color: colors.foreground }]}>
                {account.digits}
              </Text>
            </View>
            <View style={[styles.specCell, { backgroundColor: colors.background }]}>
              <Text style={[styles.specKey, { color: colors.muted }]}>
                {account.type === "totp" ? "Period" : "Counter"}
              </Text>
              <Text style={[styles.specVal, { color: colors.foreground }]}>
                {account.type === "totp" ? `${account.period}s` : `#${account.counter}`}
              </Text>
            </View>
          </View>
        </View>

        {/* QR Migration & Secret Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 2 }]}>
                Migration QR & Secret Key
              </Text>
              <Text style={[styles.sectionSub, { color: colors.muted }]}>
                Compatible with Microsoft Authenticator, Google Authenticator, and any RFC 6238 app.
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => setShowQr((v) => !v)}
            style={({ pressed }) => [
              styles.outlineBtn,
              {
                borderColor: colors.primary,
                backgroundColor: `${colors.primary}10`,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <IconSymbol name="qrcode" size={18} color={colors.primary} />
            <Text style={[styles.outlineBtnText, { color: colors.primary }]}>
              {showQr ? "Hide QR Code" : "Show otpauth:// QR Code"}
            </Text>
          </Pressable>

          {showQr && (
            <View style={styles.qrWrap}>
              <QrMatrix value={otpauthUri} size={200} />
              <Pressable
                onPress={() => copyWithFeedback(otpauthUri, "otpauth:// URI copied")}
                style={({ pressed }) => [
                  styles.smallActionBtn,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <IconSymbol name="doc.on.doc" size={15} color={colors.primary} />
                <Text style={[styles.smallActionText, { color: colors.foreground }]}>
                  Copy otpauth:// URI
                </Text>
              </Pressable>
            </View>
          )}

          <View style={[styles.secretRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.specKey, { color: colors.muted }]}>BASE32 SECRET KEY</Text>
              <Text
                style={[styles.secretText, { color: colors.foreground }]}
                selectable={showSecret}
              >
                {showSecret ? account.secret : "•••• •••• •••• •••• ••••"}
              </Text>
            </View>
            <Pressable
              onPress={() => setShowSecret((v) => !v)}
              style={styles.secretIconBtn}
            >
              <IconSymbol
                name={showSecret ? "eye.slash.fill" : "eye.fill"}
                size={18}
                color={colors.muted}
              />
            </Pressable>
            <Pressable
              onPress={() => copyWithFeedback(account.secret, "Base32 key copied")}
              style={styles.secretIconBtn}
            >
              <IconSymbol name="doc.on.doc" size={18} color={colors.primary} />
            </Pressable>
          </View>
        </View>

        {/* Edit Account Section */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 0 }]}>
              Manage Account
            </Text>
            {!editing && (
              <Pressable onPress={handleStartEdit} style={styles.editTrigger}>
                <IconSymbol name="pencil" size={16} color={colors.primary} />
                <Text style={[styles.editTriggerText, { color: colors.primary }]}>
                  Edit
                </Text>
              </Pressable>
            )}
          </View>

          {editing ? (
            <View style={{ marginTop: 12 }}>
              <Text style={[styles.inputLabel, { color: colors.foreground }]}>Issuer</Text>
              <TextInput
                value={editIssuer}
                onChangeText={setEditIssuer}
                style={[
                  styles.input,
                  {
                    color: colors.foreground,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
              <Text style={[styles.inputLabel, { color: colors.foreground }]}>Cuenta</Text>
              <Text style={[styles.inputLabel, { color: colors.foreground }]}>Account</Text>
              <TextInput
                value={editAccountName}
                onChangeText={setEditAccountName}
                autoCapitalize="none"
                style={[
                  styles.input,
                  {
                    color: colors.foreground,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
              <Text style={[styles.inputLabel, { color: colors.foreground }]}>Color</Text>
              <Text style={[styles.inputLabel, { color: colors.foreground }]}>Badge Color</Text>
              <View style={styles.swatchRow}>
                {ACCENT_SWATCHES.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => setEditColor(s)}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: s,
                        borderColor: editColor === s ? colors.foreground : "transparent",
                      },
                    ]}
                  >
                    {editColor === s && <IconSymbol name="checkmark" size={14} color="#FFF" />}
                  </Pressable>
                ))}
              </View>

              <View style={styles.editBtns}>
                <Pressable
                  onPress={() => setEditing(false)}
                  style={[
                    styles.editCancelBtn,
                    { backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.editCancelText, { color: colors.foreground }]}>
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveEdit}
                  style={[styles.editSaveBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.editSaveText}>Save Changes</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => setConfirmDelete(true)}
              style={({ pressed }) => [
                styles.deleteBtn,
                {
                  backgroundColor: `${colors.error}12`,
                  borderColor: `${colors.error}45`,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <IconSymbol name="trash.fill" size={17} color={colors.error} />
              <Text style={[styles.deleteBtnText, { color: colors.error }]}>
                Remove account from this vault
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      {copiedBanner && (
        <View style={[styles.toast, { backgroundColor: colors.foreground }]}>
          <IconSymbol name="checkmark" size={15} color={colors.background} />
          <Text style={[styles.toastText, { color: colors.background }]}>
            {copiedBanner}
          </Text>
        </View>
      )}

      <ConfirmModal
        visible={confirmDelete}
        title="Remove this 2FA account?"
        message={`"${account.issuer} (${account.accountName})" will be removed from Vault2FA. Make sure you have disabled 2FA or saved a backup before continuing.`}
        confirmLabel="Remove"
        cancelLabel="Cancel"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  navBtn: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    flex: 1,
    textAlign: "center",
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 44,
  },
  heroCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  issuerTitle: {
    fontSize: 20,
    fontWeight: "800",
  },
  accountSub: {
    fontSize: 14,
    marginTop: 2,
  },
  codeCaption: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  bigCodeBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  bigCode: {
    fontWeight: "800",
    letterSpacing: 2.5,
    fontVariant: ["tabular-nums"],
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  hotpNextBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  hotpNextText: {
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  nextCodeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  nextCodeLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  nextCodeValue: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 1.5,
    fontVariant: ["tabular-nums"],
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  copyPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
    borderRadius: 13,
  },
  copyPrimaryText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 10,
  },
  sectionSub: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  specGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  specCell: {
    width: "48%",
    borderRadius: 12,
    padding: 11,
  },
  specKey: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: 3,
  },
  specVal: {
    fontSize: 13,
    fontWeight: "700",
  },
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  qrWrap: {
    alignItems: "center",
    gap: 12,
    marginTop: 14,
  },
  smallActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  smallActionText: {
    fontSize: 12,
    fontWeight: "700",
  },
  secretRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
    gap: 6,
  },
  secretText: {
    fontSize: 12,
    fontWeight: "600",
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  secretIconBtn: {
    padding: 6,
  },
  editTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 4,
  },
  editTriggerText: {
    fontSize: 13,
    fontWeight: "700",
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 5,
    marginTop: 8,
  },
  input: {
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  swatchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  editBtns: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  editCancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  editCancelText: {
    fontSize: 13,
    fontWeight: "700",
  },
  editSaveBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  editSaveText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 14,
  },
  deleteBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  missingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 24,
  },
  missingTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  backBtnPill: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  backBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  toast: {
    position: "absolute",
    bottom: 20,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  toastText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
