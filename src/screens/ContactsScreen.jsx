import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  RefreshControl,
  Alert,
  TextInput,
} from "react-native";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import {
  ScreenContainer,
  Avatar,
  LoadingIndicator,
  EmptyState,
  ErrorBanner,
} from "../components/common";

const AVATAR_COLORS = [
  "#1f7aec", "#10b981", "#f59e0b", "#ef4444",
  "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16",
];

function getAvatarColor(str) {
  if (!str) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function ContactsScreen({ navigation }) {
  const { colors, fontSize } = useTheme();
  const { user } = useAuth();

  const [users, setUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadUsers = useCallback(async () => {
    try {
      setError(null);
      const results = await apiService.searchUsers("");
      const filtered = results.filter((u) => u.id !== user?.id);
      setUsers(filtered);
    } catch (e) {
      setUsers([]);
      setError(e.message || "Failed to load contacts.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadUsers();
    const unsubscribe = navigation.addListener("focus", loadUsers);
    return unsubscribe;
  }, [navigation, loadUsers]);

  const onRefresh = () => {
    setRefreshing(true);
    loadUsers();
  };

  const handleSearch = useCallback(async (query) => {
    setSearchQuery(query);
    if (!query.trim()) {
      loadUsers();
      return;
    }
    setSearchLoading(true);
    setError(null);
    try {
      const results = await apiService.searchUsers(query.trim());
      const filtered = results.filter((u) => u.id !== user?.id);
      setUsers(filtered);
    } catch (e) {
      setError(e.message || "Search failed. Please try again.");
    } finally {
      setSearchLoading(false);
    }
  }, [user?.id, loadUsers]);

  const handleStartChat = async (contact) => {
    const contactName = contact.name || contact.username;
    const contactColor = contact.avatar_color || getAvatarColor(contact.username);
    try {
      const chat = await apiService.createChat(contact.id, contact.username);
      navigation.navigate("IndividualChat", {
        chatId: chat.id,
        name: contactName,
        partnerId: contact.id,
        avatar: contact.avatar,
        avatarUrl: contact.avatar_url,
        avatarColor: contactColor,
        isOnline: Boolean(contact.online),
        lastSeen: contact.last_seen,
      });
    } catch (e) {
      Alert.alert("Error", "Could not start conversation. Please try again.");
    }
  };

  const handleViewProfile = (contact) => {
    const contactName = contact.name || contact.username;
    const contactColor = contact.avatar_color || getAvatarColor(contact.username);
    navigation.navigate("UserProfile", {
      user: {
        id: contact.id,
        name: contactName,
        username: contact.username,
        phone: contact.phone,
        about: contact.about,
        avatar: contact.avatar,
        avatarUrl: contact.avatar_url,
        avatarColor: contactColor,
        isOnline: Boolean(contact.online),
        lastSeen: contact.last_seen,
      },
    });
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingIndicator message="Loading contacts..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={[styles.headerTitle, { color: colors.text, fontSize: fontSize.display }]}>
            Contacts
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            {users.length} {users.length === 1 ? "person" : "people"} available
          </Text>
        </View>

        <View style={[styles.searchContainer, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search by name or username..."
            placeholderTextColor={colors.inputPlaceholder}
            value={searchQuery}
            onChangeText={handleSearch}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => handleSearch("")}>
              <Text style={[styles.clearIcon, { color: colors.textMuted }]}>✕</Text>
            </Pressable>
          )}
        </View>
      </View>

      {error ? (
        <ErrorBanner
          message={error}
          onRetry={() => (searchQuery ? handleSearch(searchQuery) : loadUsers())}
          onDismiss={() => setError(null)}
        />
      ) : null}

      {searchLoading ? (
        <LoadingIndicator message="Searching..." />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => {
            const contactName = item.name || item.username || "User";
            const contactColor = item.avatar_color || getAvatarColor(item.username);
            const isOnline = Boolean(item.online);

            return (
              <Pressable
                style={({ pressed }) => [
                  styles.contactItem,
                  {
                    backgroundColor: pressed ? colors.surfaceSubtle : colors.card,
                    borderBottomColor: colors.borderLight,
                  },
                ]}
                onPress={() => handleStartChat(item)}
                onLongPress={() => handleViewProfile(item)}
              >
                <Avatar
                  text={contactName}
                  imageUrl={item.avatar_url}
                  size={50}
                  backgroundColor={contactColor}
                  isOnline={isOnline}
                />

                <View style={styles.contactDetails}>
                  <Text style={[styles.contactName, { color: colors.text, fontSize: fontSize.body }]}>
                    {contactName}
                  </Text>
                  <Text style={[styles.contactUsername, { color: colors.textSecondary, fontSize: fontSize.caption }]}>
                    @{item.username}
                  </Text>
                  {item.about ? (
                    <Text style={[styles.contactAbout, { color: colors.textMuted, fontSize: fontSize.caption }]} numberOfLines={1}>
                      {item.about}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.contactActions}>
                  <Pressable
                    style={[styles.infoBtn, { backgroundColor: colors.surfaceSubtle }]}
                    onPress={() => handleViewProfile(item)}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  >
                    <Text style={[styles.infoBtnText, { color: colors.textSecondary }]}>Info</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.chatBtn, { backgroundColor: colors.primaryLight }]}
                    onPress={() => handleStartChat(item)}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
                  >
                    <Text style={[styles.chatBtnText, { color: colors.primary }]}>Message</Text>
                  </Pressable>
                </View>
              </Pressable>
            );
          }}
          contentContainerStyle={
            users.length === 0 ? styles.emptyContainer : styles.listContent
          }
          ListEmptyComponent={
            <EmptyState
              icon="👥"
              title={searchQuery ? "No users found" : "No contacts available"}
              description={
                searchQuery
                  ? `No users match "${searchQuery}". Try a different name.`
                  : "No other users are registered yet. Share the app with friends!"
              }
            />
          }
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: 8,
    paddingBottom: 8,
  },
  headerTop: {
    paddingHorizontal: 20,
    marginBottom: 12,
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
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 2,
  },
  clearIcon: {
    fontSize: 14,
    paddingLeft: 8,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  contactDetails: {
    flex: 1,
    marginLeft: 14,
  },
  contactName: {
    fontWeight: "700",
  },
  contactUsername: {
    marginTop: 1,
    fontWeight: "500",
  },
  contactAbout: {
    marginTop: 2,
  },
  contactActions: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 8,
    gap: 6,
  },
  infoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 18,
  },
  infoBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  chatBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  chatBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  listContent: {
    paddingBottom: 20,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: "center",
  },
});
