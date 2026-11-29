import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  RefreshControl,
  Alert,
} from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import { storageService } from "../services/storageService";
import { socketService } from "../services/socketService";
import { notificationService } from "../services/notificationService";
import { SwipeableChatItem } from "../components/chat/SwipeableChatItem";
import {
  ScreenContainer,
  SearchBar,
  LoadingIndicator,
  EmptyState,
  ErrorBanner,
  IconButton,
} from "../components/common";

function formatIncomingPreview(message) {
  if (!message) return "No messages yet";
  if (message.media_type === "image") {
    return message.text ? `📷 ${message.text}` : "📷 Photo";
  }
  return message.text || "No messages yet";
}

export default function ChatListScreen({ navigation }) {
  const { colors, fontSize, isDarkMode, toggleTheme } = useTheme();
  const { user, token, isAuthenticated, updateSettings } = useAuth();

  const [chats, setChats] = useState([]);
  const [lastConversation, setLastConversation] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [typingMap, setTypingMap] = useState({});
  const [isNetworkOnline, setIsNetworkOnline] = useState(true);
  const [isSocketConnected, setIsSocketConnected] = useState(socketService.isConnected);

  const typingTimeoutRef = useRef({});

  const loadChats = useCallback(async () => {
    try {
      setError(null);
      if (user?.id) {
        storageService.getLastConversation(user.id).then((saved) => {
          setLastConversation(saved);
        });
      }
      if (isAuthenticated && user?.id) {
        try {
          const remoteData = await apiService.getChats();
          setChats(remoteData);
          await storageService.saveCachedChats(user.id, remoteData);
          const totalUnread = remoteData.reduce(
            (acc, c) => acc + (Number(c.unreadCount) || 0),
            0
          );
          socketService.emit("local:unread-sync", { unreadCount: totalUnread });
          return;
        } catch (netErr) {
          const cached = await storageService.getCachedChats(user.id);
          setChats(cached);
          setError(
            cached.length > 0
              ? "Offline mode: showing cached conversations."
              : netErr.message || "Failed to load conversations."
          );
          return;
        }
      }
      setChats([]);
    } catch (err) {
      setError("Failed to load conversations. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    loadChats();
    NetInfo.fetch().then((state) => {
      setIsNetworkOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    const unsubscribe = navigation.addListener("focus", () => {
      loadChats();
    });
    return unsubscribe;
  }, [navigation, loadChats]);

  useEffect(() => {
    if (isAuthenticated && user && token) {
      socketService.connect(token, user.id);
      notificationService.registerForPushNotificationsAsync();
    }
  }, [isAuthenticated, user, token]);

  useEffect(() => {
    const handleReceiveMessage = (data) => {
      const { conversationId, message } = data;
      setChats((prevChats) => {
        const existingIndex = prevChats.findIndex((c) => Number(c.id) === Number(conversationId));
        if (existingIndex >= 0) {
          const updatedChat = {
            ...prevChats[existingIndex],
            lastMessage: formatIncomingPreview(message),
            lastTime: message.time,
            unreadCount: (Number(prevChats[existingIndex].unreadCount) || 0) + 1,
            updatedAt: message.created_at || Date.now(),
          };
          const next = [...prevChats];
          next.splice(existingIndex, 1);
          return [updatedChat, ...next];
        }
        loadChats();
        return prevChats;
      });
    };

    const handleTyping = (data) => {
      const { conversationId, isTyping } = data;
      setTypingMap((prev) => ({
        ...prev,
        [conversationId]: isTyping,
      }));

      if (isTyping) {
        if (typingTimeoutRef.current[conversationId]) {
          clearTimeout(typingTimeoutRef.current[conversationId]);
        }
        typingTimeoutRef.current[conversationId] = setTimeout(() => {
          setTypingMap((prev) => ({
            ...prev,
            [conversationId]: false,
          }));
        }, 3000);
      }
    };

    const handlePresence = (data) => {
      const { userId, isOnline, lastSeen } = data;
      setChats((prev) =>
        prev.map((c) => {
          if (Number(c.partnerId) === Number(userId)) {
            return {
              ...c,
              isOnline,
              lastSeen: isOnline ? "Online" : lastSeen || c.lastSeen,
            };
          }
          return c;
        })
      );
    };

    const handleRead = (data) => {
      const { conversationId, readerId } = data;
      setChats((prev) =>
        prev.map((c) => {
          if (Number(c.id) === Number(conversationId)) {
            if (readerId && Number(readerId) !== Number(user?.id)) {
              return { ...c, lastMessageStatus: "read" };
            }
            return { ...c, unreadCount: 0 };
          }
          return c;
        })
      );
    };

    const handleConnectionChange = (data) => {
      const connected = Boolean(data?.isConnected);
      setIsSocketConnected(connected);
      if (connected) {
        loadChats();
      }
    };

    const handleForeground = () => {
      loadChats();
    };

    const handleNetworkChange = (data) => {
      const online = Boolean(data?.isOnline);
      setIsNetworkOnline(online);
      if (online) {
        loadChats();
      }
    };

    const unsubMsg = socketService.on("message:receive", handleReceiveMessage);
    const unsubTyping = socketService.on("typing", handleTyping);
    const unsubPresence = socketService.on("presence", handlePresence);
    const unsubRead = socketService.on("message:read", handleRead);
    const unsubConn = socketService.on("connection:change", handleConnectionChange);
    const unsubFg = socketService.on("app:foreground", handleForeground);
    const unsubNet = socketService.on("network:change", handleNetworkChange);

    return () => {
      unsubMsg();
      unsubTyping();
      unsubPresence();
      unsubRead();
      unsubConn();
      unsubFg();
      unsubNet();
    };
  }, [loadChats]);

  const onRefresh = () => {
    setRefreshing(true);
    loadChats();
  };

  const handleTogglePin = async (chat) => {
    const nextPinned = !chat.isPinned;
    setChats((prev) =>
      prev.map((c) => (c.id === chat.id ? { ...c, isPinned: nextPinned } : c))
    );
    try {
      await apiService.updateChatMeta(chat.id, { is_pinned: nextPinned });
    } catch (e) {
      setError("Failed to update pin status.");
    }
  };

  const handleToggleMute = async (chat) => {
    const nextMuted = !chat.isMuted;
    setChats((prev) =>
      prev.map((c) => (c.id === chat.id ? { ...c, isMuted: nextMuted } : c))
    );
    try {
      await apiService.updateChatMeta(chat.id, { is_muted: nextMuted });
    } catch (e) {
      setError("Failed to update mute status.");
    }
  };

  const handleArchive = async (chat) => {
    const nextArchived = !chat.isArchived;
    setChats((prev) =>
      prev.map((c) => (c.id === chat.id ? { ...c, isArchived: nextArchived } : c))
    );
    try {
      await apiService.updateChatMeta(chat.id, { is_archived: nextArchived });
    } catch (e) {
      setError("Failed to archive conversation.");
    }
  };

  const handleDelete = (chat) => {
    Alert.alert(
      "Delete Conversation",
      `Are you sure you want to delete your conversation with ${chat.name}? This will remove it from your chat list.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setChats((prev) => prev.filter((c) => c.id !== chat.id));
            try {
              await apiService.deleteChat(chat.id);
            } catch (e) {
              setError("Failed to delete conversation on server.");
              loadChats();
            }
          },
        },
      ]
    );
  };

  const activeChatsList = chats.filter((c) => !c.isArchived);

  const filteredChats = activeChatsList.filter((chat) => {
    const matchesFilter =
      activeFilter === "unread" ? (Number(chat.unreadCount) || 0) > 0 : true;

    if (!matchesFilter) return false;

    if (!searchQuery.trim()) return true;

    const query = searchQuery.toLowerCase().trim();
    const nameMatches = chat.name.toLowerCase().includes(query);
    const messageMatches = (chat.lastMessage || "").toLowerCase().includes(query);

    return nameMatches || messageMatches;
  });

  filteredChats.sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });

  const unreadTotal = activeChatsList.reduce(
    (acc, curr) => acc + (Number(curr.unreadCount) || 0),
    0
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <View>
          <Text
            style={[
              styles.headerTitle,
              { color: colors.text, fontSize: fontSize.display },
            ]}
          >
            Chats
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            {user ? `${user.name} • ` : ""}
            {activeChatsList.length} conversations
          </Text>
        </View>

        <View style={styles.headerActions}>
          <IconButton
            icon={isDarkMode ? "☀️" : "🌙"}
            onPress={async () => {
              const nextDark = !isDarkMode;
              await toggleTheme();
              updateSettings({ dark_mode: nextDark ? 1 : 0 }).catch(() => {});
            }}
            size={38}
            style={styles.headerIcon}
          />
          <IconButton
            icon="✏️"
            variant="filled"
            onPress={() => navigation.navigate("NewChatModal")}
            size={38}
          />
        </View>
      </View>

      {!isNetworkOnline || !isSocketConnected ? (
        <View
          style={[
            styles.connectionBanner,
            { backgroundColor: !isNetworkOnline ? "#fee2e2" : "#fef3c7" },
          ]}
        >
          <Text
            style={[
              styles.connectionText,
              { color: !isNetworkOnline ? "#991b1b" : "#92400e" },
            ]}
          >
            {!isNetworkOnline ? "Offline mode" : "Connecting to live updates..."}
          </Text>
        </View>
      ) : null}

      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search chats or messages..."
      />

      <View style={styles.filtersContainer}>
        <Pressable
          onPress={() => setActiveFilter("all")}
          style={[
            styles.filterChip,
            {
              backgroundColor:
                activeFilter === "all" ? colors.primary : colors.surfaceSubtle,
            },
          ]}
        >
          <Text
            style={[
              styles.filterText,
              {
                color: activeFilter === "all" ? "#ffffff" : colors.textSecondary,
                fontWeight: activeFilter === "all" ? "700" : "500",
              },
            ]}
          >
            All ({activeChatsList.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveFilter("unread")}
          style={[
            styles.filterChip,
            {
              backgroundColor:
                activeFilter === "unread" ? colors.primary : colors.surfaceSubtle,
            },
          ]}
        >
            <Text
              style={[
                styles.filterText,
                {
                  color:
                    activeFilter === "unread" ? "#ffffff" : colors.textSecondary,
                  fontWeight: activeFilter === "unread" ? "700" : "500",
                },
              ]}
            >
              Unread ({unreadTotal})
            </Text>
          </Pressable>

          {lastConversation?.chatId &&
          chats.some((c) => Number(c.id) === Number(lastConversation.chatId)) ? (
            <Pressable
              onPress={() =>
                navigation.navigate("IndividualChat", {
                  chatId: lastConversation.chatId,
                  partnerId: lastConversation.partnerId,
                  name: lastConversation.name,
                  avatar: lastConversation.avatar,
                  avatarUrl: lastConversation.avatarUrl,
                  avatarColor: lastConversation.avatarColor,
                })
              }
              style={[
                styles.filterChip,
                {
                  backgroundColor: colors.primaryLight,
                  marginLeft: "auto",
                  marginRight: 0,
                },
              ]}
            >
              <Text style={[styles.filterText, { color: colors.primary, fontWeight: "700" }]}>
                Resume: {lastConversation.name?.split(" ")[0]} ➔
              </Text>
            </Pressable>
          ) : null}
        </View>
    </View>
  );

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingIndicator message="Loading conversations..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      {renderHeader()}

      {error ? (
        <ErrorBanner
          message={error}
          onRetry={loadChats}
          onDismiss={() => setError(null)}
        />
      ) : null}

      <FlatList
        data={filteredChats}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <SwipeableChatItem
            chat={item}
            isTyping={Boolean(typingMap[item.id])}
            onPress={() =>
              navigation.navigate("IndividualChat", {
                chatId: item.id,
                partnerId: item.partnerId,
                name: item.name,
                avatar: item.avatar,
                avatarUrl: item.avatarUrl,
                avatarColor: item.avatarColor,
                isOnline: item.isOnline,
                lastSeen: item.lastSeen,
              })
            }
            onPin={handleTogglePin}
            onMute={handleToggleMute}
            onArchive={handleArchive}
            onDelete={handleDelete}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={
          filteredChats.length === 0 ? styles.emptyContainer : styles.listContent
        }
        ListEmptyComponent={
          <EmptyState
            icon="💬"
            title={searchQuery ? "No matching chats" : "No conversations yet"}
            description={
              searchQuery
                ? `No conversations match "${searchQuery}". Try a different keyword.`
                : "Start a new conversation with your contacts today."
            }
            actionLabel="Start New Chat"
            onAction={() => navigation.navigate("NewChatModal")}
          />
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 6,
  },
  headerTitle: {
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2,
    fontWeight: "500",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerIcon: {
    marginRight: 6,
  },
  connectionBanner: {
    marginHorizontal: 20,
    marginBottom: 4,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  connectionText: {
    fontSize: 12,
    fontWeight: "600",
  },
  filtersContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginTop: 6,
    marginBottom: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
  },
  filterText: {
    fontSize: 13,
  },
  listContent: {
    paddingBottom: 20,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: "center",
  },
});
