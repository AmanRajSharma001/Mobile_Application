import React from "react";
import { StyleSheet, View, Text } from "react-native";
import { useTheme } from "../../theme";

export const Badge = ({
  count,
  text,
  variant = "primary",
  size = "md",
  style,
}) => {
  const { colors } = useTheme();

  const displayContent = count !== undefined ? (count > 99 ? "99+" : count) : text;

  if (displayContent === undefined || displayContent === null || displayContent === 0) {
    return null;
  }

  const getVariantBg = () => {
    switch (variant) {
      case "success":
        return colors.success;
      case "danger":
        return colors.danger;
      case "warning":
        return colors.warning;
      case "muted":
        return colors.border;
      case "primary":
      default:
        return colors.primary;
    }
  };

  const isSmall = size === "sm";
  const minDimension = isSmall ? 18 : 22;
  const paddingH = isSmall ? 5 : 7;
  const fontSize = isSmall ? 10 : 12;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: getVariantBg(),
          minWidth: minDimension,
          height: minDimension,
          borderRadius: minDimension / 2,
          paddingHorizontal: paddingH,
        },
        style,
      ]}
    >
      <Text style={[styles.text, { fontSize }]}>{displayContent}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    color: "#ffffff",
    fontWeight: "700",
  },
});
