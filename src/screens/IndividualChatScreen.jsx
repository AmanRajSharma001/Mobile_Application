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
import { storageService } from "../services/storageService";
import { Avatar, IconButton, LoadingIndicator } from "../components/common";

const SAMPLE_REPLIES = [
  "That sounds fantastic! Let's get right on it.",
  "Got it, thanks for letting me know!",
  "Great update! I'm reviewing the details now.",
  "Awesome work! Looking forward to our next milestone.",
  "Sounds like a plan! Talk to you soon.",
  "I was thinking the exact same thing! 👍",
  "Perfect! Let's meet tomorrow to sync up.",
];

export default function IndividualChatScreen({ route, navigation }) {
  const { chatId, name: initialName, avatar: initialAvatar } = route.params;
  const { colors, spacing, fontSize, fontWeight } = useTheme();

  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedMessageId, setSelectedMessageId] = useState(null);

  const flatListRef = useRef(null);

  const loadChatData = useCallback(async () => {
    try {
      const chats = await storageService.getChats();
      const currentChat = chats.find((c) => Number(c.id) === Number(chatId));
      if (currentChat) {
        setChat(currentChat);
        setMessages(currentChat.messages || []);
        await storageService.markAsRead(chatId);
      }
    } catch (e) {
    } finally {
      setLoading(false);
    }
  }, [chatId]);

  useEffect(() => {
    loadChatData();
  }, [loadChatData]);

  const scrollToBottom = () => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;

    const currentTime = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const userMessage = {
      id: Date.now(),
      sender: "me",
      text: trimmed,
      time: currentTime,
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInputText("");
    scrollToBottom();

    await storageService.addMessage(chatId, userMessage);

    setTimeout(() => {
      setIsTyping(true);
    }, 800);

    setTimeout(async () => {
      const randomReply =
        SAMPLE_REPLIES[Math.floor(Math.random() * SAMPLE_REPLIES.length)];
      const responseTime = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      const replyMessage = {
        id: Date.now() + 1,
        sender: initialName || "them",
        text: randomReply,
        time: responseTime,
      };

      setMessages((prev) => [...prev, replyMessage]);
      setIsTyping(false);
      scrollToBottom();

      await storageService.addMessage(chatId, replyMessage);
    }, 2200);
  };

  const handleMessagePress = (msg) => {
    if (selectedMessageId === msg.id) {
      setSelectedMessageId(null);
    } else {
      setSelectedMessageId(msg.id);
    }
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
  const displayAvatar = chat?.avatar || initialAvatar || displayName.slice(0, 2);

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
            Alert.alert(
              displayName,
              `Contact details for ${displayName}\nStatus: Available`
            );
          }}
        >
          <Avatar text={displayName} size={38} isOnline={true} />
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
                  color: isTyping ? colors.primary : colors.online,
                  fontSize: fontSize.caption,
                  fontWeight: isTyping ? "700" : "500",
                },
              ]}
            >
              {isTyping ? "typing..." : "online"}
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
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.messagesList, { padding: spacing.md }]}
          onContentSizeChange={scrollToBottom}
          renderItem={({ item }) => {
            const isMe = item.sender === "me";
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
                      {item.sender}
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
                    {isMe && (
                      <Text style={[styles.readTicks, { color: "rgba(255,255,255,0.9)" }]}>
                        ✓✓
                      </Text>
                    )}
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
              <Avatar text={displayName} size={64} />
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
                Send a message to kickstart your conversation.
              </Text>
            </View>
          }
        />

        {isTyping && (
          <View style={[styles.typingBar, { backgroundColor: colors.background }]}>
            <Text
              style={[
                styles.typingText,
                { color: colors.textSecondary, fontSize: fontSize.small },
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
            onChangeText={setInputText}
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
    fontSize: 10,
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
    transform: [{ rotate: "0deg" }],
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
