import React from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import { useTheme } from "../../theme";
import { Avatar } from "../common/Avatar";
import { Badge } from "../common/Badge";

export const ChatItem = ({ chat, onPress }) => {
  const { colors, spacing, fontSize, fontWeight } = useTheme();

  const messages = chat.messages || [];
  const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
  const lastMessageText = lastMsg ? lastMsg.text : chat.lastMessage || "No messages yet";
  const lastTime = lastMsg ? lastMsg.time : chat.lastTime || "";
  const unreadCount = Number(chat.unreadCount) || 0;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
          borderBottomColor: colors.border,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
        },
      ]}
    >
      <Avatar
        text={chat.name}
        size={50}
        style={styles.avatar}
      />

      <View style={styles.middle}>
        <View style={styles.topRow}>
          <Text
            style={[
              styles.name,
              {
                color: colors.text,
                fontSize: fontSize.subhead,
                fontWeight: fontWeight.semibold,
              },
            ]}
            numberOfLines={1}
          >
            {chat.name}
          </Text>
          {lastTime ? (
            <Text
              style={[
                styles.time,
                {
                  color: unreadCount > 0 ? colors.primary : colors.textSecondary,
                  fontSize: fontSize.caption,
                  fontWeight: unreadCount > 0 ? fontWeight.semibold : fontWeight.regular,
                },
              ]}
            >
              {lastTime}
            </Text>
          ) : null}
        </View>

        <View style={styles.bottomRow}>
          <Text
            style={[
              styles.message,
              {
                color: unreadCount > 0 ? colors.text : colors.textSecondary,
                fontSize: fontSize.body,
                fontWeight: unreadCount > 0 ? fontWeight.medium : fontWeight.regular,
              },
            ]}
            numberOfLines={1}
          >
            {lastMessageText}
          </Text>

          {unreadCount > 0 ? (
            <Badge
              count={unreadCount}
              variant="primary"
              size="sm"
              style={styles.badge}
            />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    marginRight: 12,
  },
  middle: {
    flex: 1,
    justifyContent: "center",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  name: {
    flex: 1,
    marginRight: 8,
  },
  time: {
    marginLeft: 4,
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  message: {
    flex: 1,
    marginRight: 8,
  },
  badge: {
    marginLeft: 6,
  },
});
