import React, { useState, useEffect } from "react";
import { StyleSheet, View, Text, Image } from "react-native";
import { useTheme } from "../../theme";
import { resolveMediaUrl } from "../../config/api";

const AVATAR_COLORS = [
  "#1f7aec",
  "#10b981",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#6366f1",
];

const getColorForText = (str = "") => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
};

export const Avatar = ({
  text = "",
  imageUrl = null,
  size = 46,
  backgroundColor,
  isOnline,
  style,
}) => {
  const { colors } = useTheme();
  const [imageError, setImageError] = useState(false);

  const initials = text
    ? text
        .trim()
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "?";

  const resolvedBg = backgroundColor || getColorForText(text);
  const resolvedImageUri = resolveMediaUrl(imageUrl);
  const showImage = Boolean(resolvedImageUri && !imageError);

  useEffect(() => {
    setImageError(false);
  }, [resolvedImageUri]);
  const fontSize = Math.round(size * 0.4);
  const badgeSize = Math.max(10, Math.round(size * 0.28));

  return (
    <View style={[{ width: size, height: size }, styles.container, style]}>
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: resolvedBg,
            overflow: "hidden",
          },
        ]}
      >
        {showImage ? (
          <Image
            source={{ uri: resolvedImageUri }}
            style={{ width: size, height: size, borderRadius: size / 2 }}
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <Text style={[styles.text, { fontSize }]}>{initials}</Text>
        )}
      </View>
      {isOnline !== undefined && (
        <View
          style={[
            styles.statusDot,
            {
              width: badgeSize,
              height: badgeSize,
              borderRadius: badgeSize / 2,
              backgroundColor: isOnline ? colors.online : colors.offline,
              borderColor: colors.card,
            },
          ]}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "relative",
  },
  circle: {
    justifyContent: "center",
    alignItems: "center",
  },
  text: {
    color: "#ffffff",
    fontWeight: "700",
  },
  statusDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    borderWidth: 2,
  },
});
