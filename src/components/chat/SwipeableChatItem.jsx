import React, { useRef, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  Animated,
  PanResponder,
  Pressable,
  Dimensions,
} from "react-native";
import { useTheme } from "../../theme";
import { Avatar } from "../common/Avatar";
import { Badge } from "../common/Badge";

const SCREEN_WIDTH = Dimensions.get("window").width;
const ACTION_WIDTH = 75;
const LEFT_ACTIONS_WIDTH = ACTION_WIDTH * 2;
const RIGHT_ACTIONS_WIDTH = ACTION_WIDTH * 2;

export const SwipeableChatItem = ({
  chat,
  onPress,
  onPin,
  onMute,
  onArchive,
  onDelete,
  isTyping = false,
}) => {
  const { colors, spacing, fontSize, fontWeight } = useTheme();
  const pan = useRef(new Animated.Value(0)).current;
  const [swipedOpen, setSwipedOpen] = useState(false);

  const resetPosition = () => {
    Animated.spring(pan, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 4,
    }).start(() => setSwipedOpen(false));
  };

  const openLeftActions = () => {
    Animated.spring(pan, {
      toValue: LEFT_ACTIONS_WIDTH,
      useNativeDriver: true,
      bounciness: 4,
    }).start(() => setSwipedOpen(true));
  };

  const openRightActions = () => {
    Animated.spring(pan, {
      toValue: -RIGHT_ACTIONS_WIDTH,
      useNativeDriver: true,
      bounciness: 4,
    }).start(() => setSwipedOpen(true));
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return (
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) &&
          Math.abs(gestureState.dx) > 12
        );
      },
      onPanResponderMove: (_, gestureState) => {
        let newX = gestureState.dx;
        if (newX > LEFT_ACTIONS_WIDTH + 20) {
          newX = LEFT_ACTIONS_WIDTH + (newX - LEFT_ACTIONS_WIDTH) * 0.2;
        } else if (newX < -RIGHT_ACTIONS_WIDTH - 20) {
          newX = -RIGHT_ACTIONS_WIDTH + (newX + RIGHT_ACTIONS_WIDTH) * 0.2;
        }
        pan.setValue(newX);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx > 60) {
          openLeftActions();
        } else if (gestureState.dx < -60) {
          openRightActions();
        } else {
          resetPosition();
        }
      },
      onPanResponderTerminate: () => {
        resetPosition();
      },
    })
  ).current;

  const handleRowPress = () => {
    if (swipedOpen) {
      resetPosition();
      return;
    }
    onPress();
  };

  const unreadCount = Number(chat.unreadCount) || 0;
  const isPinned = Boolean(chat.isPinned);
  const isMuted = Boolean(chat.isMuted);
  const isOnline = Boolean(chat.isOnline);

  const lastMessageText = isTyping
    ? "typing..."
    : chat.lastMessage || "No messages yet";

  return (
    <View style={[styles.container, { borderBottomColor: colors.border }]}>
      <View style={styles.leftActions}>
        <Pressable
          style={[styles.actionBtn, { backgroundColor: "#f59e0b" }]}
          onPress={() => {
            resetPosition();
            onPin && onPin(chat);
          }}
        >
          <Text style={styles.actionIcon}>{isPinned ? "📌" : "📍"}</Text>
          <Text style={styles.actionText}>{isPinned ? "Unpin" : "Pin"}</Text>
        </Pressable>

        <Pressable
          style={[styles.actionBtn, { backgroundColor: "#6366f1" }]}
          onPress={() => {
            resetPosition();
            onMute && onMute(chat);
          }}
        >
          <Text style={styles.actionIcon}>{isMuted ? "🔔" : "🔕"}</Text>
          <Text style={styles.actionText}>{isMuted ? "Unmute" : "Mute"}</Text>
        </Pressable>
      </View>

      <View style={styles.rightActions}>
        <Pressable
          style={[styles.actionBtn, { backgroundColor: "#0284c7" }]}
          onPress={() => {
            resetPosition();
            onArchive && onArchive(chat);
          }}
        >
          <Text style={styles.actionIcon}>📦</Text>
          <Text style={styles.actionText}>
            {chat.isArchived ? "Unarchive" : "Archive"}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.actionBtn, { backgroundColor: "#ef4444" }]}
          onPress={() => {
            resetPosition();
            onDelete && onDelete(chat);
          }}
        >
          <Text style={styles.actionIcon}>🗑️</Text>
          <Text style={styles.actionText}>Delete</Text>
        </Pressable>
      </View>

      <Animated.View
        style={[
          styles.row,
          {
            backgroundColor: colors.surface,
            transform: [{ translateX: pan }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <Pressable
          onPress={handleRowPress}
          style={({ pressed }) => [
            styles.rowPressable,
            {
              backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
            },
          ]}
        >
          <Avatar
            text={chat.name}
            imageUrl={chat.avatarUrl}
            size={52}
            isOnline={isOnline}
            backgroundColor={chat.avatarColor}
            style={styles.avatar}
          />

          <View style={styles.middle}>
            <View style={styles.topRow}>
              <View style={styles.nameContainer}>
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
                {isPinned ? <Text style={styles.pinIndicator}>📌</Text> : null}
                {isMuted ? <Text style={styles.muteIndicator}>🔕</Text> : null}
              </View>

              {chat.lastTime ? (
                <Text
                  style={[
                    styles.time,
                    {
                      color:
                        unreadCount > 0 ? colors.primary : colors.textSecondary,
                      fontSize: fontSize.caption,
                      fontWeight:
                        unreadCount > 0 ? fontWeight.semibold : fontWeight.regular,
                    },
                  ]}
                >
                  {chat.lastTime}
                </Text>
              ) : null}
            </View>

            <View style={styles.bottomRow}>
              <Text
                style={[
                  styles.message,
                  {
                    color: isTyping
                      ? colors.primary
                      : unreadCount > 0
                      ? colors.text
                      : colors.textSecondary,
                    fontSize: fontSize.body,
                    fontWeight:
                      unreadCount > 0 || isTyping
                        ? fontWeight.semibold
                        : fontWeight.regular,
                    fontStyle: isTyping ? "italic" : "normal",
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
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "relative",
    borderBottomWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  leftActions: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: LEFT_ACTIONS_WIDTH,
    flexDirection: "row",
    zIndex: 1,
  },
  rightActions: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: RIGHT_ACTIONS_WIDTH,
    flexDirection: "row",
    justifyContent: "flex-end",
    zIndex: 1,
  },
  actionBtn: {
    width: ACTION_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  actionIcon: {
    fontSize: 20,
    marginBottom: 2,
  },
  actionText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  row: {
    width: "100%",
    zIndex: 2,
  },
  rowPressable: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    marginRight: 14,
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
  nameContainer: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  name: {
    flexShrink: 1,
  },
  pinIndicator: {
    marginLeft: 6,
    fontSize: 12,
  },
  muteIndicator: {
    marginLeft: 4,
    fontSize: 12,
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
