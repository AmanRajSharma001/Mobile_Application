import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import { storageService } from "../services/storageService";
import { socketService } from "../services/socketService";
import { notificationService } from "../services/notificationService";
import { Avatar, IconButton, LoadingIndicator } from "../components/common";

export default function IndividualChatScreen({ route, navigation }) {
  const {
    chatId,
    partnerId: routePartnerId,
    name: initialName,
    avatar: initialAvatar,
    avatarColor: initialAvatarColor,
    isOnline: routeOnline,
    lastSeen: routeLastSeen,
  } = route.params;

  const { colors, spacing, fontSize, fontWeight } = useTheme();
  const { user } = useAuth();

  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [partnerIsTyping, setPartnerIsTyping] = useState(false);
  const [partnerOnline, setPartnerOnline] = useState(Boolean(routeOnline));
  const [partnerLastSeen, setPartnerLastSeen] = useState(routeLastSeen || "Offline");
  const [loading, setLoading] = useState(true);
  const [selectedMessageId, setSelectedMessageId] = useState(null);

  const flatListRef = useRef(null);
  const typingTimerRef = useRef(null);
  const partnerTypingTimeoutRef = useRef(null);

  const partnerId = chat?.partnerId || routePartnerId;

  const loadChatData = useCallback(async () => {
    try {
      notificationService.setActiveConversation(chatId);
      socketService.setActiveChat(chatId);
      socketService.sendMarkAsRead(chatId);

      let loaded = false;

      try {
        const remoteChat = await apiService.getChat(chatId);
        if (remoteChat) {
          setChat(remoteChat);
          setMessages(remoteChat.messages || []);
          if (remoteChat.isOnline !== undefined) {
            setPartnerOnline(Boolean(remoteChat.isOnline));
          }
          if (remoteChat.lastSeen) {
            setPartnerLastSeen(remoteChat.lastSeen);
          }
          await apiService.markAsRead(chatId);
          loaded = true;
        }
      } catch (netErr) {
      }

      if (!loaded) {
        const localChats = await storageService.getChats();
        const found = localChats.find((c) => Number(c.id) === Number(chatId));
        if (found) {
          setChat(found);
          setMessages(found.messages || []);
          await storageService.markAsRead(chatId);
        }
      }
    } catch (e) {
    } finally {
      setLoading(false);
    }
  }, [chatId]);

  useEffect(() => {
    loadChatData();

    return () => {
      notificationService.clearActiveConversation();
      socketService.clearActiveChat(chatId);
    };
  }, [loadChatData, chatId]);

  useEffect(() => {
    const handleReceive = (data) => {
      if (Number(data.conversationId) === Number(chatId)) {
        const newMsg = data.message;
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) {
            return prev;
          }
          return [...prev, newMsg];
        });
        socketService.sendMarkAsRead(chatId);
        apiService.markAsRead(chatId).catch(() => {});
        scrollToBottom();
      }
    };

    const handleAck = (data) => {
      const { clientMsgId, message } = data;
      setMessages((prev) =>
        prev.map((m) => {
          if (m.clientMsgId === clientMsgId || m.id === clientMsgId) {
            return { ...m, ...message, status: message.status || "delivered" };
          }
          return m;
        })
      );
    };

    const handleTypingEvent = (data) => {
      if (Number(data.conversationId) === Number(chatId)) {
        setPartnerIsTyping(Boolean(data.isTyping));

        if (data.isTyping) {
          if (partnerTypingTimeoutRef.current) {
            clearTimeout(partnerTypingTimeoutRef.current);
          }
          partnerTypingTimeoutRef.current = setTimeout(() => {
            setPartnerIsTyping(false);
          }, 3500);
        }
      }
    };

    const handlePresenceEvent = (data) => {
      if (partnerId && Number(data.userId) === Number(partnerId)) {
        setPartnerOnline(Boolean(data.isOnline));
        if (data.isOnline) {
          setPartnerLastSeen("Online");
        } else if (data.lastSeen) {
          setPartnerLastSeen(data.lastSeen);
        }
      }
    };

    const handleReadEvent = (data) => {
      if (Number(data.conversationId) === Number(chatId)) {
        setMessages((prev) =>
          prev.map((m) => {
            const isMe = m.sender === "me" || (user && m.sender_id === user.id);
            if (isMe) {
              return { ...m, status: "read" };
            }
            return m;
          })
        );
      }
    };

    const unsubReceive = socketService.on("message:receive", handleReceive);
    const unsubAck = socketService.on("message:ack", handleAck);
    const unsubTyping = socketService.on("typing", handleTypingEvent);
    const unsubPresence = socketService.on("presence", handlePresenceEvent);
    const unsubRead = socketService.on("message:read", handleReadEvent);

    return () => {
      unsubReceive();
      unsubAck();
      unsubTyping();
      unsubPresence();
      unsubRead();
      if (partnerTypingTimeoutRef.current) {
        clearTimeout(partnerTypingTimeoutRef.current);
      }
    };
  }, [chatId, partnerId, user]);

  const scrollToBottom = () => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleInputChange = (text) => {
    setInputText(text);

    socketService.sendTypingStart(chatId);

    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
    }

    typingTimerRef.current = setTimeout(() => {
      socketService.sendTypingStop(chatId);
    }, 1500);
  };

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;

    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      socketService.sendTypingStop(chatId);
    }

    const currentTime = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const clientMsgId = `client-${Date.now()}`;

    const optimisticMessage = {
      id: clientMsgId,
      clientMsgId,
      conversation_id: chatId,
      sender: "me",
      sender_id: user?.id,
      text: trimmed,
      time: currentTime,
      status: "sent",
      created_at: Date.now(),
    };

    setMessages((prev) => [...prev, optimisticMessage]);
    setInputText("");
    scrollToBottom();

    const sentOverSocket = socketService.sendMessage(chatId, trimmed, clientMsgId);

    if (!sentOverSocket) {
      try {
        const res = await apiService.sendMessage(chatId, trimmed);
        setMessages((prev) =>
          prev.map((m) => (m.clientMsgId === clientMsgId ? { ...m, ...res } : m))
        );
      } catch (err) {
        await storageService.addMessage(chatId, optimisticMessage);
      }
    }
  };

  const handleMessagePress = (msg) => {
    setSelectedMessageId(selectedMessageId === msg.id ? null : msg.id);
  };

  const handleAddReaction = (emoji) => {
    if (!selectedMessageId) return;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === selectedMessageId
          ? { ...m, reaction: m.reaction === emoji ? null : emoji }
          : m
      )
    );
    setSelectedMessageId(null);
  };

  const displayName = chat?.name || initialName || "Chat";
  const displayAvatarColor = chat?.avatarColor || initialAvatarColor;

  const renderStatusTicks = (status) => {
    if (status === "read") {
      return <Text style={[styles.readTicks, { color: "#38bdf8" }]}>✓✓</Text>;
    }
    if (status === "delivered") {
      return <Text style={[styles.readTicks, { color: "rgba(255,255,255,0.7)" }]}>✓✓</Text>;
    }
    return <Text style={[styles.readTicks, { color: "rgba(255,255,255,0.6)" }]}>✓</Text>;
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <LoadingIndicator message="Loading conversation..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={["top", "left", "right"]}
    >
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <IconButton
          icon="←"
          onPress={() => navigation.goBack()}
          size={36}
          style={styles.backButton}
        />

        <Pressable
          style={styles.headerProfile}
          onPress={() => {
            if (partnerId) {
              navigation.navigate("UserProfile", {
                user: {
                  id: partnerId,
                  chatId,
                  name: displayName,
                  username: chat?.partnerUsername,
                  phone: chat?.partnerPhone,
                  about: chat?.partnerAbout,
                  avatar: chat?.avatar || initialAvatar,
                  avatarColor: displayAvatarColor,
                  isOnline: partnerOnline,
                  lastSeen: partnerLastSeen,
                },
              });
            } else {
              Alert.alert(
                displayName,
                `Contact: ${displayName}\nStatus: ${partnerOnline ? "Online" : partnerLastSeen}`
              );
            }
          }}
        >
          <Avatar
            text={displayName}
            size={40}
            isOnline={partnerOnline}
            backgroundColor={displayAvatarColor}
          />
          <View style={styles.headerInfo}>
            <Text
              style={[
                styles.headerName,
                { color: colors.text, fontSize: fontSize.subhead },
              ]}
              numberOfLines={1}
            >
              {displayName}
            </Text>
            <Text
              style={[
                styles.headerStatus,
                {
                  color: partnerIsTyping
                    ? colors.primary
                    : partnerOnline
                    ? colors.online
                    : colors.textSecondary,
                  fontSize: fontSize.caption,
                  fontWeight: partnerIsTyping ? "700" : "500",
                },
              ]}
            >
              {partnerIsTyping ? "typing..." : partnerOnline ? "online" : partnerLastSeen}
            </Text>
          </View>
        </Pressable>

        <View style={styles.headerIcons}>
          <IconButton
            icon="📞"
            size={34}
            onPress={() => Alert.alert("Voice Call", `Calling ${displayName}...`)}
          />
          <IconButton
            icon="📹"
            size={34}
            onPress={() => Alert.alert("Video Call", `Starting video with ${displayName}...`)}
          />
        </View>
      </View>

      {selectedMessageId ? (
        <View style={[styles.reactionsBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {["❤️", "👍", "🔥", "😂", "🎉", "👏"].map((emoji) => (
            <Pressable
              key={emoji}
              onPress={() => handleAddReaction(emoji)}
              style={styles.reactionOption}
            >
              <Text style={styles.reactionEmoji}>{emoji}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.chatArea}
        keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item, index) => String(item.id || index)}
          contentContainerStyle={[styles.messagesList, { padding: spacing.md }]}
          onContentSizeChange={scrollToBottom}
          renderItem={({ item }) => {
            const isMe =
              item.sender === "me" ||
              (user && (item.sender_id === user.id || item.sender === user.username));
            const isSelected = selectedMessageId === item.id;

            return (
              <Pressable
                onPress={() => handleMessagePress(item)}
                style={[
                  styles.bubbleContainer,
                  isMe ? styles.bubbleMineAlign : styles.bubbleTheirsAlign,
                ]}
              >
                <View
                  style={[
                    styles.bubble,
                    {
                      backgroundColor: isMe ? colors.chatMine : colors.chatTheirs,
                      borderColor: isSelected ? colors.accent : "transparent",
                      borderWidth: isSelected ? 2 : 0,
                    },
                    isMe ? styles.bubbleMineShape : styles.bubbleTheirsShape,
                  ]}
                >
                  {!isMe && (
                    <Text
                      style={[
                        styles.senderName,
                        { color: colors.primary, fontSize: fontSize.caption },
                      ]}
                    >
                      {item.sender_name || displayName}
                    </Text>
                  )}
                  <Text
                    style={[
                      styles.messageText,
                      {
                        color: isMe ? colors.chatMineText : colors.chatTheirsText,
                        fontSize: fontSize.body,
                      },
                    ]}
                  >
                    {item.text}
                  </Text>
                  <View style={styles.metaRow}>
                    <Text
                      style={[
                        styles.timestamp,
                        {
                          color: isMe ? "rgba(255,255,255,0.75)" : colors.textSecondary,
                          fontSize: fontSize.caption,
                        },
                      ]}
                    >
                      {item.time}
                    </Text>
                    {isMe && renderStatusTicks(item.status)}
                  </View>
                </View>

                {item.reaction ? (
                  <View
                    style={[
                      styles.reactionBadge,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    <Text style={styles.reactionBadgeText}>{item.reaction}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Avatar text={displayName} size={68} backgroundColor={displayAvatarColor} />
              <Text
                style={[
                  styles.emptyGreeting,
                  { color: colors.text, fontSize: fontSize.title },
                ]}
              >
                Say hello to {displayName}! 👋
              </Text>
              <Text
                style={[
                  styles.emptyDescription,
                  { color: colors.textSecondary, fontSize: fontSize.body },
                ]}
              >
                Send a message to start this real-time conversation.
              </Text>
            </View>
          }
        />

        {partnerIsTyping && (
          <View style={[styles.typingBar, { backgroundColor: colors.background }]}>
            <Text
              style={[
                styles.typingText,
                { color: colors.primary, fontSize: fontSize.small },
              ]}
            >
              {displayName} is typing...
            </Text>
          </View>
        )}

        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: colors.card,
              borderTopColor: colors.border,
            },
          ]}
        >
          <IconButton
            icon="📎"
            size={36}
            onPress={() => Alert.alert("Attach File", "Select photos or documents to send.")}
          />

          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                color: colors.text,
                fontSize: fontSize.body,
              },
            ]}
            placeholder="Type a message..."
            placeholderTextColor={colors.inputPlaceholder}
            value={inputText}
            onChangeText={handleInputChange}
            multiline
            maxLength={1000}
          />

          <Pressable
            onPress={handleSend}
            disabled={!inputText.trim()}
            style={({ pressed }) => [
              styles.sendButton,
              {
                backgroundColor: inputText.trim() ? colors.primary : colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={styles.sendIcon}>➤</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    marginRight: 4,
  },
  headerProfile: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  headerInfo: {
    marginLeft: 10,
    flex: 1,
  },
  headerName: {
    fontWeight: "700",
  },
  headerStatus: {
    marginTop: 1,
  },
  headerIcons: {
    flexDirection: "row",
    alignItems: "center",
  },
  chatArea: {
    flex: 1,
  },
  messagesList: {
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  bubbleContainer: {
    marginVertical: 4,
    maxWidth: "80%",
    position: "relative",
  },
  bubbleMineAlign: {
    alignSelf: "flex-end",
  },
  bubbleTheirsAlign: {
    alignSelf: "flex-start",
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleMineShape: {
    borderBottomRightRadius: 4,
  },
  bubbleTheirsShape: {
    borderBottomLeftRadius: 4,
  },
  senderName: {
    fontWeight: "700",
    marginBottom: 2,
  },
  messageText: {
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 4,
  },
  timestamp: {
    alignSelf: "flex-end",
  },
  readTicks: {
    fontSize: 11,
    fontWeight: "bold",
    marginLeft: 4,
  },
  reactionBadge: {
    position: "absolute",
    bottom: -6,
    right: 8,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  reactionBadgeText: {
    fontSize: 12,
  },
  reactionsBar: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  reactionOption: {
    padding: 6,
  },
  reactionEmoji: {
    fontSize: 22,
  },
  typingBar: {
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  typingText: {
    fontStyle: "italic",
    fontWeight: "600",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    marginHorizontal: 8,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxHeight: 100,
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  sendIcon: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold",
  },
  emptyChat: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },
  emptyGreeting: {
    fontWeight: "700",
    marginTop: 16,
    marginBottom: 6,
  },
  emptyDescription: {
    textAlign: "center",
    maxWidth: 240,
  },
});
