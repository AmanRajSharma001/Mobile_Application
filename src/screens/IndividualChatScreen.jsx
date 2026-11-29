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
  Image,
  Modal,
  ActivityIndicator,
  BackHandler,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import NetInfo from "@react-native-community/netinfo";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { resolveMediaUrl } from "../config/api";
import { apiService } from "../services/apiService";
import { storageService } from "../services/storageService";
import { socketService } from "../services/socketService";
import { notificationService } from "../services/notificationService";
import { mediaService } from "../services/mediaService";
import { Avatar, IconButton, LoadingIndicator, ErrorBanner } from "../components/common";

function getImageUri(item) {
  if (item.localPreviewUri && !item.media_url) {
    return item.localPreviewUri;
  }
  return resolveMediaUrl(item.media_url) || item.localPreviewUri || null;
}

function mergeServerAndPending(serverMessages, existingMessages) {
  const pendingOrFailed = existingMessages.filter(
    (m) =>
      (m.status === "sending" || m.status === "failed") &&
      !serverMessages.some((s) => s.client_msg_id && s.client_msg_id === m.clientMsgId)
  );
  return [...serverMessages, ...pendingOrFailed];
}

export default function IndividualChatScreen({ route, navigation }) {
  const {
    chatId,
    partnerId: routePartnerId,
    name: initialName,
    avatar: initialAvatar,
    avatarUrl: initialAvatarUrl,
    avatarColor: initialAvatarColor,
    isOnline: routeOnline,
    lastSeen: routeLastSeen,
  } = route.params;

  const { colors, spacing, fontSize } = useTheme();
  const { user } = useAuth();

  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [partnerIsTyping, setPartnerIsTyping] = useState(false);
  const [partnerOnline, setPartnerOnline] = useState(Boolean(routeOnline));
  const [partnerLastSeen, setPartnerLastSeen] = useState(routeLastSeen || "Offline");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedMessageId, setSelectedMessageId] = useState(null);
  const [isNetworkOnline, setIsNetworkOnline] = useState(true);
  const [isSocketConnected, setIsSocketConnected] = useState(socketService.isConnected);

  const [previewAsset, setPreviewAsset] = useState(null);
  const [previewCaption, setPreviewCaption] = useState("");
  const [sendingMedia, setSendingMedia] = useState(false);
  const [viewerImageUri, setViewerImageUri] = useState(null);
  const [failedImages, setFailedImages] = useState({});

  const flatListRef = useRef(null);
  const typingTimerRef = useRef(null);
  const partnerTypingTimeoutRef = useRef(null);
  const ackTimeoutsRef = useRef({});
  const isNearBottomRef = useRef(true);

  const partnerId = chat?.partnerId || routePartnerId;

  const scrollToBottom = useCallback((animated = true) => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated });
    }, 80);
  }, []);

  const loadChatData = useCallback(async (showSpinner = false) => {
    if (showSpinner) {
      setLoading(true);
    }
    try {
      setError(null);
      notificationService.setActiveConversation(chatId);
      socketService.setActiveChat(chatId);
      socketService.sendMarkAsRead(chatId);

      const remoteChat = await apiService.getChat(chatId);
      if (remoteChat) {
        setChat(remoteChat);
        setMessages((prev) => {
          const merged = mergeServerAndPending(remoteChat.messages || [], prev);
          if (user?.id) {
            storageService.saveCachedMessages(user.id, chatId, merged);
          }
          return merged;
        });
        if (remoteChat.isOnline !== undefined) {
          setPartnerOnline(Boolean(remoteChat.isOnline));
        }
        if (remoteChat.lastSeen) {
          setPartnerLastSeen(remoteChat.lastSeen);
        }
        if (user?.id) {
          storageService.saveLastConversation(user.id, {
            chatId,
            partnerId: remoteChat.partnerId,
            name: remoteChat.name,
            avatar: remoteChat.avatar,
            avatarUrl: remoteChat.avatarUrl,
            avatarColor: remoteChat.avatarColor,
          });
        }
        apiService
          .markAsRead(chatId)
          .then(() => {
            socketService.emit("local:unread-sync", {});
          })
          .catch(() => {});
      }
    } catch (netErr) {
      let cached = [];
      if (user?.id) {
        cached = await storageService.getCachedMessages(user.id, chatId);
      }
      if (cached.length > 0) {
        setMessages((prev) => (prev.length > 0 ? prev : cached));
        setError("Showing cached messages. Unable to reach server.");
      } else {
        setError(netErr.message || "Failed to load messages. Tap retry.");
      }
    } finally {
      setLoading(false);
    }
  }, [chatId, user?.id]);

  useEffect(() => {
    setMessages([]);
    setChat(null);
    setLoading(true);
    if (user?.id) {
      storageService.getCachedMessages(user.id, chatId).then((cached) => {
        if (cached.length > 0) {
          setMessages((prev) => (prev.length > 0 ? prev : cached));
        }
      });
    }
    storageService.getDraft(chatId).then((draft) => {
      setInputText(draft);
    });
    loadChatData(true);

    NetInfo.fetch().then((state) => {
      setIsNetworkOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });

    const unsubFocus = navigation.addListener("focus", () => {
      notificationService.setActiveConversation(chatId);
      socketService.setActiveChat(chatId);
      loadChatData(false);
    });

    const unsubBlur = navigation.addListener("blur", () => {
      notificationService.clearActiveConversation();
      socketService.clearActiveChat(chatId);
    });

    return () => {
      unsubFocus();
      unsubBlur();
      notificationService.clearActiveConversation();
      socketService.clearActiveChat(chatId);
      Object.values(ackTimeoutsRef.current).forEach(clearTimeout);
      ackTimeoutsRef.current = {};
    };
  }, [loadChatData, chatId, navigation]);

  useEffect(() => {
    const backSub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (viewerImageUri) {
        setViewerImageUri(null);
        return true;
      }
      if (previewAsset) {
        setPreviewAsset(null);
        setPreviewCaption("");
        return true;
      }
      if (selectedMessageId) {
        setSelectedMessageId(null);
        return true;
      }
      return false;
    });
    return () => backSub.remove();
  }, [viewerImageUri, previewAsset, selectedMessageId]);

  useEffect(() => {
    const handleReceive = (data) => {
      if (Number(data.conversationId) === Number(chatId)) {
        const newMsg = data.message;
        setMessages((prev) => {
          const exists = prev.some(
            (m) =>
              m.id === newMsg.id ||
              (newMsg.client_msg_id && m.clientMsgId === newMsg.client_msg_id)
          );
          if (exists) return prev;
          const next = [...prev, newMsg];
          if (user?.id) {
            storageService.saveCachedMessages(user.id, chatId, next);
          }
          return next;
        });
        socketService.sendMarkAsRead(chatId);
        apiService.markAsRead(chatId).catch(() => {});
        if (isNearBottomRef.current) {
          scrollToBottom();
        }
      }
    };

    const handleAck = (data) => {
      const { clientMsgId, message } = data;
      if (ackTimeoutsRef.current[clientMsgId]) {
        clearTimeout(ackTimeoutsRef.current[clientMsgId]);
        delete ackTimeoutsRef.current[clientMsgId];
      }
      setMessages((prev) => {
        const next = prev.map((m) => {
          if (m.clientMsgId === clientMsgId || m.id === clientMsgId) {
            return {
              ...m,
              ...message,
              clientMsgId,
              status: message.status || "sent",
              errorMessage: null,
            };
          }
          return m;
        });
        if (user?.id) {
          storageService.saveCachedMessages(user.id, chatId, next);
        }
        return next;
      });
    };

    const handleMessageError = (data) => {
      const { clientMsgId, error: errMsg } = data;
      if (clientMsgId && ackTimeoutsRef.current[clientMsgId]) {
        clearTimeout(ackTimeoutsRef.current[clientMsgId]);
        delete ackTimeoutsRef.current[clientMsgId];
      }
      if (!clientMsgId) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.clientMsgId === clientMsgId || m.id === clientMsgId
            ? { ...m, status: "failed", errorMessage: errMsg || "Message failed to send" }
            : m
        )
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
            if (isMe && m.status !== "failed" && m.status !== "sending") {
              return { ...m, status: "read" };
            }
            return m;
          })
        );
      }
    };

    const handleReactionEvent = (data) => {
      if (Number(data.conversationId) === Number(chatId) && data.messageId) {
        setMessages((prev) =>
          prev.map((m) =>
            Number(m.id) === Number(data.messageId)
              ? { ...m, reaction: data.reaction || null }
              : m
          )
        );
      }
    };

    const handleConnectionChange = (data) => {
      const connected = Boolean(data?.isConnected);
      setIsSocketConnected(connected);
      if (connected) {
        socketService.setActiveChat(chatId);
        loadChatData(false);
      }
    };

    const handleForeground = () => {
      loadChatData(false);
    };

    const handleNetworkChange = (data) => {
      const online = Boolean(data?.isOnline);
      setIsNetworkOnline(online);
      if (online) {
        loadChatData(false);
      }
    };

    const unsubReceive = socketService.on("message:receive", handleReceive);
    const unsubAck = socketService.on("message:ack", handleAck);
    const unsubMsgErr = socketService.on("message:error", handleMessageError);
    const unsubTyping = socketService.on("typing", handleTypingEvent);
    const unsubPresence = socketService.on("presence", handlePresenceEvent);
    const unsubRead = socketService.on("message:read", handleReadEvent);
    const unsubReaction = socketService.on("message:reaction", handleReactionEvent);
    const unsubConn = socketService.on("connection:change", handleConnectionChange);
    const unsubFg = socketService.on("app:foreground", handleForeground);
    const unsubNet = socketService.on("network:change", handleNetworkChange);

    return () => {
      unsubReceive();
      unsubAck();
      unsubMsgErr();
      unsubTyping();
      unsubPresence();
      unsubRead();
      unsubReaction();
      unsubConn();
      unsubFg();
      unsubNet();
      if (partnerTypingTimeoutRef.current) {
        clearTimeout(partnerTypingTimeoutRef.current);
      }
    };
  }, [chatId, partnerId, user, loadChatData, scrollToBottom]);

  const handleInputChange = (text) => {
    setInputText(text);
    storageService.saveDraft(chatId, text);

    socketService.sendTypingStart(chatId);
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = setTimeout(() => {
      socketService.sendTypingStop(chatId);
    }, 1500);
  };

  const dispatchMessage = async (msgObj) => {
    const { clientMsgId, text, media_url, media_type, localAsset } = msgObj;
    let resolvedMediaUrl = media_url || null;
    let resolvedMediaType = media_type || null;

    try {
      if (localAsset && !resolvedMediaUrl) {
        const uploaded = await apiService.uploadMedia(
          localAsset.uri,
          localAsset.fileName,
          localAsset.mimeType
        );
        resolvedMediaUrl = uploaded.mediaUrl;
        resolvedMediaType = uploaded.mediaType || "image";
        setMessages((prev) =>
          prev.map((m) =>
            m.clientMsgId === clientMsgId
              ? { ...m, media_url: resolvedMediaUrl, media_type: resolvedMediaType }
              : m
          )
        );
      }

      const sentOverSocket = socketService.sendMessage(
        chatId,
        text,
        clientMsgId,
        resolvedMediaUrl,
        resolvedMediaType
      );

      if (sentOverSocket) {
        ackTimeoutsRef.current[clientMsgId] = setTimeout(async () => {
          delete ackTimeoutsRef.current[clientMsgId];
          try {
            const res = await apiService.sendMessage(chatId, {
              text,
              mediaUrl: resolvedMediaUrl,
              mediaType: resolvedMediaType,
              clientMsgId,
            });
            setMessages((prev) =>
              prev.map((m) =>
                m.clientMsgId === clientMsgId
                  ? { ...m, ...res, status: res.status || "sent", errorMessage: null }
                  : m
              )
            );
          } catch (fallbackErr) {
            setMessages((prev) =>
              prev.map((m) =>
                m.clientMsgId === clientMsgId
                  ? { ...m, status: "failed", errorMessage: fallbackErr.message || "Delivery timed out" }
                  : m
              )
            );
          }
        }, 6000);
      } else {
        const res = await apiService.sendMessage(chatId, {
          text,
          mediaUrl: resolvedMediaUrl,
          mediaType: resolvedMediaType,
          clientMsgId,
        });
        setMessages((prev) => {
          const next = prev.map((m) =>
            m.clientMsgId === clientMsgId
              ? { ...m, ...res, status: res.status || "sent", errorMessage: null }
              : m
          );
          if (user?.id) {
            storageService.saveCachedMessages(user.id, chatId, next);
          }
          return next;
        });
      }
    } catch (err) {
      setMessages((prev) => {
        const next = prev.map((m) =>
          m.clientMsgId === clientMsgId
            ? { ...m, status: "failed", errorMessage: err.message || "Failed to send" }
            : m
        );
        if (user?.id) {
          storageService.saveCachedMessages(user.id, chatId, next);
        }
        return next;
      });
    }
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

    const clientMsgId = `client-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const optimisticMessage = {
      id: clientMsgId,
      clientMsgId,
      conversation_id: chatId,
      sender: "me",
      sender_id: user?.id,
      text: trimmed,
      time: currentTime,
      status: "sending",
      created_at: Date.now(),
    };

    setMessages((prev) => [...prev, optimisticMessage]);
    setInputText("");
    storageService.clearDraft(chatId);
    scrollToBottom();

    await dispatchMessage(optimisticMessage);
  };

  const handleRetryMessage = async (msg) => {
    if (msg.status !== "failed") return;
    setMessages((prev) =>
      prev.map((m) =>
        m.clientMsgId === msg.clientMsgId || m.id === msg.id
          ? { ...m, status: "sending", errorMessage: null }
          : m
      )
    );
    await dispatchMessage(msg);
  };

  const handlePickGallery = async () => {
    const res = await mediaService.pickFromGallery({ allowsEditing: false, quality: 0.8 });
    if (res.status === "picked" && res.asset) {
      setPreviewAsset(res.asset);
      setPreviewCaption("");
    }
  };

  const handleOpenCamera = async () => {
    const res = await mediaService.captureWithCamera(
      { allowsEditing: false, quality: 0.8 },
      handlePickGallery
    );
    if (res.status === "picked" && res.asset) {
      setPreviewAsset(res.asset);
      setPreviewCaption("");
    }
  };

  const handleOpenAttachmentMenu = () => {
    Alert.alert("Share Media", "Choose how to attach a photo", [
      { text: "Take Photo (Camera)", onPress: handleOpenCamera },
      { text: "Choose from Gallery", onPress: handlePickGallery },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const handleConfirmSendMedia = async () => {
    if (!previewAsset || sendingMedia) return;
    const asset = previewAsset;
    const caption = previewCaption.trim();

    setPreviewAsset(null);
    setPreviewCaption("");
    setSendingMedia(false);

    const currentTime = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const clientMsgId = `client-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const optimisticMediaMsg = {
      id: clientMsgId,
      clientMsgId,
      conversation_id: chatId,
      sender: "me",
      sender_id: user?.id,
      text: caption,
      media_type: "image",
      localPreviewUri: asset.uri,
      localAsset: asset,
      time: currentTime,
      status: "sending",
      created_at: Date.now(),
    };

    setMessages((prev) => [...prev, optimisticMediaMsg]);
    scrollToBottom();

    await dispatchMessage(optimisticMediaMsg);
  };

  const handleMessagePress = (msg) => {
    if (msg.status === "failed") {
      Alert.alert(
        "Message Not Sent",
        msg.errorMessage || "Unable to deliver this message.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Retry Send", onPress: () => handleRetryMessage(msg) },
        ]
      );
      return;
    }
    setSelectedMessageId(selectedMessageId === msg.id ? null : msg.id);
  };

  const handleAddReaction = (emoji) => {
    if (!selectedMessageId) return;
    const targetMsg = messages.find((m) => m.id === selectedMessageId);
    const nextReaction = targetMsg?.reaction === emoji ? null : emoji;
    setMessages((prev) => {
      const next = prev.map((m) =>
        m.id === selectedMessageId ? { ...m, reaction: nextReaction } : m
      );
      if (user?.id) {
        storageService.saveCachedMessages(user.id, chatId, next);
      }
      return next;
    });
    if (typeof selectedMessageId === "number") {
      socketService.send({
        type: "message:reaction",
        conversationId: chatId,
        messageId: selectedMessageId,
        reaction: nextReaction,
      });
      apiService.updateMessageReaction(chatId, selectedMessageId, nextReaction).catch(() => {});
    }
    setSelectedMessageId(null);
  };

  const openPartnerProfile = () => {
    if (!partnerId) return;
    navigation.navigate("UserProfile", {
      user: {
        id: partnerId,
        chatId,
        name: displayName,
        username: chat?.partnerUsername,
        phone: chat?.partnerPhone,
        about: chat?.partnerAbout,
        avatar: chat?.avatar || initialAvatar,
        avatarUrl: chat?.avatarUrl || initialAvatarUrl,
        avatarColor: displayAvatarColor,
        isOnline: partnerOnline,
        lastSeen: partnerLastSeen,
      },
    });
  };

  const displayName = chat?.name || initialName || "Chat";
  const displayAvatarUrl = chat?.avatarUrl || initialAvatarUrl || null;
  const displayAvatarColor = chat?.avatarColor || initialAvatarColor;

  const renderStatusTicks = (status) => {
    if (status === "sending") {
      return <ActivityIndicator size={10} color="rgba(255,255,255,0.85)" style={styles.sendingSpinner} />;
    }
    if (status === "failed") {
      return <Text style={[styles.failedTick, { color: "#fecaca" }]}>!</Text>;
    }
    if (status === "read") {
      return <Text style={[styles.readTicks, { color: "#38bdf8" }]}>✓✓</Text>;
    }
    if (status === "delivered") {
      return <Text style={[styles.readTicks, { color: "rgba(255,255,255,0.8)" }]}>✓✓</Text>;
    }
    return <Text style={[styles.readTicks, { color: "rgba(255,255,255,0.65)" }]}>✓</Text>;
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
      edges={["top", "bottom", "left", "right"]}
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

        <Pressable style={styles.headerProfile} onPress={openPartnerProfile}>
          <Avatar
            text={displayName}
            imageUrl={displayAvatarUrl}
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

        <IconButton icon="ℹ️" size={34} onPress={openPartnerProfile} />
      </View>

      {!isNetworkOnline || !isSocketConnected ? (
        <View
          style={[
            styles.connectionBar,
            { backgroundColor: !isNetworkOnline ? "#fee2e2" : "#fef3c7" },
          ]}
        >
          <Text
            style={[
              styles.connectionText,
              { color: !isNetworkOnline ? "#991b1b" : "#92400e" },
            ]}
          >
            {!isNetworkOnline
              ? "Offline — check your internet connection"
              : "Reconnecting to live messaging..."}
          </Text>
        </View>
      ) : null}

      {error ? (
        <ErrorBanner
          message={error}
          onRetry={() => loadChatData(false)}
          onDismiss={() => setError(null)}
        />
      ) : null}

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
          keyExtractor={(item, index) => String(item.clientMsgId || item.id || index)}
          contentContainerStyle={[styles.messagesList, { padding: spacing.md }]}
          onScroll={(e) => {
            const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
            isNearBottomRef.current =
              layoutMeasurement.height + contentOffset.y >= contentSize.height - 80;
          }}
          scrollEventThrottle={100}
          onContentSizeChange={() => {
            if (isNearBottomRef.current) {
              scrollToBottom(false);
            }
          }}
          renderItem={({ item }) => {
            const isMe =
              item.sender === "me" ||
              (user && (item.sender_id === user.id || item.sender === user.username));
            const isSelected = selectedMessageId === item.id;
            const isFailed = item.status === "failed";
            const imageUri = getImageUri(item);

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
                      backgroundColor: isFailed
                        ? "#dc2626"
                        : isMe
                        ? colors.chatMine
                        : colors.chatTheirs,
                      borderColor: isSelected ? colors.accent : "transparent",
                      borderWidth: isSelected ? 2 : 0,
                      opacity: item.status === "sending" ? 0.85 : 1,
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

                  {imageUri ? (
                    <Pressable
                      onPress={() => setViewerImageUri(imageUri)}
                      style={styles.imageWrapper}
                    >
                      {failedImages[imageUri] ? (
                        <View style={[styles.imageFallback, { backgroundColor: colors.surfaceSubtle }]}>
                          <Text style={[styles.imageFallbackText, { color: colors.textSecondary }]}>
                            Image unavailable
                          </Text>
                        </View>
                      ) : (
                        <Image
                          source={{ uri: imageUri }}
                          style={styles.messageImage}
                          resizeMode="cover"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [imageUri]: true }))
                          }
                        />
                      )}
                    </Pressable>
                  ) : null}

                  {item.text ? (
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
                  ) : null}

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
                      {item.status === "sending" ? "Sending · " : ""}
                      {item.time}
                    </Text>
                    {isMe && renderStatusTicks(item.status)}
                  </View>
                </View>

                {isFailed ? (
                  <Pressable onPress={() => handleRetryMessage(item)} style={styles.retryRow}>
                    <Text style={[styles.retryLabel, { color: colors.danger }]}>
                      Failed to send · Tap to retry
                    </Text>
                  </Pressable>
                ) : null}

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
              <Avatar
                text={displayName}
                imageUrl={displayAvatarUrl}
                size={68}
                backgroundColor={displayAvatarColor}
              />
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
                Send a message or photo to start this real-time conversation.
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
          <IconButton icon="📎" size={34} onPress={handleOpenAttachmentMenu} />
          <IconButton icon="📷" size={34} onPress={handleOpenCamera} />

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

      <Modal
        visible={Boolean(previewAsset)}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setPreviewAsset(null)}
      >
        <SafeAreaView style={[styles.previewModal, { backgroundColor: "#0f172a" }]}>
          <View style={styles.previewHeader}>
            <Pressable
              onPress={() => {
                setPreviewAsset(null);
                setPreviewCaption("");
              }}
              style={styles.previewHeaderBtn}
            >
              <Text style={styles.previewHeaderBtnText}>✕ Cancel</Text>
            </Pressable>
            <Text style={styles.previewTitle}>Preview Media</Text>
            <Pressable
              onPress={() => {
                setPreviewAsset(null);
                handleOpenAttachmentMenu();
              }}
              style={styles.previewHeaderBtn}
            >
              <Text style={styles.previewHeaderBtnText}>Retake</Text>
            </Pressable>
          </View>

          <View style={styles.previewImageWrap}>
            {previewAsset ? (
              <Image
                source={{ uri: previewAsset.uri }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            ) : null}
          </View>

          <View style={styles.previewFooter}>
            <TextInput
              style={styles.previewCaptionInput}
              placeholder="Add a caption (optional)..."
              placeholderTextColor="#94a3b8"
              value={previewCaption}
              onChangeText={setPreviewCaption}
              maxLength={300}
            />
            <Pressable onPress={handleConfirmSendMedia} style={styles.previewSendBtn}>
              <Text style={styles.previewSendText}>Send ➤</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>

      <Modal
        visible={Boolean(viewerImageUri)}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setViewerImageUri(null)}
      >
        <SafeAreaView style={styles.viewerOverlay}>
          <Pressable style={styles.viewerCloseBtn} onPress={() => setViewerImageUri(null)}>
            <Text style={styles.viewerCloseText}>✕ Close</Text>
          </Pressable>
          {viewerImageUri ? (
            <Image
              source={{ uri: viewerImageUri }}
              style={styles.viewerImage}
              resizeMode="contain"
            />
          ) : null}
        </SafeAreaView>
      </Modal>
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
  connectionBar: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  connectionText: {
    fontSize: 12,
    fontWeight: "600",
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
    marginBottom: 4,
  },
  imageWrapper: {
    marginBottom: 6,
    borderRadius: 12,
    overflow: "hidden",
  },
  messageImage: {
    width: 220,
    height: 220,
    borderRadius: 12,
  },
  imageFallback: {
    width: 220,
    height: 120,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  imageFallbackText: {
    fontSize: 12,
    fontWeight: "600",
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
  failedTick: {
    fontSize: 13,
    fontWeight: "900",
    marginLeft: 6,
  },
  sendingSpinner: {
    marginLeft: 6,
  },
  retryRow: {
    alignSelf: "flex-end",
    marginTop: 3,
    paddingHorizontal: 4,
  },
  retryLabel: {
    fontSize: 11,
    fontWeight: "700",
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
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    marginHorizontal: 6,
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
  previewModal: {
    flex: 1,
    justifyContent: "space-between",
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  previewHeaderBtn: {
    padding: 6,
  },
  previewHeaderBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
  },
  previewTitle: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  previewImageWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 12,
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  previewFooter: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#1e293b",
    gap: 10,
  },
  previewCaptionInput: {
    flex: 1,
    backgroundColor: "#334155",
    color: "#ffffff",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  previewSendBtn: {
    backgroundColor: "#1f7aec",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  previewSendText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
  },
  viewerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
    alignItems: "center",
  },
  viewerCloseBtn: {
    position: "absolute",
    top: 48,
    right: 20,
    zIndex: 10,
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  viewerCloseText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
  },
  viewerImage: {
    width: "95%",
    height: "80%",
  },
});
