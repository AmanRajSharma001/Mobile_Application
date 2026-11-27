import React from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import { useTheme } from "../../theme";

export const ErrorBanner = ({
  message,
  onRetry,
  onDismiss,
  style,
}) => {
  const { colors, spacing, borderRadius, fontSize } = useTheme();

  if (!message) return null;

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: "#fef2f2",
          borderColor: colors.danger,
          borderRadius: borderRadius.md,
          padding: spacing.md,
          margin: spacing.md,
        },
        style,
      ]}
    >
      <Text style={styles.icon}>⚠️</Text>
      <View style={styles.content}>
        <Text style={[styles.message, { color: "#991b1b", fontSize: fontSize.small }]}>
          {message}
        </Text>
        {onRetry ? (
          <Pressable onPress={onRetry} hitSlop={6} style={styles.retryButton}>
            <Text style={[styles.retryText, { color: colors.primary, fontSize: fontSize.small }]}>
              Tap to retry
            </Text>
          </Pressable>
        ) : null}
      </View>
      {onDismiss ? (
        <Pressable onPress={onDismiss} hitSlop={8} style={styles.dismissButton}>
          <Text style={styles.dismissText}>✕</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
  },
  icon: {
    fontSize: 16,
    marginRight: 8,
    marginTop: 1,
  },
  content: {
    flex: 1,
  },
  message: {
    fontWeight: "500",
    lineHeight: 18,
  },
  retryButton: {
    marginTop: 4,
  },
  retryText: {
    fontWeight: "700",
  },
  dismissButton: {
    marginLeft: 8,
    padding: 2,
  },
  dismissText: {
    color: "#991b1b",
    fontSize: 14,
    fontWeight: "bold",
  },
});
