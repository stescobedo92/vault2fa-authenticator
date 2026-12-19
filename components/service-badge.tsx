import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { resolveServiceBrand } from "@/shared/service-catalog";

interface ServiceBadgeProps {
  issuer: string;
  accentColor?: string;
  size?: number;
}

export function ServiceBadge({ issuer, accentColor, size = 44 }: ServiceBadgeProps) {
  const brand = resolveServiceBrand(issuer, accentColor);
  const fontSize = brand.short.length >= 3 ? Math.round(size * 0.28) : Math.round(size * 0.36);

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          backgroundColor: brand.color,
        },
      ]}
    >
      <Text style={[styles.text, { fontSize }]} numberOfLines={1}>
        {brand.short}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  text: {
    color: "#FFFFFF",
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});
