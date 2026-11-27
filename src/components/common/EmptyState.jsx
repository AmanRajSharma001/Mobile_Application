import React from "react";
import { StyleSheet, View, Text } from "react-native";
import { useTheme } from "../../theme";
import { Button } from "./Button";

export const EmptyState = ({
  icon = "💬",
  title = "No Items Found",
  description = "There are no items to display at this moment.",
  actionLabel,
  onAction,
  style,
}) => {
  const { colors, spacing, fontSize } = useTheme();

  return (
    <View style={[styles.container, { padding: spacing.xxl }, style]}>
      <Text style={styles.icon}>{icon}</Text>
      <Text
        style={[
          styles.title,
          {
            color: colors.text,
            fontSize: fontSize.title,
            marginTop: spacing.md,
            marginBottom: spacing.xs,
          },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.description,
          {
            color: colors.textSecondary,
            fontSize: fontSize.body,
            marginBottom: actionLabel ? spacing.lg : 0,
          },
        ]}
      >
        {description}
      </Text>
      {actionLabel && onAction ? (
        <Button
          title={actionLabel}
          onPress={onAction}
          variant="primary"
          size="md"
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: {
    fontSize: 54,
  },
  title: {
    fontWeight: "700",
    textAlign: "center",
  },
  description: {
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 280,
  },
});
