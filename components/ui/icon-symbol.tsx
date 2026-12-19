// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolWeight, SymbolViewProps } from "expo-symbols";
import { ComponentProps } from "react";
import { type ColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Partial<
  Record<Extract<SymbolViewProps["name"], string>, ComponentProps<typeof MaterialIcons>["name"]>
>;
type IconSymbolName = keyof typeof MAPPING;
type MaterialIconColor = ComponentProps<typeof MaterialIcons>["color"];

const MAPPING = {
  "house.fill": "home",
  "paperplane.fill": "send",
  "chevron.left.forwardslash.chevron.right": "code",
  "chevron.right": "chevron-right",
  "chevron.left": "chevron-left",
  "lock.shield.fill": "security",
  "checkmark.shield.fill": "verified-user",
  "key.fill": "vpn-key",
  "qrcode.viewfinder": "qr-code-scanner",
  "qrcode": "qr-code-2",
  "plus": "add",
  "magnifyingglass": "search",
  "xmark": "close",
  "doc.on.doc": "content-copy",
  "checkmark": "check",
  "eye.fill": "visibility",
  "eye.slash.fill": "visibility-off",
  "lock.fill": "lock",
  "lock.open.fill": "lock-open",
  "star.fill": "star",
  "star": "star-border",
  "trash.fill": "delete",
  "pencil": "edit",
  "arrow.clockwise": "refresh",
  "faceid": "fingerprint",
  "gearshape.fill": "settings",
  "square.and.arrow.up": "ios-share",
  "square.and.arrow.down": "download",
  "exclamationmark.triangle.fill": "warning",
  "info.circle.fill": "info",
} satisfies IconMapping;

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: ColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return (
    <MaterialIcons
      color={color as MaterialIconColor}
      size={size}
      name={MAPPING[name]}
      style={style}
    />
  );
}
