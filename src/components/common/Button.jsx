import React from "react";
import { StyleSheet, Text, Pressable, ActivityIndicator, View } from "react-native";
import { useTheme } from "../../theme";

export const Button = ({
  title,
  onPress,
  variant = "primary",
  size = "md",
  disabled = false,
  loading = false,
  icon,
  fullWidth = false,
  style,
  textStyle,
}) => {
  const { colors, spacing, borderRadius, fontSize } = useTheme();

  const getBackgroundColor = (pressed) => {
    if (disabled) {
      return variant === "outline" || variant === "ghost" ? "transparent" : colors.border;
    }
    switch (variant) {
      case "secondary":
        return pressed ? colors.border : colors.surfaceSubtle;
      case "outline":
      case "ghost":
        return pressed ? colors.surfaceSubtle : "transparent";
      case "danger":
        return pressed ? "#dc2626" : colors.danger;
      case "primary":
      default:
        return pressed ? colors.primaryDark : colors.primary;
    }
  };

  const getTextColor = () => {
    if (disabled) {
      return colors.textMuted;
    }
    switch (variant) {
      case "secondary":
        return colors.text;
      case "outline":
      case "ghost":
        return colors.primary;
      case "danger":
      case "primary":
      default:
        return "#ffffff";
    }
  };

  const getPaddingVertical = () => {
    switch (size) {
      case "sm":
        return spacing.xs;
      case "lg":
        return spacing.md;
      case "md":
      default:
        return spacing.sm;
    }
  };

  const getPaddingHorizontal = () => {
    switch (size) {
      case "sm":
        return spacing.md;
      case "lg":
        return spacing.xl;
      case "md":
      default:
        return spacing.lg;
    }
  };

  const isOutline = variant === "outline";

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: getBackgroundColor(pressed),
          paddingVertical: getPaddingVertical(),
          paddingHorizontal: getPaddingHorizontal(),
          borderRadius: borderRadius.md,
          borderColor: isOutline ? (disabled ? colors.border : colors.primary) : "transparent",
          borderWidth: isOutline ? 1 : 0,
          alignSelf: fullWidth ? "stretch" : "flex-start",
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={getTextColor()} />
      ) : (
        <View style={styles.content}>
          {icon ? <View style={styles.iconWrapper}>{icon}</View> : null}
          <Text
            style={[
              styles.text,
              {
                color: getTextColor(),
                fontSize: size === "sm" ? fontSize.small : size === "lg" ? fontSize.subhead : fontSize.body,
              },
              textStyle,
            ]}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 40,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapper: {
    marginRight: 6,
  },
  text: {
    fontWeight: "600",
  },
});
