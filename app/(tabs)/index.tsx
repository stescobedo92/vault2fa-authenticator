import React, { useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ScreenContainer } from "@/components/screen-container";
import { AccountCard } from "@/components/account-card";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useVault } from "@/lib/vault-context";
import type { VaultAccount } from "@/shared/otp";

type FilterMode = "all" | "favorites" | "totp" | "hotp";

export default function AuthenticatorHomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const {
    accounts,
    settings,
    nowMs,
    updateSettings,
    incrementHotpCounter,
    lockVault,
  } = useVault();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2000);
  };

  const filteredAccounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts
      .filter((acc) => {
        if (filter === "favorites" && !acc.favorite) return false;
        if (filter === "totp" && acc.type !== "totp") return false;
        if (filter === "hotp" && acc.type !== "hotp") return false;
        if (!q) return true;
        return (
          acc.issuer.toLowerCase().includes(q) ||
          acc.accountName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.favorite && !b.favorite) return -1;
        if (!a.favorite && b.favorite) return 1;
        return b.createdAt - a.createdAt;
      });
  }, [accounts, query, filter]);

  const hasDemoAccounts = useMemo(
    () => accounts.some((a) => a.isDemo),
    [accounts],
  );

  const handleTogglePrivacy = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    updateSettings({ privacyMode: !settings.privacyMode });
  };

  const handleOpenDetail = (account: VaultAccount) => {
    router.push({ pathname: "/account/[id]", params: { id: account.id } });
  };

  const filterOptions: Array<{ id: FilterMode; label: string }> = [
    { id: "all", label: `Todas (${accounts.length})` },
    { id: "favorites", label: "Favoritas" },
    { id: "totp", label: "TOTP" },
    { id: "hotp", label: "HOTP" },
  ];

  return (
    <ScreenContainer>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.brandRow}>
          <View style={[styles.brandIcon, { backgroundColor: colors.primary }]}>
            <IconSymbol name="lock.shield.fill" size={20} color="#FFFFFF" />
          </View>
          <View>
            <Text style={[styles.brandTitle, { color: colors.foreground }]}>
              Authenticator
            </Text>
            <Text style={[styles.brandSubtitle, { color: colors.muted }]}>
              Vault2FA · RFC 6238 / 4226
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={handleTogglePrivacy}
            accessibilityLabel="Alternar modo de privacidad"
            style={({ pressed }) => [
              styles.iconBtn,
              {
                backgroundColor: settings.privacyMode
                  ? `${colors.primary}20`
                  : colors.background,
                borderColor: settings.privacyMode ? colors.primary : colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <IconSymbol
              name={settings.privacyMode ? "eye.slash.fill" : "eye.fill"}
              size={19}
              color={settings.privacyMode ? colors.primary : colors.muted}
            />
          </Pressable>

          {settings.pinEnabled && (
            <Pressable
              onPress={lockVault}
              accessibilityLabel="Bloquear bóveda"
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <IconSymbol name="lock.fill" size={18} color={colors.muted} />
            </Pressable>
          )}

          <Pressable
            onPress={() => router.push("/add")}
            accessibilityLabel="Agregar cuenta 2FA"
            style={({ pressed }) => [
              styles.addBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <IconSymbol name="plus" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      <View style={styles.controlsWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <IconSymbol name="magnifyingglass" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar emisor o cuenta..."
            placeholderTextColor={colors.muted}
            style={[styles.searchInput, { color: colors.foreground }]}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery("")} style={styles.clearBtn}>
              <IconSymbol name="xmark" size={16} color={colors.muted} />
            </Pressable>
          )}
        </View>

        <View style={styles.filterRow}>
          {filterOptions.map((opt) => {
            const active = filter === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => setFilter(opt.id)}
                style={({ pressed }) => [
                  styles.filterPill,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? "#FFFFFF" : colors.muted },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {hasDemoAccounts && !settings.demoBannerDismissed && (
          <View
            style={[
              styles.demoBanner,
              {
                backgroundColor: `${colors.primary}12`,
                borderColor: `${colors.primary}30`,
              },
            ]}
          >
            <IconSymbol name="info.circle.fill" size={16} color={colors.primary} />
            <Text style={[styles.demoBannerText, { color: colors.foreground }]}>
              Incluye cuentas de ejemplo funcionales. Toca un código para copiarlo o
              pruébalo en la pestaña Validador.
            </Text>
            <Pressable
              onPress={() => updateSettings({ demoBannerDismissed: true })}
              style={styles.dismissBtn}
            >
              <IconSymbol name="xmark" size={15} color={colors.muted} />
            </Pressable>
          </View>
        )}
      </View>

      <FlatList
        data={filteredAccounts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <AccountCard
            account={item}
            nowMs={nowMs}
            privacyMode={settings.privacyMode}
            onPressDetail={handleOpenDetail}
            onCopied={(label) => showToast(`Código copiado · ${label}`)}
            onIncrementHotp={incrementHotpCounter}
          />
        )}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.emptyIcon, { backgroundColor: `${colors.primary}14` }]}>
              <IconSymbol name="qrcode.viewfinder" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              {query ? "Sin coincidencias" : "Tu bóveda está vacía"}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
              {query
                ? "No encontramos cuentas que coincidan con tu búsqueda."
                : "Escanea un código QR otpauth:// o ingresa una clave secreta Base32 para generar códigos 2FA."}
            </Text>
            {!query && (
              <Pressable
                onPress={() => router.push("/add")}
                style={({ pressed }) => [
                  styles.emptyBtn,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <IconSymbol name="plus" size={18} color="#FFFFFF" />
                <Text style={styles.emptyBtnText}>Agregar primera cuenta</Text>
              </Pressable>
            )}
          </View>
        }
      />

      {toast && (
        <View style={[styles.toast, { backgroundColor: colors.foreground }]}>
          <IconSymbol name="checkmark" size={15} color={colors.background} />
          <Text
            style={[styles.toastText, { color: colors.background }]}
            numberOfLines={1}
          >
            {toast}
          </Text>
        </View>
      )}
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
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: 11,
    fontWeight: "600",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  controlsWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 10,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    height: "100%",
  },
  clearBtn: {
    padding: 4,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: "700",
  },
  demoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  demoBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  dismissBtn: {
    padding: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 80,
  },
  emptyCard: {
    marginTop: 24,
    borderRadius: 18,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginBottom: 18,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  toast: {
    position: "absolute",
    bottom: 18,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    maxWidth: "90%",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  toastText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
