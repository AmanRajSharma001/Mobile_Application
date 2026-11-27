import React from "react";
import { StyleSheet, View, Text, ActivityIndicator } from "react-native";
import { useTheme } from "../../theme";

export const LoadingIndicator = ({
  message = "Loading...",
  size = "large",
  color,
  overlay = false,
  style,
}) => {
  const { colors, spacing, fontSize } = useTheme();

  const spinnerColor = color || colors.primary;

  const content = (
    <View style={[styles.inner, style]}>
      <ActivityIndicator size={size} color={spinnerColor} />
      {message ? (
        <Text style={[styles.message, { color: colors.textSecondary, fontSize: fontSize.body, marginTop: spacing.md }]}>
          {message}
        </Text>
      ) : null}
    </View>
  );

  if (overlay) {
    return (
      <View style={[styles.overlay, { backgroundColor: colors.modalOverlay }]}>
        <View style={[styles.overlayCard, { backgroundColor: colors.card }]}>
          {content}
        </View>
      </View>
    );
  }

  return <View style={styles.container}>{content}</View>;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  inner: {
    alignItems: "center",
    justifyContent: "center",
  },
  message: {
    fontWeight: "500",
    textAlign: "center",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
  },
  overlayCard: {
    padding: 24,
    borderRadius: 16,
    minWidth: 160,
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
});
