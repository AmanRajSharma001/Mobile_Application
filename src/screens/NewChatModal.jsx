import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useTheme } from "../theme";
import { apiService } from "../services/apiService";
import { storageService } from "../services/storageService";
import {
  Avatar,
  SearchBar,
  LoadingIndicator,
  EmptyState,
  ErrorBanner,
} from "../components/common";

export default function NewChatModal({ navigation }) {
  const { colors, spacing, fontSize, fontWeight } = useTheme();

  const [searchQuery, setSearchQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [startingChatId, setStartingChatId] = useState(null);
  const [error, setError] = useState(null);

  const fetchUsers = useCallback(async (query = "") => {
    try {
      setError(null);
      const data = await apiService.searchUsers(query);
      setUsers(data);
    } catch (err) {
      try {
        const contacts = await storageService.getContacts();
        const filtered = contacts.filter((c) =>
          !query.trim() || c.name.toLowerCase().includes(query.toLowerCase().trim())
        );
        setUsers(filtered);
      } catch (e) {
        setError("Failed to discover users.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers("");
  }, [fetchUsers]);

  const handleSearchChange = (text) => {
    setSearchQuery(text);
    fetchUsers(text);
  };

  const handleSelectUser = async (targetUser) => {
    setStartingChatId(targetUser.id);
    try {
      const conv = await apiService.createChat(targetUser.id, targetUser.username);
      navigation.goBack();
      navigation.navigate("IndividualChat", {
        chatId: conv.id,
        partnerId: targetUser.id,
        name: targetUser.name,
        avatar: targetUser.avatar,
        avatarUrl: targetUser.avatar_url,
        avatarColor: targetUser.avatar_color,
        isOnline: Boolean(targetUser.online),
        lastSeen: targetUser.last_seen,
      });
    } catch (err) {
      try {
        const chat = await storageService.createChat({
          name: targetUser.name,
        });
        navigation.goBack();
        navigation.navigate("IndividualChat", {
          chatId: chat.id,
          name: chat.name,
          avatar: chat.avatar,
        });
      } catch (fallbackErr) {
        setError(err.message || "Failed to start conversation.");
      }
    } finally {
      setStartingChatId(null);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={[styles.searchSection, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <SearchBar
          value={searchQuery}
          onChangeText={handleSearchChange}
          placeholder="Search by name, username or phone..."
        />
      </View>

      {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

      {loading ? (
        <LoadingIndicator message="Finding users..." />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={users.length === 0 ? styles.emptyContainer : styles.listContent}
          renderItem={({ item }) => {
            const isStarting = startingChatId === item.id;
            return (
              <Pressable
                onPress={() => handleSelectUser(item)}
                disabled={isStarting}
                style={({ pressed }) => [
                  styles.userRow,
                  {
                    backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                    borderBottomColor: colors.border,
                    opacity: isStarting ? 0.6 : 1,
                  },
                ]}
              >
                <Avatar
                  text={item.name}
                  imageUrl={item.avatar_url}
                  size={46}
                  isOnline={Boolean(item.online)}
                  backgroundColor={item.avatar_color}
                />
                <View style={styles.userInfo}>
                  <View style={styles.nameRow}>
                    <Text
                      style={[
                        styles.userName,
                        { color: colors.text, fontSize: fontSize.subhead, fontWeight: fontWeight.semibold },
                      ]}
                    >
                      {item.name}
                    </Text>
                    {item.username ? (
                      <Text style={[styles.userHandle, { color: colors.textSecondary, fontSize: fontSize.caption }]}>
                        @{item.username}
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={[styles.userAbout, { color: colors.textSecondary, fontSize: fontSize.small }]}
                    numberOfLines={1}
                  >
                    {item.about || "Available"}
                  </Text>
                </View>
                <Text style={[styles.actionBadge, { color: colors.primary }]}>
                  {isStarting ? "Opening..." : "Chat ➔"}
                </Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="🔍"
              title="No users found"
              description={`No registered users match "${searchQuery}".`}
            />
          }
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchSection: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: "center",
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  userName: {
    fontWeight: "600",
  },
  userHandle: {
    fontStyle: "italic",
  },
  userAbout: {
    marginTop: 2,
  },
  actionBadge: {
    fontWeight: "700",
    fontSize: 13,
    marginLeft: 8,
  },
});
