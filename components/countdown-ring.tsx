import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useColors } from "@/hooks/use-colors";

interface CountdownRingProps {
  remainingSeconds: number;
  progress: number; // 0..1
  size?: number;
  strokeWidth?: number;
  fontSize?: number;
}

export function CountdownRing({
  remainingSeconds,
  progress,
  size = 44,
  strokeWidth = 3.5,
  fontSize = 13,
}: CountdownRingProps) {
  const colors = useColors();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clamped);

  let ringColor = colors.primary;
  if (remainingSeconds <= 5) {
    ringColor = colors.error;
  } else if (remainingSeconds <= 10) {
    ringColor = colors.warning;
  }

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={[styles.svg, styles.rotated]}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.border}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringColor}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <Text
        style={[
          styles.label,
          {
            fontSize,
            color: remainingSeconds <= 5 ? colors.error : colors.foreground,
          },
        ]}
      >
        {remainingSeconds}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  svg: {
    position: "absolute",
  },
  rotated: {
    transform: [{ rotate: "-90deg" }],
  },
  label: {
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
