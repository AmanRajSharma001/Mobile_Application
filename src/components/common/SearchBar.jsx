import React from "react";
import { StyleSheet, View, Text, TextInput, Pressable } from "react-native";
import { useTheme } from "../../theme";

export const SearchBar = ({
  value,
  onChangeText,
  placeholder = "Search chats and contacts...",
  onClear,
  style,
}) => {
  const { colors, spacing, borderRadius, fontSize } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.inputBg,
          borderRadius: borderRadius.full,
          paddingHorizontal: spacing.md,
        },
        style,
      ]}
    >
      <Text style={[styles.searchIcon, { color: colors.textSecondary }]}>🔍</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.inputPlaceholder}
        style={[
          styles.input,
          {
            color: colors.text,
            fontSize: fontSize.body,
          },
        ]}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
      {value ? (
        <Pressable
          onPress={() => {
            if (onClear) {
              onClear();
            } else {
              onChangeText("");
            }
          }}
          style={styles.clearButton}
          hitSlop={8}
        >
          <Text style={[styles.clearText, { color: colors.textSecondary }]}>✕</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    height: 42,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 8,
  },
  clearButton: {
    padding: 4,
  },
  clearText: {
    fontSize: 14,
    fontWeight: "bold",
  },
});
