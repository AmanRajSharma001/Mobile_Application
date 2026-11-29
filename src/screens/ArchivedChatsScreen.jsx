import React, { useState, useEffect, useCallback } from "react";
import { StyleSheet, View, Text, FlatList, Pressable } from "react-native";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import { storageService } from "../services/storageService";
import { Avatar, IconButton, EmptyState, LoadingIndicator, ErrorBanner, ScreenContainer } from "../components/common";

export default function ArchivedChatsScreen({ navigation }) {
  const { colors, fontSize } = useTheme();
  const { user } = useAuth();

  const [archivedChats, setArchivedChats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadArchived = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const allChats = await apiService.getChats();
      setArchivedChats(allChats.filter((c) => c.isArchived));
    } catch (e) {
      const local = user?.id ? await storageService.getCachedChats(user.id) : [];
      setArchivedChats(local.filter((c) => c.isArchived));
      setError(e.message || "Could not refresh archived chats.");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadArchived();
  }, [loadArchived]);

  const handleUnarchive = async (chat) => {
    setArchivedChats((prev) => prev.filter((c) => c.id !== chat.id));
    try {
      await apiService.updateChatMeta(chat.id, { is_archived: false });
    } catch (e) {
      setError("Failed to unarchive conversation.");
      loadArchived();
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingIndicator message="Loading archived conversations..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <IconButton icon="←" size={36} onPress={() => navigation.goBack()} />
        <Text style={[styles.headerTitle, { color: colors.text, fontSize: fontSize.title }]}>
          Archived Chats
        </Text>
      </View>

      {error ? (
        <ErrorBanner message={error} onRetry={loadArchived} onDismiss={() => setError(null)} />
      ) : null}

      <FlatList
        data={archivedChats}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={archivedChats.length === 0 ? styles.emptyContainer : styles.listContent}
        renderItem={({ item }) => (
          <Pressable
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
            style={({ pressed }) => [
              styles.chatRow,
              {
                backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Avatar text={item.name} imageUrl={item.avatarUrl} size={48} backgroundColor={item.avatarColor} />
            <View style={styles.chatInfo}>
              <Text style={[styles.chatName, { color: colors.text, fontSize: fontSize.subhead }]}>
                {item.name}
              </Text>
              <Text style={[styles.chatLast, { color: colors.textSecondary, fontSize: fontSize.small }]} numberOfLines={1}>
                {item.lastMessage || "No messages"}
              </Text>
            </View>
            <Pressable
              onPress={() => handleUnarchive(item)}
              style={[styles.unarchiveBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
            >
              <Text style={[styles.unarchiveText, { color: colors.primary }]}>Unarchive</Text>
            </Pressable>
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="📦"
            title="No archived chats"
            description="Swipe left on any conversation from the Chats tab to archive it."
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
  chatRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chatInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  chatName: {
    fontWeight: "600",
  },
  chatLast: {
    marginTop: 2,
  },
  unarchiveBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  unarchiveText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
