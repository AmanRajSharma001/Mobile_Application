import React, { useState, useEffect, useCallback } from "react";
import { StyleSheet, View, Text, FlatList, Pressable, Alert } from "react-native";
import { useTheme } from "../theme";
import { apiService } from "../services/apiService";
import { Avatar, IconButton, EmptyState, LoadingIndicator, ErrorBanner, ScreenContainer } from "../components/common";

export default function BlockedUsersScreen({ navigation }) {
  const { colors, fontSize } = useTheme();

  const [blockedUsers, setBlockedUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadBlocked = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const data = await apiService.getBlockedUsers();
      setBlockedUsers(data);
    } catch (e) {
      setBlockedUsers([]);
      setError(e.message || "Failed to load blocked contacts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBlocked();
  }, [loadBlocked]);

  const handleUnblock = (targetUser) => {
    Alert.alert(
      "Unblock User",
      `Are you sure you want to unblock ${targetUser.name}? They will be able to send you messages again.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unblock",
          onPress: async () => {
            setBlockedUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
            try {
              await apiService.unblockUser(targetUser.id);
            } catch (e) {
              setError("Could not unblock user.");
              loadBlocked();
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingIndicator message="Loading blocked contacts..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <IconButton icon="←" size={36} onPress={() => navigation.goBack()} />
        <Text style={[styles.headerTitle, { color: colors.text, fontSize: fontSize.title }]}>
          Blocked Contacts
        </Text>
      </View>

      {error ? (
        <ErrorBanner message={error} onRetry={loadBlocked} onDismiss={() => setError(null)} />
      ) : null}

      <FlatList
        data={blockedUsers}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={blockedUsers.length === 0 ? styles.emptyContainer : styles.listContent}
        renderItem={({ item }) => (
          <View style={[styles.userRow, { borderBottomColor: colors.border, backgroundColor: colors.surface }]}>
            <Avatar text={item.name} imageUrl={item.avatar_url} size={46} backgroundColor={item.avatar_color} />
            <View style={styles.userInfo}>
              <Text style={[styles.userName, { color: colors.text, fontSize: fontSize.subhead }]}>
                {item.name}
              </Text>
              <Text style={[styles.userHandle, { color: colors.textSecondary, fontSize: fontSize.caption }]}>
                @{item.username}
              </Text>
            </View>
            <Pressable
              onPress={() => handleUnblock(item)}
              style={[styles.unblockBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
            >
              <Text style={[styles.unblockText, { color: colors.primary }]}>Unblock</Text>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="🛡️"
            title="No blocked contacts"
            description="You haven't blocked any contacts. Blocked contacts cannot send you messages."
          />
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontWeight: "700",
    marginLeft: 12,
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
    marginRight: 8,
  },
  userName: {
    fontWeight: "600",
  },
  userHandle: {
    marginTop: 2,
  },
  unblockBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  unblockText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
