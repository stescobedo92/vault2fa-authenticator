import React, { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useVault } from "@/lib/vault-context";
import {
  formatOtpCode,
  generateHOTP,
  generateRandomSecret,
  generateTOTP,
  isValidBase32,
  normalizeBase32,
  parseOtpAuthUri,
  type OtpAlgorithm,
  type OtpDigits,
  type OtpType,
} from "@/shared/otp";
import { ACCENT_SWATCHES } from "@/shared/service-catalog";

type Mode = "scan" | "manual";

export default function AddAccountScreen() {
  const colors = useColors();
  const router = useRouter();
  const { addAccount, nowMs } = useVault();
  const [permission, requestPermission] = useCameraPermissions();

  const [mode, setMode] = useState<Mode>(Platform.OS === "web" ? "manual" : "scan");
  const [scannedOnce, setScannedOnce] = useState(false);
  const [uriInput, setUriInput] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);

  // Manual form fields
  const [issuer, setIssuer] = useState("");
  const [accountName, setAccountName] = useState("");
  const [secret, setSecret] = useState("");
  const [type, setType] = useState<OtpType>("totp");
  const [algorithm, setAlgorithm] = useState<OtpAlgorithm>("SHA1");
  const [digits, setDigits] = useState<OtpDigits>(6);
  const [periodStr, setPeriodStr] = useState("30");
  const [counterStr, setCounterStr] = useState("0");
  const [accentColor, setAccentColor] = useState<string>(ACCENT_SWATCHES[0]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const secretValid = isValidBase32(secret);

  const livePreviewCode = useMemo(() => {
    if (!secretValid) return null;
    try {
      const period = Math.max(10, Number(periodStr) || 30);
      const counter = Math.max(0, Number(counterStr) || 0);
      const raw =
        type === "hotp"
          ? generateHOTP(secret, counter, { algorithm, digits })
          : generateTOTP(secret, { algorithm, digits, period, timestampMs: nowMs });
      return formatOtpCode(raw);
    } catch {
      return null;
    }
  }, [secretValid, secret, type, algorithm, digits, periodStr, counterStr, nowMs]);

  const applyParsedUri = async (rawUri: string, autoSave = true) => {
    try {
      const parsed = parseOtpAuthUri(rawUri);
      setScanError(null);
      if (autoSave) {
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        await addAccount(parsed);
        router.back();
        return;
      }
      setIssuer(parsed.issuer);
      setAccountName(parsed.accountName);
      setSecret(parsed.secret);
      setType(parsed.type);
      setAlgorithm(parsed.algorithm);
      setDigits(parsed.digits);
      setPeriodStr(String(parsed.period));
      setCounterStr(String(parsed.counter));
      setMode("manual");
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Código QR otpauth inválido.");
      setScannedOnce(false);
    }
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scannedOnce) return;
    setScannedOnce(true);
    applyParsedUri(data, true);
  };

  const handleSaveManual = async () => {
    setFormError(null);
    if (!issuer.trim()) {
      setFormError("Ingresa el nombre del servicio o emisor (ej. Microsoft, Mi App).");
      return;
    }
    if (!secretValid) {
      setFormError("Ingresa una clave secreta Base32 válida (solo letras A-Z y dígitos 2-7).");
      return;
    }
    const period = Math.max(10, Math.min(300, parseInt(periodStr, 10) || 30));
    const counter = Math.max(0, parseInt(counterStr, 10) || 0);

    setSaving(true);
    try {
      await addAccount({
        issuer: issuer.trim(),
        accountName: accountName.trim() || "usuario",
        secret: normalizeBase32(secret),
        type,
        algorithm,
        digits,
        period,
        counter,
        accentColor,
      });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer edges={["top", "left", "right", "bottom"]}>
      {/* Modal Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <IconSymbol name="xmark" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          Agregar cuenta 2FA
        </Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Segmented Mode Control */}
      <View style={styles.segmentWrap}>
        <View
          style={[
            styles.segmentBar,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => {
              setScannedOnce(false);
              setScanError(null);
              setMode("scan");
            }}
            style={[
              styles.segmentBtn,
              mode === "scan" && { backgroundColor: colors.primary },
            ]}
          >
            <IconSymbol
              name="qrcode.viewfinder"
              size={16}
              color={mode === "scan" ? "#FFFFFF" : colors.muted}
            />
            <Text
              style={[
                styles.segmentText,
                { color: mode === "scan" ? "#FFFFFF" : colors.muted },
              ]}
            >
              Escanear QR
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setMode("manual")}
            style={[
              styles.segmentBtn,
              mode === "manual" && { backgroundColor: colors.primary },
            ]}
          >
            <IconSymbol
              name="key.fill"
              size={16}
              color={mode === "manual" ? "#FFFFFF" : colors.muted}
            />
            <Text
              style={[
                styles.segmentText,
                { color: mode === "manual" ? "#FFFFFF" : colors.muted },
              ]}
            >
              Clave manual
            </Text>
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {mode === "scan" ? (
            <View style={styles.scanSection}>
              {Platform.OS === "web" ? (
                <View
                  style={[
                    styles.cameraFallback,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.fallbackIcon, { backgroundColor: `${colors.primary}18` }]}>
                    <IconSymbol name="qrcode.viewfinder" size={34} color={colors.primary} />
                  </View>
                  <Text style={[styles.fallbackTitle, { color: colors.foreground }]}>
                    Escáner QR nativo en dispositivo móvil
                  </Text>
                  <Text style={[styles.fallbackText, { color: colors.muted }]}>
                    En iOS y Android (Expo Go o APK) la cámara escanea códigos QR{" "}
                    otpauth:// automáticamente. En vista web puedes pegar el enlace
                    otpauth:// directamente abajo o cambiar a Clave manual.
                  </Text>
                </View>
              ) : !permission?.granted ? (
                <View
                  style={[
                    styles.cameraFallback,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.fallbackIcon, { backgroundColor: `${colors.primary}18` }]}>
                    <IconSymbol name="qrcode.viewfinder" size={34} color={colors.primary} />
                  </View>
                  <Text style={[styles.fallbackTitle, { color: colors.foreground }]}>
                    Permiso de cámara requerido
                  </Text>
                  <Text style={[styles.fallbackText, { color: colors.muted }]}>
                    Vault2FA necesita acceso a tu cámara para leer el código QR estándar
                    otpauth:// de tus aplicaciones.
                  </Text>
                  <Pressable
                    onPress={requestPermission}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
                    ]}
                  >
                    <Text style={styles.primaryBtnText}>Permitir cámara</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.cameraContainer}>
                  <CameraView
                    style={StyleSheet.absoluteFill}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                    onBarcodeScanned={scannedOnce ? undefined : handleBarcodeScanned}
                  />
                  <View style={styles.reticleOverlay}>
                    <View style={[styles.reticleBox, { borderColor: colors.primary }]} />
                    <Text style={styles.reticleHint}>
                      Apunta al código QR 2FA (otpauth://)
                    </Text>
                  </View>
                </View>
              )}

              {scanError && (
                <View
                  style={[
                    styles.errorBanner,
                    { backgroundColor: `${colors.error}15`, borderColor: colors.error },
                  ]}
                >
                  <Text style={[styles.errorText, { color: colors.error }]}>
                    {scanError}
                  </Text>
                </View>
              )}

              {/* Direct otpauth:// URI paste importer */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                  Importar desde enlace otpauth://
                </Text>
                <Text style={[styles.cardSub, { color: colors.muted }]}>
                  Pega una URI generada por tu servidor o por el Validador 2FA.
                </Text>
                <TextInput
                  value={uriInput}
                  onChangeText={setUriInput}
                  placeholder="otpauth://totp/MiApp:usuario@mail.com?secret=JBSWY3DPEHPK3PXP..."
                  placeholderTextColor={colors.muted}
                  multiline
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.textArea,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />
                <View style={styles.uriBtnRow}>
                  <Pressable
                    onPress={() => applyParsedUri(uriInput, false)}
                    disabled={!uriInput.trim()}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      {
                        borderColor: colors.border,
                        backgroundColor: colors.background,
                        opacity: !uriInput.trim() ? 0.5 : pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>
                      Revisar campos
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => applyParsedUri(uriInput, true)}
                    disabled={!uriInput.trim()}
                    style={({ pressed }) => [
                      styles.primaryBtnFlex,
                      {
                        backgroundColor: colors.primary,
                        opacity: !uriInput.trim() ? 0.5 : pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Text style={styles.primaryBtnText}>Agregar cuenta</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.formSection}>
              {/* Live Code Preview Banner */}
              <View
                style={[
                  styles.previewCard,
                  {
                    backgroundColor: livePreviewCode
                      ? `${colors.primary}12`
                      : colors.surface,
                    borderColor: livePreviewCode ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.previewLabel, { color: colors.muted }]}>
                  VISTA PREVIA DEL CÓDIGO EN VIVO
                </Text>
                <Text
                  style={[
                    styles.previewCode,
                    { color: livePreviewCode ? colors.primary : colors.muted },
                  ]}
                >
                  {livePreviewCode ?? (digits === 8 ? "---- ----" : "--- ---")}
                </Text>
                <Text style={[styles.previewMeta, { color: colors.muted }]}>
                  {type.toUpperCase()} · {algorithm} · {digits} dígitos
                  {type === "totp" ? ` · cada ${periodStr || 30}s` : ` · contador #${counterStr || 0}`}
                </Text>
              </View>

              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                  Servicio / Emisor *
                </Text>
                <TextInput
                  value={issuer}
                  onChangeText={setIssuer}
                  placeholder="Ej. Microsoft, GitHub, Mi App"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />

                <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                  Cuenta o correo
                </Text>
                <TextInput
                  value={accountName}
                  onChangeText={setAccountName}
                  placeholder="Ej. sergio@empresa.com"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />

                <View style={styles.secretHeaderRow}>
                  <Text style={[styles.fieldLabel, { color: colors.foreground, marginBottom: 0 }]}>
                    Clave secreta (Base32) *
                  </Text>
                  <Pressable
                    onPress={() => setSecret(generateRandomSecret(20))}
                    style={({ pressed }) => [{ opacity: pressed ? 0.65 : 1 }]}
                  >
                    <Text style={[styles.genLink, { color: colors.primary }]}>
                      Generar aleatoria
                    </Text>
                  </Pressable>
                </View>
                <TextInput
                  value={secret}
                  onChangeText={setSecret}
                  placeholder="JBSW Y3DP EHPK 3PXP"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={[
                    styles.input,
                    styles.monoInput,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.background,
                      borderColor:
                        secret.length > 0 && !secretValid ? colors.error : colors.border,
                    },
                  ]}
                />

                {/* Accent color picker */}
                <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                  Color de insignia
                </Text>
                <View style={styles.swatchRow}>
                  {ACCENT_SWATCHES.map((swatch) => {
                    const selected = accentColor === swatch;
                    return (
                      <Pressable
                        key={swatch}
                        onPress={() => setAccentColor(swatch)}
                        style={[
                          styles.swatch,
                          {
                            backgroundColor: swatch,
                            borderColor: selected ? colors.foreground : "transparent",
                          },
                        ]}
                      >
                        {selected && <IconSymbol name="checkmark" size={14} color="#FFFFFF" />}
                      </Pressable>
                    );
                  })}
                </View>

                {/* Advanced RFC Parameters Toggle */}
                <Pressable
                  onPress={() => setShowAdvanced((v) => !v)}
                  style={styles.advancedToggle}
                >
                  <Text style={[styles.advancedToggleText, { color: colors.primary }]}>
                    {showAdvanced
                      ? "Ocultar parámetros RFC avanzados"
                      : "Parámetros avanzados (TOTP/HOTP, SHA-256/512, 8 dígitos)"}
                  </Text>
                </Pressable>

                {showAdvanced && (
                  <View style={styles.advancedBox}>
                    <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                      Tipo de generador
                    </Text>
                    <View style={styles.chipRow}>
                      {(["totp", "hotp"] as OtpType[]).map((t) => (
                        <Pressable
                          key={t}
                          onPress={() => setType(t)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: type === t ? colors.primary : colors.background,
                              borderColor: type === t ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: type === t ? "#FFFFFF" : colors.foreground },
                            ]}
                          >
                            {t === "totp" ? "TOTP (Tiempo)" : "HOTP (Contador)"}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                      Algoritmo HMAC
                    </Text>
                    <View style={styles.chipRow}>
                      {(["SHA1", "SHA256", "SHA512"] as OtpAlgorithm[]).map((alg) => (
                        <Pressable
                          key={alg}
                          onPress={() => setAlgorithm(alg)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor:
                                algorithm === alg ? colors.primary : colors.background,
                              borderColor:
                                algorithm === alg ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: algorithm === alg ? "#FFFFFF" : colors.foreground },
                            ]}
                          >
                            {alg}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                      Longitud del código
                    </Text>
                    <View style={styles.chipRow}>
                      {([6, 8] as OtpDigits[]).map((d) => (
                        <Pressable
                          key={d}
                          onPress={() => setDigits(d)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor:
                                digits === d ? colors.primary : colors.background,
                              borderColor: digits === d ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: digits === d ? "#FFFFFF" : colors.foreground },
                            ]}
                          >
                            {d} dígitos
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    {type === "totp" ? (
                      <>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                          Período (segundos)
                        </Text>
                        <TextInput
                          value={periodStr}
                          onChangeText={setPeriodStr}
                          keyboardType="number-pad"
                          placeholder="30"
                          placeholderTextColor={colors.muted}
                          style={[
                            styles.input,
                            {
                              color: colors.foreground,
                              backgroundColor: colors.background,
                              borderColor: colors.border,
                            },
                          ]}
                        />
                      </>
                    ) : (
                      <>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                          Contador inicial HOTP
                        </Text>
                        <TextInput
                          value={counterStr}
                          onChangeText={setCounterStr}
                          keyboardType="number-pad"
                          placeholder="0"
                          placeholderTextColor={colors.muted}
                          style={[
                            styles.input,
                            {
                              color: colors.foreground,
                              backgroundColor: colors.background,
                              borderColor: colors.border,
                            },
                          ]}
                        />
                      </>
                    )}
                  </View>
                )}

                {formError && (
                  <Text style={[styles.formError, { color: colors.error }]}>
                    {formError}
                  </Text>
                )}

                <Pressable
                  onPress={handleSaveManual}
                  disabled={saving}
                  style={({ pressed }) => [
                    styles.saveBtn,
                    {
                      backgroundColor: colors.primary,
                      opacity: saving ? 0.6 : pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <IconSymbol name="checkmark" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>
                    {saving ? "Guardando..." : "Guardar en la bóveda"}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  segmentWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  segmentBar: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 38,
    borderRadius: 9,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "700",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  scanSection: {
    gap: 14,
  },
  cameraContainer: {
    height: 290,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#000",
    position: "relative",
  },
  reticleOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  reticleBox: {
    width: 190,
    height: 190,
    borderWidth: 3,
    borderRadius: 20,
    backgroundColor: "transparent",
  },
  reticleHint: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  cameraFallback: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 22,
    alignItems: "center",
    gap: 10,
  },
  fallbackIcon: {
    width: 62,
    height: 62,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  fallbackText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  errorBanner: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 12,
    marginBottom: 10,
  },
  textArea: {
    minHeight: 74,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    fontSize: 12,
    textAlignVertical: "top",
    marginBottom: 12,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  uriBtnRow: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  primaryBtn: {
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  primaryBtnFlex: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  formSection: {
    gap: 14,
  },
  previewCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  previewLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 4,
  },
  previewCode: {
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: 3,
    fontVariant: ["tabular-nums"],
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  previewMeta: {
    fontSize: 11,
    marginTop: 4,
    fontWeight: "600",
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
    marginTop: 10,
  },
  secretHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    marginBottom: 6,
  },
  genLink: {
    fontSize: 12,
    fontWeight: "700",
  },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  monoInput: {
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
    letterSpacing: 1,
  },
  swatchRow: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap",
    marginTop: 2,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  advancedToggle: {
    paddingVertical: 12,
    marginTop: 4,
  },
  advancedToggleText: {
    fontSize: 13,
    fontWeight: "700",
  },
  advancedBox: {
    paddingBottom: 6,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  formError: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 12,
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 14,
    marginTop: 16,
  },
});
