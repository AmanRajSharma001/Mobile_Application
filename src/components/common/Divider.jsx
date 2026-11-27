import React from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../../theme";

export const Divider = ({ style, marginVertical = 8 }) => {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.divider,
        {
          backgroundColor: colors.border,
          marginVertical,
        },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  divider: {
    height: StyleSheet.hairlineWidth,
    width: "100%",
  },
});
