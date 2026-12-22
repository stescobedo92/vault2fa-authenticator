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
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { QrMatrix } from "@/components/qr-matrix";
import { CountdownRing } from "@/components/countdown-ring";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useVault } from "@/lib/vault-context";
import { trpc } from "@/lib/trpc";
import {
  buildOtpAuthUri,
  formatOtpCode,
  generateAccountCode,
  generateRandomSecret,
  generateTOTP,
  getTOTPTimeInfo,
  verifyHOTP,
  verifyTOTP,
  type VaultAccount,
} from "@/shared/otp";

interface ValidationOutcome {
  valid: boolean;
  delta: number | null;
  matchedStep: number | null;
  currentStep: number;
  message: string;
  source: "server" | "local";
}

export default function ValidatorScreen() {
  const colors = useColors();
  const { accounts, nowMs, addAccount } = useVault();

  const [selectedSource, setSelectedSource] = useState<string>("sandbox");
  const [sandboxSecret, setSandboxSecret] = useState<string>(() => generateRandomSecret(20));
  const [sandboxIssuer, setSandboxIssuer] = useState("Mi App Prueba");
  const [sandboxAccount, setSandboxAccount] = useState("dev@miapp.com");
  const [windowTolerance, setWindowTolerance] = useState<number>(1);
  const [codeInput, setCodeInput] = useState("");
  const [outcome, setOutcome] = useState<ValidationOutcome | null>(null);
  const [enrolledNotice, setEnrolledNotice] = useState<string | null>(null);

  const verifyMutation = trpc.totp.verify.useMutation();
  const generateDemoMutation = trpc.totp.generateDemoSecret.useMutation();

  const activeAccount: VaultAccount = useMemo(() => {
    const found = accounts.find((a) => a.id === selectedSource);
    if (found) return found;
    return {
      id: "sandbox",
      issuer: sandboxIssuer,
      accountName: sandboxAccount,
      secret: sandboxSecret,
      type: "totp",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      counter: 0,
      createdAt: 0,
    };
  }, [accounts, selectedSource, sandboxIssuer, sandboxAccount, sandboxSecret]);

  const timeInfo = getTOTPTimeInfo(activeAccount.period, nowMs);
  const activeUri = buildOtpAuthUri(activeAccount);

  const windowSteps = useMemo(() => {
    if (activeAccount.type !== "totp") return null;
    const periodMs = activeAccount.period * 1000;
    return [-1, 0, 1].map((delta) => ({
      delta,
      label: delta === -1 ? "Anterior (-1)" : delta === 0 ? "Actual (0)" : "Siguiente (+1)",
      code: formatOtpCode(
        generateTOTP(activeAccount.secret, {
          algorithm: activeAccount.algorithm,
          digits: activeAccount.digits,
          period: activeAccount.period,
          timestampMs: nowMs + delta * periodMs,
        }),
      ),
    }));
  }, [activeAccount, nowMs]);

  const handleGenerateNewSecret = async () => {
    setOutcome(null);
    setEnrolledNotice(null);
    setSelectedSource("sandbox");
    try {
      const serverSecret = await generateDemoMutation.mutateAsync({
        issuer: sandboxIssuer || "Mi App Prueba",
        accountName: sandboxAccount || "dev@miapp.com",
        algorithm: "SHA1",
        digits: 6,
        period: 30,
      });
      setSandboxSecret(serverSecret.secret);
    } catch {
      setSandboxSecret(generateRandomSecret(20));
    }
  };

  const handleEnrollSandboxToVault = async () => {
    const created = await addAccount({
      issuer: sandboxIssuer.trim() || "Mi App Prueba",
      accountName: sandboxAccount.trim() || "dev@miapp.com",
      secret: sandboxSecret,
      type: "totp",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      counter: 0,
      accentColor: "#0F766E",
    });
    setSelectedSource(created.id);
    setEnrolledNotice("Cuenta vinculada a tu bóveda. Ahora valida su código abajo.");
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  };

  const handleAutofillCurrent = () => {
    const code = generateAccountCode(activeAccount, nowMs);
    setCodeInput(code);
    setOutcome(null);
  };

  const handleVerify = async () => {
    if (!codeInput.trim()) return;
    try {
      const res = await verifyMutation.mutateAsync({
        secret: activeAccount.secret,
        code: codeInput,
        type: activeAccount.type,
        algorithm: activeAccount.algorithm,
        digits: activeAccount.digits,
        period: activeAccount.period,
        window: windowTolerance,
        counter: activeAccount.counter,
      });
      setOutcome({
        valid: res.valid,
        delta: res.delta,
        matchedStep: res.matchedStep,
        currentStep: res.currentStep,
        message: res.message,
        source: "server",
      });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(
          res.valid
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Error,
        ).catch(() => {});
      }
    } catch {
      // Offline fallback using identical shared RFC 6238/4226 engine
      if (activeAccount.type === "hotp") {
        const local = verifyHOTP(activeAccount.secret, codeInput, activeAccount.counter, {
          algorithm: activeAccount.algorithm,
          digits: activeAccount.digits,
        });
        setOutcome({
          valid: local.valid,
          delta: local.delta,
          matchedStep:
            local.valid && local.delta !== null
              ? activeAccount.counter + local.delta
              : null,
          currentStep: activeAccount.counter,
          message: local.valid
            ? "Verificado localmente (modo sin conexión)."
            : "Código HOTP inválido.",
          source: "local",
        });
      } else {
        const local = verifyTOTP(activeAccount.secret, codeInput, {
          algorithm: activeAccount.algorithm,
          digits: activeAccount.digits,
          period: activeAccount.period,
          window: windowTolerance,
        });
        setOutcome({
          valid: local.valid,
          delta: local.delta,
          matchedStep: local.matchedStep,
          currentStep: local.currentStep,
          message: local.valid
            ? `Verificado localmente (Δ ${local.delta}).`
            : "Código TOTP inválido o expirado.",
          source: "local",
        });
      }
    }
  };

  return (
    <ScreenContainer>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            Validador 2FA
          </Text>
          <Text style={[styles.headerSub, { color: colors.muted }]}>
            Simulador de verificación en servidor (RFC 6238)
          </Text>
        </View>
        {activeAccount.type === "totp" && (
          <CountdownRing
            remainingSeconds={timeInfo.remainingSeconds}
            progress={timeInfo.progress}
            size={40}
            strokeWidth={3.5}
            fontSize={12}
          />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Source Selector */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            1. Selecciona una cuenta o secreto de prueba
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sourceChips}
          >
            <Pressable
              onPress={() => {
                setSelectedSource("sandbox");
                setOutcome(null);
              }}
              style={[
                styles.sourceChip,
                {
                  backgroundColor:
                    selectedSource === "sandbox" ? colors.primary : colors.background,
                  borderColor:
                    selectedSource === "sandbox" ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.sourceChipText,
                  {
                    color:
                      selectedSource === "sandbox" ? "#FFFFFF" : colors.foreground,
                  },
                ]}
              >
                Secreto de prueba nuevo
              </Text>
            </Pressable>
            {accounts.map((acc) => {
              const active = selectedSource === acc.id;
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => {
                    setSelectedSource(acc.id);
                    setOutcome(null);
                    setEnrolledNotice(null);
                  }}
                  style={[
                    styles.sourceChip,
                    {
                      backgroundColor: active ? colors.primary : colors.background,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.sourceChipText,
                      { color: active ? "#FFFFFF" : colors.foreground },
                    ]}
                  >
                    {acc.issuer}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {selectedSource === "sandbox" && (
            <View style={styles.sandboxPanel}>
              <View style={styles.qrCenter}>
                <QrMatrix value={activeUri} size={172} />
              </View>
              <View style={styles.sandboxInputRow}>
                <TextInput
                  value={sandboxIssuer}
                  onChangeText={setSandboxIssuer}
                  placeholder="Emisor"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.miniInput,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />
                <TextInput
                  value={sandboxAccount}
                  onChangeText={setSandboxAccount}
                  placeholder="Cuenta"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  style={[
                    styles.miniInput,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              <Pressable
                onPress={() => Clipboard.setStringAsync(sandboxSecret)}
                style={[
                  styles.secretPill,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.secretLabel, { color: colors.muted }]}>
                  SECRETO BASE32 (TOCA PARA COPIAR)
                </Text>
                <Text style={[styles.secretVal, { color: colors.foreground }]}>
                  {sandboxSecret}
                </Text>
              </Pressable>

              <View style={styles.sandboxActions}>
                <Pressable
                  onPress={handleGenerateNewSecret}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <IconSymbol name="arrow.clockwise" size={16} color={colors.foreground} />
                  <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>
                    Nuevo secreto
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleEnrollSandboxToVault}
                  style={({ pressed }) => [
                    styles.primaryBtnFlex,
                    { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <IconSymbol name="plus" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Añadir a mi bóveda</Text>
                </Pressable>
              </View>
            </View>
          )}

          {enrolledNotice && (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: `${colors.success}15`,
                  borderColor: `${colors.success}45`,
                },
              ]}
            >
              <Text style={[styles.noticeText, { color: colors.success }]}>
                {enrolledNotice}
              </Text>
            </View>
          )}
        </View>

        {/* Server Verification Simulator */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            2. Simular validación en tu backend
          </Text>
          <Text style={[styles.sectionSub, { color: colors.muted }]}>
            Comprueba un código contra{" "}
            <Text style={{ fontWeight: "700", color: colors.foreground }}>
              {activeAccount.issuer}
            </Text>{" "}
            usando el endpoint real del servidor (/api/trpc/totp.verify).
          </Text>

          <View style={styles.inputRow}>
            <TextInput
              value={codeInput}
              onChangeText={(t) => {
                setCodeInput(t);
                setOutcome(null);
              }}
              placeholder={activeAccount.digits === 8 ? "0000 0000" : "000 000"}
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              maxLength={10}
              style={[
                styles.codeInput,
                {
                  color: colors.foreground,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            />
            <Pressable
              onPress={handleAutofillCurrent}
              style={({ pressed }) => [
                styles.fillBtn,
                {
                  backgroundColor: `${colors.primary}15`,
                  borderColor: `${colors.primary}35`,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[styles.fillBtnText, { color: colors.primary }]}>
                Usar actual
              </Text>
            </Pressable>
          </View>

          {activeAccount.type === "totp" && (
            <>
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                Ventana de tolerancia temporal (desfase de reloj)
              </Text>
              <View style={styles.windowRow}>
                {[
                  { val: 0, label: "±0 (Estricto)" },
                  { val: 1, label: "±1 (±30s Rec.)" },
                  { val: 2, label: "±2 (±60s)" },
                ].map((opt) => {
                  const active = windowTolerance === opt.val;
                  return (
                    <Pressable
                      key={opt.val}
                      onPress={() => setWindowTolerance(opt.val)}
                      style={[
                        styles.windowPill,
                        {
                          backgroundColor: active ? colors.primary : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.windowPillText,
                          { color: active ? "#FFFFFF" : colors.foreground },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <Pressable
            onPress={handleVerify}
            disabled={verifyMutation.isPending || !codeInput.trim()}
            style={({ pressed }) => [
              styles.verifyBtn,
              {
                backgroundColor: colors.primary,
                opacity:
                  verifyMutation.isPending || !codeInput.trim()
                    ? 0.55
                    : pressed
                      ? 0.85
                      : 1,
              },
            ]}
          >
            <IconSymbol name="checkmark.shield.fill" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>
              {verifyMutation.isPending ? "Validando en servidor..." : "Validar código 2FA"}
            </Text>
          </Pressable>

          {outcome && (
            <View
              style={[
                styles.outcomeBox,
                {
                  backgroundColor: outcome.valid
                    ? `${colors.success}14`
                    : `${colors.error}14`,
                  borderColor: outcome.valid ? colors.success : colors.error,
                },
              ]}
            >
              <View style={styles.outcomeHeader}>
                <IconSymbol
                  name={outcome.valid ? "checkmark.shield.fill" : "exclamationmark.triangle.fill"}
                  size={20}
                  color={outcome.valid ? colors.success : colors.error}
                />
                <Text
                  style={[
                    styles.outcomeTitle,
                    { color: outcome.valid ? colors.success : colors.error },
                  ]}
                >
                  {outcome.valid ? "Acceso concedido (2FA válido)" : "Acceso denegado"}
                </Text>
              </View>
              <Text style={[styles.outcomeMsg, { color: colors.foreground }]}>
                {outcome.message}
              </Text>
              <Text style={[styles.outcomeMeta, { color: colors.muted }]}>
                Origen: {outcome.source === "server" ? "Backend API (tRPC)" : "Motor local"} ·
                TimeStep actual: {outcome.currentStep}
                {outcome.matchedStep !== null ? ` · Coincidencia: ${outcome.matchedStep}` : ""}
              </Text>
            </View>
          )}
        </View>

        {/* Visual Time-Step Window Breakdown */}
        {windowSteps && (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              3. Ventana de códigos aceptados en tiempo real
            </Text>
            <Text style={[styles.sectionSub, { color: colors.muted }]}>
              Con tolerancia ±1, tu servidor acepta el paso anterior, el actual y el siguiente
              para absorver pequeños desfases de reloj entre el teléfono y el servidor.
            </Text>
            <View style={styles.stepsGrid}>
              {windowSteps.map((s) => {
                const isCurrent = s.delta === 0;
                const accepted = Math.abs(s.delta) <= windowTolerance;
                return (
                  <Pressable
                    key={s.delta}
                    onPress={() => {
                      setCodeInput(s.code.replace(/\s+/g, ""));
                      setOutcome(null);
                    }}
                    style={[
                      styles.stepCard,
                      {
                        backgroundColor: isCurrent
                          ? `${colors.primary}15`
                          : colors.background,
                        borderColor: isCurrent
                          ? colors.primary
                          : accepted
                            ? colors.border
                            : `${colors.error}40`,
                        opacity: accepted ? 1 : 0.55,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.stepLabel,
                        { color: isCurrent ? colors.primary : colors.muted },
                      ]}
                    >
                      {s.label}
                    </Text>
                    <Text style={[styles.stepCode, { color: colors.foreground }]}>
                      {s.code}
                    </Text>
                    <Text
                      style={[
                        styles.stepStatus,
                        { color: accepted ? colors.success : colors.error },
                      ]}
                    >
                      {accepted ? "Aceptado" : "Rechazado"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
    marginTop: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 8,
  },
  sectionSub: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  sourceChips: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  sourceChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  sourceChipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sandboxPanel: {
    marginTop: 14,
    gap: 10,
  },
  qrCenter: {
    alignItems: "center",
  },
  sandboxInputRow: {
    flexDirection: "row",
    gap: 8,
  },
  miniInput: {
    flex: 1,
    minWidth: 0,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  secretPill: {
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
  },
  secretLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  secretVal: {
    fontSize: 12,
    fontWeight: "700",
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  sandboxActions: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  primaryBtnFlex: {
    flex: 1.2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 42,
    borderRadius: 11,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  noticeBox: {
    marginTop: 12,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  noticeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  inputRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  codeInput: {
    flex: 1,
    minWidth: 0,
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 2,
    fontVariant: ["tabular-nums"],
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  fillBtn: {
    height: 50,
    paddingHorizontal: 12,
    flexShrink: 0,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fillBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 14,
    marginBottom: 8,
  },
  windowRow: {
    flexDirection: "row",
    gap: 8,
  },
  windowPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  windowPillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  verifyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
    borderRadius: 12,
    marginTop: 14,
  },
  outcomeBox: {
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    padding: 13,
    gap: 5,
  },
  outcomeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  outcomeTitle: {
    fontSize: 14,
    fontWeight: "800",
  },
  outcomeMsg: {
    fontSize: 13,
    lineHeight: 18,
  },
  outcomeMeta: {
    fontSize: 11,
    fontVariant: ["tabular-nums"],
  },
  stepsGrid: {
    flexDirection: "row",
    gap: 8,
  },
  stepCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    gap: 4,
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: "700",
  },
  stepCode: {
    fontSize: 14,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  stepStatus: {
    fontSize: 10,
    fontWeight: "700",
  },
});
