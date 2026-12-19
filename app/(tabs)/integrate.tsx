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
    title: "Registro (Enrollment) en tu backend",
    detail:
      "Al activar 2FA, tu servidor genera un secreto aleatorio de 160 bits (20 bytes) en Base32, lo guarda cifrado con AES-256 en tu BD (con totpEnabled = false) y devuelve el QR de la URI otpauth://totp/...",
  },
  {
    step: "02",
    title: "Escaneo y confirmación obligatoria",
    detail:
      "El usuario escanea el QR con Vault2FA (o Microsoft/Google Authenticator) e ingresa el primer código de 6 dígitos. Solo si tu backend lo valida, activa totpEnabled = true y genera 8–10 códigos de respaldo de un solo uso.",
  },
  {
    step: "03",
    title: "Validación en cada inicio de sesión",
    detail:
      "Tras validar contraseña (o SSO), solicita el código OTP. Tu backend calcula el TOTP con el secreto almacenado y acepta una ventana de ±1 paso (±30s) para tolerar ligeros desfases de reloj.",
  },
  {
    step: "04",
    title: "Protección anti-replay y límite de intentos",
    detail:
      "Guarda el último timeStep (Math.floor(Date.now()/30000) + delta) usado por el usuario para impedir que un mismo código se reutilice dentro de los 30s, y aplica rate-limiting (máximo 5 intentos cada 15 min).",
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
          Centro de integración 2FA
        </Text>
        <Text style={[styles.headerSub, { color: colors.muted }]}>
          Cómo conectar tus otras apps con Vault2FA sin servidores intermedios
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Standard explanation */}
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
              Estándar universal RFC 6238 (Sin SDK propietario)
            </Text>
          </View>
          <Text style={[styles.highlightBody, { color: colors.foreground }]}>
            Vault2FA no necesita conectarse por red con tus otras aplicaciones. Ambos lados
            calculan el mismo código usando únicamente un secreto compartido (Base32) y la hora
            UTC actual (NTP). Cualquier app que implemente TOTP estándar funcionará al instante
            con Vault2FA, Microsoft Authenticator y Google Authenticator.
          </Text>
        </View>

        {/* Architecture Flow */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Flujo de integración paso a paso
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

        {/* URI Anatomy */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Formato estándar del código QR (otpauth://)
          </Text>
          <View
            style={[
              styles.codeBlock,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.codeText, { color: colors.primary }]} selectable>
              otpauth://totp/MiApp:usuario@dominio.com?secret=JBSWY3DPEHPK3PXP&issuer=MiApp&algorithm=SHA1&digits=6&period=30
            </Text>
          </View>
          <Text style={[styles.uriNote, { color: colors.muted }]}>
            Recomendación de máxima compatibilidad: usa SHA1, 6 dígitos y período de 30 segundos.
          </Text>
        </View>

        {/* Code Snippets by Language */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Código listo para tus otras apps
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

          {/* Install command */}
          <View style={styles.snippetHeader}>
            <Text style={[styles.snippetLabel, { color: colors.muted }]}>
              INSTALACIÓN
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
                {copiedId === "install" ? "Copiado" : "Copiar"}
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

          {/* Enrollment snippet */}
          <View style={styles.snippetHeader}>
            <Text style={[styles.snippetLabel, { color: colors.muted }]}>
              1. GENERAR SECRETO Y QR (ENROLLMENT)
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
                {copiedId === "enroll" ? "Copiado" : "Copiar"}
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

          {/* Verification snippet */}
          <View style={styles.snippetHeader}>
            <Text style={[styles.snippetLabel, { color: colors.muted }]}>
              2. VALIDAR CÓDIGO EN LOGIN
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
                {copiedId === "verify" ? "Copiado" : "Copiar"}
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

        {/* Push vs TOTP note */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Checklist de producción y nota sobre aprobación Push
          </Text>
          <Text style={[styles.checklistItem, { color: colors.muted }]}>
            • Sincroniza el reloj de tu servidor con NTP para evitar rechazos por deriva.
          </Text>
          <Text style={[styles.checklistItem, { color: colors.muted }]}>
            • Cifra el secreto Base32 en reposo (AES-256-GCM) y jamás lo devuelvas en APIs tras el registro.
          </Text>
          <Text style={[styles.checklistItem, { color: colors.muted }]}>
            • Genera 8–10 códigos de recuperación hasheados (bcrypt/Argon2) por si el usuario pierde su móvil.
          </Text>
          <Text style={[styles.checklistItem, { color: colors.muted }]}>
            • ¿Necesitas aprobación con un toque («Aprobar / Rechazar» como Push de Microsoft)? Eso requiere un backend central de desafíos + FCM/APNs además del estándar offline TOTP incluido aquí.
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
