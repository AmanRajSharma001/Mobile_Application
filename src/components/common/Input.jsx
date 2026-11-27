import React, { useState } from "react";
import { StyleSheet, View, Text, TextInput, Pressable } from "react-native";
import { useTheme } from "../../theme";

export const Input = ({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  secureTextEntry,
  multiline = false,
  numberOfLines = 1,
  rightAction,
  style,
  inputStyle,
  keyboardType = "default",
  autoCapitalize = "sentences",
  editable = true,
}) => {
  const { colors, spacing, borderRadius, fontSize } = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={[styles.container, style]}>
      {label ? (
        <Text style={[styles.label, { color: colors.textSecondary, fontSize: fontSize.small }]}>
          {label}
        </Text>
      ) : null}

      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: colors.inputBg,
            borderColor: error ? colors.danger : isFocused ? colors.primary : colors.border,
            borderRadius: borderRadius.md,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.inputPlaceholder}
          secureTextEntry={secureTextEntry}
          multiline={multiline}
          numberOfLines={numberOfLines}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          editable={editable}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={[
            styles.input,
            {
              color: colors.text,
              fontSize: fontSize.body,
              minHeight: multiline ? numberOfLines * 24 : 44,
              textAlignVertical: multiline ? "top" : "center",
            },
            inputStyle,
          ]}
        />
        {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
      </View>

      {error ? (
        <Text style={[styles.error, { color: colors.danger, fontSize: fontSize.caption }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
  },
  label: {
    marginBottom: 4,
    fontWeight: "600",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
  },
  rightAction: {
    marginLeft: 8,
  },
  error: {
    marginTop: 4,
    fontWeight: "500",
  },
});
