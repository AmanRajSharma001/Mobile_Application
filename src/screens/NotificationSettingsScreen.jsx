import React, { useState, useEffect, useCallback } from "react";
import { StyleSheet, View, Text, Switch, Pressable, Linking, Alert } from "react-native";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import { notificationService } from "../services/notificationService";
import {
  ScreenContainer,
  Card,
  Divider,
  IconButton,
  Button,
  ErrorBanner,
  LoadingIndicator,
} from "../components/common";

export default function NotificationSettingsScreen({ navigation }) {
  const { colors, fontSize } = useTheme();
  const { userSettings, updateSettings } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [osPermStatus, setOsPermStatus] = useState("unknown");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [previewEnabled, setPreviewEnabled] = useState(true);

  const loadPreferences = useCallback(async () => {
    try {
      setError(null);
      const perm = await notificationService.getPermissionStatusAsync();
      setOsPermStatus(perm.status);

      const remote = await apiService.getSettings();
      if (remote) {
        const notifOn = Boolean(remote.notifications_enabled);
        const soundOn = Boolean(remote.sound_enabled);
        const vibOn = Boolean(remote.vibration_enabled);
        const prevOn = Boolean(remote.preview_enabled);

        setNotificationsEnabled(notifOn);
        setSoundEnabled(soundOn);
        setVibrationEnabled(vibOn);
        setPreviewEnabled(prevOn);

        await notificationService.setLocalPreferences({
          notifications_enabled: notifOn,
          sound_enabled: soundOn,
          vibration_enabled: vibOn,
          preview_enabled: prevOn,
        });
      }
    } catch (e) {
      if (userSettings) {
        setNotificationsEnabled(Boolean(userSettings.notifications_enabled));
        setSoundEnabled(Boolean(userSettings.sound_enabled));
        setVibrationEnabled(Boolean(userSettings.vibration_enabled));
        setPreviewEnabled(Boolean(userSettings.preview_enabled));
      } else {
        setError("Could not sync notification preferences from server.");
      }
    } finally {
      setLoading(false);
    }
  }, [userSettings]);

  useEffect(() => {
    loadPreferences();
    const unsub = navigation.addListener("focus", loadPreferences);
    return unsub;
  }, [navigation, loadPreferences]);

  const updatePref = async (key, value, setter) => {
    setter(value);
    await notificationService.setLocalPreferences({ [key]: value });
    try {
      await updateSettings({ [key]: value ? 1 : 0 });
    } catch (e) {
      setError("Saved locally, but failed to sync setting to server.");
    }
  };

  const handleRequestPermission = async () => {
    const res = await notificationService.registerForPushNotificationsAsync();
    const perm = await notificationService.getPermissionStatusAsync();
    setOsPermStatus(perm.status);
    if (perm.status === "denied" && !perm.canAskAgain) {
      Alert.alert(
        "Notifications Blocked",
        "Notification permission is blocked in system settings. Open Device Settings to enable it.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open Settings", onPress: () => Linking.openSettings() },
        ]
      );
    } else if (res.message) {
      Alert.alert("Notification Status", res.message);
    }
  };

  const handleTestNotification = async () => {
    try {
      const chats = await apiService.getChats().catch(() => []);
      const firstChat = chats[0];
      const result = await notificationService.scheduleLocalNotification(
        firstChat ? firstChat.name : "ChatApp Test",
        "Tap this notification to open the conversation directly.",
        firstChat
          ? {
              conversationId: firstChat.id,
              senderId: firstChat.partnerId,
              senderName: firstChat.name,
            }
          : {}
      );
      if (!result.scheduled) {
        Alert.alert("Notification Skipped", result.reason || "Check notification preferences.");
      }
    } catch (e) {
      Alert.alert("Error", "Could not schedule test notification.");
    }
  };

  return (
    <ScreenContainer scrollable={true}>
      <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <IconButton icon="←" size={36} onPress={() => navigation.goBack()} />
        <Text style={[styles.headerTitle, { color: colors.text, fontSize: fontSize.title }]}>
          Notification Settings
        </Text>
      </View>

      {error ? (
        <ErrorBanner message={error} onRetry={loadPreferences} onDismiss={() => setError(null)} />
      ) : null}

      {loading ? (
        <LoadingIndicator message="Loading notification preferences..." />
      ) : (
        <>
          <Card style={styles.groupCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingTextGroup}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Push Notifications</Text>
                <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
                  Receive real-time alerts for incoming messages
                </Text>
              </View>
              <Switch
                value={notificationsEnabled}
                onValueChange={(v) => updatePref("notifications_enabled", v, setNotificationsEnabled)}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>

            <Divider marginVertical={12} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextGroup}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Notification Sound</Text>
                <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
                  Play sound when a notification is delivered
                </Text>
              </View>
              <Switch
                value={soundEnabled}
                onValueChange={(v) => updatePref("sound_enabled", v, setSoundEnabled)}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>

            <Divider marginVertical={12} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextGroup}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Vibration</Text>
                <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
                  Vibrate device for incoming message alerts
                </Text>
              </View>
              <Switch
                value={vibrationEnabled}
                onValueChange={(v) => updatePref("vibration_enabled", v, setVibrationEnabled)}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>

            <Divider marginVertical={12} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextGroup}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Message Previews</Text>
                <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
                  Show message text inside notification banners
                </Text>
              </View>
              <Switch
                value={previewEnabled}
                onValueChange={(v) => updatePref("preview_enabled", v, setPreviewEnabled)}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>
          </Card>

          <Card style={styles.noticeCard}>
            <View style={styles.noticeHeader}>
              <Text style={[styles.noticeTitle, { color: colors.primary }]}>
                Device Permission Status
              </Text>
              <Text
                style={[
                  styles.permBadge,
                  { color: osPermStatus === "granted" ? colors.success : colors.warning },
                ]}
              >
                {osPermStatus === "granted"
                  ? "Allowed"
                  : osPermStatus === "denied"
                  ? "Blocked in OS"
                  : "Pending"}
              </Text>
            </View>
            <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
              System permissions control lock screen and banner delivery. You can request permission, open Device Settings, or trigger a test banner below.
            </Text>
            <View style={styles.btnRow}>
              <Pressable
                onPress={handleRequestPermission}
                style={[styles.actionChip, { borderColor: colors.primary }]}
              >
                <Text style={[styles.actionChipText, { color: colors.primary }]}>
                  Refresh Token
                </Text>
              </Pressable>
              <Pressable
                onPress={() => Linking.openSettings()}
                style={[styles.actionChip, { borderColor: colors.border }]}
              >
                <Text style={[styles.actionChipText, { color: colors.text }]}>
                  Open Device Settings
                </Text>
              </Pressable>
            </View>
            <Button
              title="Send Test Notification"
              variant="outline"
              size="sm"
              fullWidth={true}
              onPress={handleTestNotification}
              style={styles.testBtn}
            />
          </Card>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontWeight: "700",
    marginLeft: 10,
  },
  groupCard: {
    margin: 16,
    padding: 16,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  settingTextGroup: {
    flex: 1,
    marginRight: 12,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  settingSub: {
    fontSize: 12,
    marginTop: 2,
  },
  noticeCard: {
    marginHorizontal: 16,
    marginBottom: 28,
    padding: 16,
  },
  noticeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  noticeTitle: {
    fontWeight: "700",
    fontSize: 14,
  },
  permBadge: {
    fontSize: 12,
    fontWeight: "700",
  },
  noticeText: {
    fontSize: 12,
    lineHeight: 18,
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  actionChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  testBtn: {
    marginTop: 12,
  },
});
