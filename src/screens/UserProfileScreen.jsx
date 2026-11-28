import React from "react";
import { StyleSheet, View, Text, Pressable, ScrollView, Alert } from "react-native";
import { useTheme } from "../theme";
import { apiService } from "../services/apiService";
import { ScreenContainer, Avatar, Card, Divider, Button, IconButton } from "../components/common";

export default function UserProfileScreen({ route, navigation }) {
  const user = route.params?.user || {};
  const { colors, fontSize } = useTheme();

  const handleMessage = async () => {
    try {
      let targetChatId = user.chatId;
      if (!targetChatId && user.id) {
        const conv = await apiService.createChat(user.id, user.username);
        targetChatId = conv.id;
      }
      navigation.navigate("IndividualChat", {
        chatId: targetChatId,
        partnerId: user.id,
        name: user.name,
        avatar: user.avatar,
        avatarColor: user.avatarColor || user.avatar_color,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
      });
    } catch (e) {
      Alert.alert("Error", "Could not open conversation.");
    }
  };

  const handleBlock = () => {
    Alert.alert(
      "Block Contact",
      `Block ${user.name}? They will no longer be able to send you messages.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Block",
          style: "destructive",
          onPress: async () => {
            try {
              await apiService.blockUser(user.id);
              Alert.alert("Contact Blocked", `${user.name} has been blocked.`);
              navigation.goBack();
            } catch (e) {
              Alert.alert("Error", "Could not block contact.");
            }
          },
        },
      ]
    );
  };

  return (
    <ScreenContainer scrollable={true}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <IconButton icon="←" size={36} onPress={() => navigation.goBack()} />
        <Text style={[styles.headerTitle, { color: colors.text, fontSize: fontSize.title }]}>
          Contact Info
        </Text>
      </View>

      <View style={styles.profileSection}>
        <Avatar
          text={user.name}
          size={96}
          isOnline={Boolean(user.isOnline)}
          backgroundColor={user.avatarColor || user.avatar_color}
        />
        <Text style={[styles.name, { color: colors.text, fontSize: fontSize.display }]}>
          {user.name}
        </Text>
        {user.username ? (
          <Text style={[styles.handle, { color: colors.textSecondary, fontSize: fontSize.body }]}>
            @{user.username}
          </Text>
        ) : null}
        <Text
          style={[
            styles.status,
            { color: user.isOnline ? colors.online : colors.textSecondary, fontSize: fontSize.caption },
          ]}
        >
          {user.isOnline ? "Online" : user.lastSeen || "Offline"}
        </Text>
      </View>

      <View style={styles.actionsBar}>
        <Pressable
          style={[styles.actionTile, { backgroundColor: colors.surfaceSubtle }]}
          onPress={handleMessage}
        >
          <Text style={styles.actionIcon}>💬</Text>
          <Text style={[styles.actionLabel, { color: colors.text }]}>Message</Text>
        </Pressable>

        <Pressable
          style={[styles.actionTile, { backgroundColor: colors.surfaceSubtle }]}
          onPress={() => Alert.alert("Audio Call", `Calling ${user.name}...`)}
        >
          <Text style={styles.actionIcon}>📞</Text>
          <Text style={[styles.actionLabel, { color: colors.text }]}>Audio</Text>
        </Pressable>

        <Pressable
          style={[styles.actionTile, { backgroundColor: colors.surfaceSubtle }]}
          onPress={() => Alert.alert("Video Call", `Calling ${user.name}...`)}
        >
          <Text style={styles.actionIcon}>📹</Text>
          <Text style={[styles.actionLabel, { color: colors.text }]}>Video</Text>
        </Pressable>
      </View>

      <Card style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Status / About</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>{user.about || "Available"}</Text>
        </View>

        <Divider marginVertical={12} />

        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Phone Number</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>
            {user.phone || "+91 90000 00000"}
          </Text>
        </View>
      </Card>

      <Card style={styles.dangerCard}>
        <Pressable style={styles.dangerRow} onPress={handleBlock}>
          <Text style={[styles.dangerText, { color: colors.danger }]}>🚫 Block {user.name}</Text>
        </Pressable>
      </Card>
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
  profileSection: {
    alignItems: "center",
    paddingVertical: 24,
  },
  name: {
    fontWeight: "800",
    marginTop: 14,
  },
  handle: {
    marginTop: 2,
    fontStyle: "italic",
  },
  status: {
    marginTop: 6,
    fontWeight: "600",
  },
  actionsBar: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  actionTile: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 14,
  },
  actionIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  infoCard: {
    marginHorizontal: 16,
    padding: 16,
    marginBottom: 16,
  },
  infoRow: {
    gap: 4,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  infoValue: {
    fontSize: 15,
    fontWeight: "500",
  },
  dangerCard: {
    marginHorizontal: 16,
    padding: 16,
    marginBottom: 32,
  },
  dangerRow: {
    alignItems: "center",
    justifyContent: "center",
  },
  dangerText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
