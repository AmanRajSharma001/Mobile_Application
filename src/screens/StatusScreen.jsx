import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import { storageService } from "../services/storageService";
import { socketService } from "../services/socketService";
import {
  ScreenContainer,
  Avatar,
  IconButton,
  Button,
  LoadingIndicator,
  ErrorBanner,
  EmptyState,
} from "../components/common";

const STATUS_COLORS = [
  "#1f7aec",
  "#8b5cf6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
];

export default function StatusScreen({ navigation }) {
  const { colors, fontSize } = useTheme();
  const { user } = useAuth();

  const [statuses, setStatuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState(null);

  const [viewingStatus, setViewingStatus] = useState(null);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [selectedColor, setSelectedColor] = useState(STATUS_COLORS[0]);
  const [formError, setFormError] = useState("");

  const loadStatuses = useCallback(async () => {
    try {
      setError(null);
      const remote = await apiService.getStatuses();
      setStatuses(remote);
      if (user?.id) {
        await storageService.saveCachedStatuses(user.id, remote);
      }
    } catch (e) {
      const cached = user?.id ? await storageService.getCachedStatuses(user.id) : [];
      setStatuses(cached);
      setError(
        cached.length > 0
          ? "Offline mode: showing cached status updates."
          : e.message || "Failed to load status updates from server."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadStatuses();
    const unsubscribe = navigation.addListener("focus", loadStatuses);
    const unsubSocket = socketService.on("status:new", (data) => {
      if (data?.status) {
        setStatuses((prev) => {
          if (prev.some((s) => Number(s.id) === Number(data.status.id))) {
            return prev;
          }
          return [data.status, ...prev];
        });
      }
    });
    return () => {
      unsubscribe();
      unsubSocket();
    };
  }, [navigation, loadStatuses]);

  const onRefresh = () => {
    setRefreshing(true);
    loadStatuses();
  };

  const handleCreateStatus = async () => {
    if (!statusText.trim()) {
      setFormError("Status message cannot be empty.");
      return;
    }

    try {
      setPosting(true);
      setFormError("");
      const created = await apiService.createStatus(statusText.trim(), selectedColor);
      setStatuses((prev) => {
        const next = [created, ...prev.filter((s) => Number(s.id) !== Number(created.id))];
        if (user?.id) {
          storageService.saveCachedStatuses(user.id, next);
        }
        return next;
      });
      setCreateModalVisible(false);
      setStatusText("");
    } catch (e) {
      setFormError(e.message || "Could not post status update.");
    } finally {
      setPosting(false);
    }
  };

  const handleDeleteStatus = async (statusItem) => {
    Alert.alert("Delete Status", "Remove this status update?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await apiService.deleteStatus(statusItem.id);
            setViewingStatus(null);
            setStatuses((prev) => prev.filter((s) => Number(s.id) !== Number(statusItem.id)));
          } catch (e) {
            Alert.alert("Error", e.message || "Could not delete status.");
          }
        },
      },
    ]);
  };

  const handleReplyToStatus = async (statusItem) => {
    if (!statusItem?.userId) return;
    try {
      const conv = await apiService.createChat(statusItem.userId, statusItem.username);
      setViewingStatus(null);
      navigation.navigate("IndividualChat", {
        chatId: conv.id,
        partnerId: statusItem.userId,
        name: statusItem.userName,
        avatar: statusItem.avatar,
        avatarUrl: statusItem.avatarUrl,
        avatarColor: statusItem.avatarColor,
        isOnline: conv.isOnline,
        lastSeen: conv.lastSeen,
      });
    } catch (e) {
      Alert.alert("Error", e.message || "Could not open conversation.");
    }
  };

  const myLatestStatus = statuses.find((s) => Number(s.userId) === Number(user?.id));

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingIndicator message="Loading status updates..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text
              style={[
                styles.headerTitle,
                { color: colors.text, fontSize: fontSize.display },
              ]}
            >
              Status
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              Live updates from connected contacts
            </Text>
          </View>
          <IconButton
            icon="✏️"
            variant="primary"
            onPress={() => setCreateModalVisible(true)}
            size={40}
          />
        </View>
      </View>

      {error ? (
        <ErrorBanner
          message={error}
          onRetry={loadStatuses}
          onDismiss={() => setError(null)}
        />
      ) : null}

      <Pressable
        onPress={() => {
          if (myLatestStatus) {
            setViewingStatus(myLatestStatus);
          } else {
            setCreateModalVisible(true);
          }
        }}
        style={[
          styles.myStatusCard,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.myStatusAvatarWrapper}>
          <Avatar
            text={user?.name || "Me"}
            imageUrl={user?.avatar_url}
            size={54}
            backgroundColor={user?.avatar_color || "#1f7aec"}
          />
          <View style={[styles.addBadge, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
            <Text style={styles.addBadgeText}>+</Text>
          </View>
        </View>

        <View style={styles.myStatusInfo}>
          <Text
            style={[
              styles.myStatusTitle,
              { color: colors.text, fontSize: fontSize.subhead },
            ]}
          >
            {user?.name || "My Status"}
          </Text>
          <Text
            style={[
              styles.myStatusSubtitle,
              { color: colors.textSecondary, fontSize: fontSize.small },
            ]}
            numberOfLines={1}
          >
            {myLatestStatus ? myLatestStatus.content : "Tap to post a new status update"}
          </Text>
        </View>

        <Pressable
          onPress={() => setCreateModalVisible(true)}
          style={[styles.postBtn, { backgroundColor: colors.primaryLight }]}
        >
          <Text style={[styles.postBtnText, { color: colors.primary }]}>New</Text>
        </Pressable>
      </Pressable>

      <View style={styles.sectionTitleWrapper}>
        <Text
          style={[
            styles.sectionTitle,
            { color: colors.textSecondary, fontSize: fontSize.small },
          ]}
        >
          RECENT UPDATES ({statuses.length})
        </Text>
      </View>

      <FlatList
        data={statuses}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setViewingStatus(item)}
            style={({ pressed }) => [
              styles.statusItem,
              {
                backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.avatarRing,
                { borderColor: item.bgColor || colors.primary },
              ]}
            >
              <Avatar
                text={item.userName}
                imageUrl={item.avatarUrl}
                size={48}
                backgroundColor={item.avatarColor}
              />
            </View>

            <View style={styles.statusContent}>
              <Text
                style={[
                  styles.statusUser,
                  { color: colors.text, fontSize: fontSize.subhead },
                ]}
              >
                {Number(item.userId) === Number(user?.id) ? `${item.userName} (You)` : item.userName}
              </Text>
              <Text
                style={[
                  styles.statusTime,
                  { color: colors.textSecondary, fontSize: fontSize.small },
                ]}
              >
                {item.updatedAt}
              </Text>
              <Text
                style={[
                  styles.statusSnippet,
                  { color: colors.textMuted, fontSize: fontSize.caption },
                ]}
                numberOfLines={1}
              >
                {item.content}
              </Text>
            </View>

            <Text style={[styles.viewIcon, { color: colors.textSecondary }]}>👁️</Text>
          </Pressable>
        )}
        contentContainerStyle={
          statuses.length === 0 ? styles.emptyContainer : styles.listContent
        }
        ListEmptyComponent={
          <EmptyState
            icon="⭕"
            title="No status updates yet"
            description="Post a status update to share what you are working on with other users."
            actionLabel="Post Status"
            onAction={() => setCreateModalVisible(true)}
          />
        }
      />

      <Modal
        visible={Boolean(viewingStatus)}
        animationType="fade"
        transparent={false}
        onRequestClose={() => setViewingStatus(null)}
      >
        {viewingStatus && (
          <SafeAreaView
            style={[
              styles.storyContainer,
              { backgroundColor: viewingStatus.bgColor || "#1f7aec" },
            ]}
          >
            <View style={styles.storyHeader}>
              <View style={styles.storyAuthor}>
                <Avatar
                  text={viewingStatus.userName}
                  imageUrl={viewingStatus.avatarUrl}
                  size={42}
                  backgroundColor={viewingStatus.avatarColor}
                />
                <View style={styles.storyAuthorText}>
                  <Text style={styles.storyAuthorName}>
                    {viewingStatus.userName}
                  </Text>
                  <Text style={styles.storyTime}>
                    {viewingStatus.updatedAt}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => setViewingStatus(null)}
                style={styles.closeStoryBtn}
              >
                <Text style={styles.closeStoryText}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.storyBody}>
              <Text style={styles.storyMessage}>{viewingStatus.content}</Text>
            </View>

            <View style={styles.storyFooter}>
              {Number(viewingStatus.userId) === Number(user?.id) ? (
                <Button
                  title="Delete My Status"
                  variant="outline"
                  onPress={() => handleDeleteStatus(viewingStatus)}
                  style={styles.replyBtn}
                  textStyle={{ color: "#ffffff" }}
                />
              ) : (
                <Button
                  title="Reply in Chat"
                  variant="outline"
                  onPress={() => handleReplyToStatus(viewingStatus)}
                  style={styles.replyBtn}
                  textStyle={{ color: "#ffffff" }}
                />
              )}
            </View>
          </SafeAreaView>
        )}
      </Modal>

      <Modal
        visible={createModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setCreateModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text
                style={[
                  styles.modalTitle,
                  { color: colors.text, fontSize: fontSize.title },
                ]}
              >
                New Status Update
              </Text>
              <IconButton
                icon="✕"
                size={32}
                onPress={() => setCreateModalVisible(false)}
              />
            </View>

            <View
              style={[
                styles.previewBox,
                { backgroundColor: selectedColor },
              ]}
            >
              <TextInput
                style={styles.previewInput}
                placeholder="Type your status here..."
                placeholderTextColor="rgba(255, 255, 255, 0.7)"
                value={statusText}
                onChangeText={(val) => {
                  setStatusText(val);
                  setFormError("");
                }}
                multiline
                maxLength={200}
              />
            </View>

            {formError ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {formError}
              </Text>
            ) : null}

            <Text
              style={[
                styles.colorLabel,
                { color: colors.textSecondary, fontSize: fontSize.small },
              ]}
            >
              Select Theme Color
            </Text>
            <View style={styles.colorPalette}>
              {STATUS_COLORS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setSelectedColor(c)}
                  style={[
                    styles.colorCircle,
                    {
                      backgroundColor: c,
                      borderColor: selectedColor === c ? "#ffffff" : "transparent",
                      borderWidth: selectedColor === c ? 3 : 0,
                    },
                  ]}
                />
              ))}
            </View>

            <View style={styles.modalFooter}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setCreateModalVisible(false)}
                style={styles.footerBtn}
              />
              <Button
                title="Post Status"
                variant="primary"
                loading={posting}
                onPress={handleCreateStatus}
                style={styles.footerBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  myStatusCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  myStatusAvatarWrapper: {
    position: "relative",
  },
  addBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  addBadgeText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "bold",
    lineHeight: 16,
  },
  myStatusInfo: {
    marginLeft: 14,
    flex: 1,
    marginRight: 8,
  },
  myStatusTitle: {
    fontWeight: "700",
  },
  myStatusSubtitle: {
    marginTop: 2,
  },
  postBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  postBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sectionTitleWrapper: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  statusItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatarRing: {
    padding: 2,
    borderRadius: 28,
    borderWidth: 2,
  },
  statusContent: {
    flex: 1,
    marginLeft: 14,
  },
  statusUser: {
    fontWeight: "700",
  },
  statusTime: {
    marginTop: 2,
  },
  statusSnippet: {
    marginTop: 2,
  },
  viewIcon: {
    fontSize: 18,
    marginLeft: 8,
  },
  listContent: {
    paddingBottom: 20,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: "center",
  },
  storyContainer: {
    flex: 1,
    padding: 24,
    justifyContent: "space-between",
  },
  storyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  storyAuthor: {
    flexDirection: "row",
    alignItems: "center",
  },
  storyAuthorText: {
    marginLeft: 10,
  },
  storyAuthorName: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 16,
  },
  storyTime: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 12,
    marginTop: 2,
  },
  closeStoryBtn: {
    padding: 8,
  },
  closeStoryText: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "bold",
  },
  storyBody: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  storyMessage: {
    color: "#ffffff",
    fontSize: 26,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 36,
  },
  storyFooter: {
    alignItems: "center",
    marginBottom: 16,
  },
  replyBtn: {
    borderColor: "#ffffff",
    paddingHorizontal: 28,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  modalTitle: {
    fontWeight: "700",
  },
  previewBox: {
    borderRadius: 16,
    padding: 16,
    minHeight: 140,
    justifyContent: "center",
    alignItems: "center",
  },
  previewInput: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
    width: "100%",
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "600",
  },
  colorLabel: {
    marginTop: 16,
    marginBottom: 8,
    fontWeight: "600",
  },
  colorPalette: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  colorCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    marginBottom: 10,
  },
  footerBtn: {
    flex: 1,
    marginHorizontal: 6,
    alignSelf: "stretch",
  },
});
