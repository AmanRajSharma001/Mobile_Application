import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  RefreshControl,
} from "react-native";
import { useTheme } from "../theme";
import { storageService } from "../services/storageService";
import { ChatItem } from "../components/chat/ChatItem";
import {
  ScreenContainer,
  SearchBar,
  LoadingIndicator,
  EmptyState,
  ErrorBanner,
  IconButton,
} from "../components/common";

export default function ChatListScreen({ navigation }) {
  const { colors, spacing, fontSize, fontWeight, isDarkMode, toggleTheme } = useTheme();

  const [chats, setChats] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadChats = useCallback(async () => {
    try {
      setError(null);
      const data = await storageService.getChats();
      setChats(data);
    } catch (err) {
      setError("Failed to load conversations. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadChats();
    const unsubscribe = navigation.addListener("focus", () => {
      loadChats();
    });
    return unsubscribe;
  }, [navigation, loadChats]);

  const onRefresh = () => {
    setRefreshing(true);
    loadChats();
  };

  const filteredChats = chats.filter((chat) => {
    const matchesFilter =
      activeFilter === "unread" ? (Number(chat.unreadCount) || 0) > 0 : true;

    if (!matchesFilter) return false;

    if (!searchQuery.trim()) return true;

    const query = searchQuery.toLowerCase().trim();
    const nameMatches = chat.name.toLowerCase().includes(query);
    const messageMatches = (chat.messages || []).some((m) =>
      m.text.toLowerCase().includes(query)
    );

    return nameMatches || messageMatches;
  });

  const unreadTotal = chats.reduce(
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
            {chats.length} active discussions
          </Text>
        </View>

        <View style={styles.headerActions}>
          <IconButton
            icon={isDarkMode ? "☀️" : "🌙"}
            onPress={toggleTheme}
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
            All ({chats.length})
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
          <ChatItem
            chat={item}
            onPress={() =>
              navigation.navigate("IndividualChat", {
                chatId: item.id,
                name: item.name,
                avatar: item.avatar,
              })
            }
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
