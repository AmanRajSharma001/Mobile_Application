import React from "react";
import { StyleSheet, View, Text } from "react-native";
import { ScreenContainer } from "../components/common";
import { useTheme } from "../theme";

export default function IndividualChatScreen() {
  const { colors, fontSize } = useTheme();
  return (
    <ScreenContainer>
      <View style={styles.center}>
        <Text style={{ color: colors.text, fontSize: fontSize.title }}>Individual Chat</Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
