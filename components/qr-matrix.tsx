import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import QRCode from "qrcode";

interface QrMatrixProps {
  value: string;
  size?: number;
  quietZone?: number;
}

export function QrMatrix({ value, size = 200, quietZone = 2 }: QrMatrixProps) {
  const qrData = useMemo(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
      const count = qr.modules.size;
      const total = count + quietZone * 2;
      let pathD = "";
      for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
          if (qr.modules.get(row, col)) {
            const x = col + quietZone;
            const y = row + quietZone;
            pathD += `M${x} ${y}h1v1h-1z`;
          }
        }
      }
      return { total, pathD, error: null as string | null };
    } catch (err) {
      return {
        total: 25,
        pathD: "",
        error: err instanceof Error ? err.message : "Error generating QR code",
      };
    }
  }, [value, quietZone]);

  if (qrData.error) {
    return (
      <View style={[styles.frame, { width: size, height: size }]}>
        <Text style={styles.errorText}>{qrData.error}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.frame, { width: size + 20, height: size + 20 }]}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${qrData.total} ${qrData.total}`}
      >
        <Rect x={0} y={0} width={qrData.total} height={qrData.total} fill="#FFFFFF" />
        <Path d={qrData.pathD} fill="#0B0F14" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E7EE",
  },
  errorText: {
    color: "#D83B01",
    fontSize: 12,
    textAlign: "center",
    padding: 8,
  },
});
