import React from "react";
import { StyleSheet, Pressable, Text, View } from "react-native";
import { useTheme } from "../../theme";
import { Badge } from "./Badge";

export const IconButton = ({
  icon,
  onPress,
  size = 40,
  variant = "default",
  badge,
  disabled = false,
  style,
}) => {
  const { colors, borderRadius } = useTheme();

  const getBgColor = (pressed) => {
    if (variant === "filled") {
      return pressed ? colors.border : colors.surfaceSubtle;
    }
    if (variant === "primary") {
      return pressed ? colors.primaryDark : colors.primary;
    }
    return pressed ? colors.surfaceSubtle : "transparent";
  };

  const getIconColor = () => {
    if (variant === "primary") {
      return "#ffffff";
    }
    return colors.text;
  };

  return (
    <View style={[styles.wrapper, style]}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        hitSlop={6}
        style={({ pressed }) => [
          styles.button,
          {
            width: size,
            height: size,
            borderRadius: borderRadius.full,
            backgroundColor: getBgColor(pressed),
          },
        ]}
      >
        {typeof icon === "string" ? (
          <Text style={[styles.iconText, { fontSize: Math.round(size * 0.48), color: getIconColor() }]}>
            {icon}
          </Text>
        ) : (
          icon
        )}
      </Pressable>
      {badge !== undefined && (
        <View style={styles.badgeWrapper}>
          <Badge count={badge} size="sm" variant="danger" />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: "relative",
  },
  button: {
    alignItems: "center",
    justifyContent: "center",
  },
  iconText: {
    textAlign: "center",
  },
  badgeWrapper: {
    position: "absolute",
    top: -2,
    right: -2,
  },
});
