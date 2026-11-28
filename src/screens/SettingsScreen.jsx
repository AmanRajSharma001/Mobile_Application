import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  Switch,
  Pressable,
  Modal,
  Alert,
  Linking,
  FlatList,
} from "react-native";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import { storageService } from "../services/storageService";
import { notificationService } from "../services/notificationService";
import { getApiBaseUrl, setCustomServerUrl } from "../config/api";
import {
  ScreenContainer,
  Avatar,
  Card,
  Divider,
  Button,
  IconButton,
  Input,
  LoadingIndicator,
} from "../components/common";

export default function SettingsScreen({ navigation }) {
  const { colors, spacing, fontSize, fontWeight, isDarkMode, toggleTheme } = useTheme();
  const { user, userSettings, updateProfile, updateSettings, logout } = useAuth();

  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState(user || null);

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [previewEnabled, setPreviewEnabled] = useState(true);

  const [lastSeenVisibility, setLastSeenVisibility] = useState("everyone");
  const [onlineStatusEnabled, setOnlineStatusEnabled] = useState(true);
  const [readReceiptsEnabled, setReadReceiptsEnabled] = useState(true);

  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());
  const [serverModalVisible, setServerModalVisible] = useState(false);
  const [editServerText, setEditServerText] = useState(getApiBaseUrl());
  const [serverStatus, setServerStatus] = useState("unknown");

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAbout, setEditAbout] = useState("");
  const [formErrors, setFormErrors] = useState({});

  const [osPermStatus, setOsPermStatus] = useState("unknown");
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [mutedModalVisible, setMutedModalVisible] = useState(false);
  const [mutedChats, setMutedChats] = useState([]);
  const [mutedLoading, setMutedLoading] = useState(false);

  const initSettings = useCallback(async () => {
    if (user) {
      setProfile(user);
      setEditName(user.name || "");
      setEditPhone(user.phone || "");
      setEditAbout(user.about || "");
    }

    const perm = await notificationService.getPermissionStatusAsync();
    setOsPermStatus(perm.status);

    try {
      const remoteSettings = await apiService.getSettings();
      if (remoteSettings) {
        const notifOn = Boolean(remoteSettings.notifications_enabled);
        const soundOn = Boolean(remoteSettings.sound_enabled);
        setNotificationsEnabled(notifOn);
        setSoundEnabled(soundOn);
        setVibrationEnabled(Boolean(remoteSettings.vibration_enabled));
        setPreviewEnabled(Boolean(remoteSettings.preview_enabled));
        setLastSeenVisibility(remoteSettings.last_seen_visibility || "everyone");
        setOnlineStatusEnabled(Boolean(remoteSettings.online_visibility));
        setReadReceiptsEnabled(Boolean(remoteSettings.read_receipts_enabled));
        notificationService.setLocalPreferences({
          notifications_enabled: notifOn,
          sound_enabled: soundOn,
        });
      }
    } catch (e) {
      if (userSettings) {
        setNotificationsEnabled(Boolean(userSettings.notifications_enabled));
        setSoundEnabled(Boolean(userSettings.sound_enabled));
        setVibrationEnabled(Boolean(userSettings.vibration_enabled));
        setPreviewEnabled(Boolean(userSettings.preview_enabled));
        setLastSeenVisibility(userSettings.last_seen_visibility || "everyone");
        setOnlineStatusEnabled(Boolean(userSettings.online_visibility));
        setReadReceiptsEnabled(Boolean(userSettings.read_receipts_enabled));
      }
    }
  }, [user, userSettings]);

  useEffect(() => {
    initSettings();
  }, [initSettings]);

  const handleToggleNotifications = async (val) => {
    setNotificationsEnabled(val);
    notificationService.setLocalPreferences({ notifications_enabled: val });
    try {
      await updateSettings({ notifications_enabled: val ? 1 : 0 });
    } catch (e) {
    }
  };

  const handleToggleSound = async (val) => {
    setSoundEnabled(val);
    notificationService.setLocalPreferences({ sound_enabled: val });
    try {
      await updateSettings({ sound_enabled: val ? 1 : 0 });
    } catch (e) {
    }
  };

  const handleToggleVibration = async (val) => {
    setVibrationEnabled(val);
    try {
      await updateSettings({ vibration_enabled: val ? 1 : 0 });
    } catch (e) {
    }
  };

  const handleTogglePreview = async (val) => {
    setPreviewEnabled(val);
    try {
      await updateSettings({ preview_enabled: val ? 1 : 0 });
    } catch (e) {
    }
  };

  const handleToggleOnline = async (val) => {
    setOnlineStatusEnabled(val);
    try {
      await updateSettings({ online_visibility: val ? 1 : 0 });
    } catch (e) {
    }
  };

  const handleToggleReadReceipts = async (val) => {
    setReadReceiptsEnabled(val);
    try {
      await updateSettings({ read_receipts_enabled: val ? 1 : 0 });
    } catch (e) {
    }
  };

  const handleChangeLastSeen = async (option) => {
    setLastSeenVisibility(option);
    try {
      await updateSettings({ last_seen_visibility: option });
    } catch (e) {
    }
  };

  const validateEditForm = () => {
    const errors = {};
    if (!editName.trim()) {
      errors.name = "Name cannot be empty.";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveProfile = async () => {
    if (!validateEditForm()) return;

    try {
      const updated = await updateProfile({
        name: editName.trim(),
        phone: editPhone.trim(),
        about: editAbout.trim() || "Available",
      });
      setProfile(updated);
      setEditModalVisible(false);
      setFormErrors({});
      Alert.alert("Success", "Your profile has been updated.");
    } catch (err) {
      Alert.alert("Error", err.message || "Failed to update profile");
    }
  };

  const handleSaveServerUrl = async () => {
    const clean = await setCustomServerUrl(editServerText);
    setServerUrl(clean);
    setServerModalVisible(false);
    setServerStatus("unknown");
    Alert.alert("Server Updated", `Backend target set to:\n${clean}`);
  };

  const handleTestServerConnection = async () => {
    setServerStatus("checking");
    try {
      await apiService.checkHealth();
      setServerStatus("connected");
    } catch (e) {
      setServerStatus("error");
    }
  };

  const handleChangePassword = async () => {
    setPasswordError("");
    if (!currentPassword || !newPassword) {
      setPasswordError("Please enter both your current and new password.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    try {
      setPasswordSaving(true);
      await apiService.changePassword(currentPassword, newPassword);
      setPasswordModalVisible(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      Alert.alert("Password Updated", "Your password has been changed successfully.");
    } catch (err) {
      setPasswordError(err.message || "Failed to update password.");
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleOpenMutedChats = async () => {
    setMutedModalVisible(true);
    setMutedLoading(true);
    try {
      const allChats = await apiService.getChats();
      setMutedChats(allChats.filter((c) => c.isMuted));
    } catch (e) {
      setMutedChats([]);
    } finally {
      setMutedLoading(false);
    }
  };

  const handleUnmuteChat = async (chat) => {
    setMutedChats((prev) => prev.filter((c) => c.id !== chat.id));
    try {
      await apiService.updateChatMeta(chat.id, { is_muted: false });
    } catch (e) {
    }
  };

  const handleToggleDarkMode = async () => {
    const nextDark = !isDarkMode;
    await toggleTheme();
    try {
      await updateSettings({ dark_mode: nextDark ? 1 : 0 });
    } catch (e) {
    }
  };

  const handleLogout = () => {
    Alert.alert(
      "Sign Out",
      "Are you sure you want to sign out of this account?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            await logout();
            navigation.reset({
              index: 0,
              routes: [{ name: "Login" }],
            });
          },
        },
      ]
    );
  };

  const handleResetData = () => {
    Alert.alert(
      "Reset All Local Data",
      "This will clear locally cached chats and restore default demo configuration. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            await storageService.resetAllData();
            initSettings();
            Alert.alert("Reset Completed", "Local cache has been refreshed.");
          },
        },
      ]
    );
  };

  return (
    <ScreenContainer scrollable={true}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text, fontSize: fontSize.display }]}>
          Settings
        </Text>
      </View>

      <Card style={styles.profileCard}>
        <View style={styles.profileTop}>
          <Avatar
            text={profile?.name || "User"}
            size={72}
            backgroundColor={profile?.avatar_color || "#1f7aec"}
          />
          <View style={styles.profileDetails}>
            <Text style={[styles.profileName, { color: colors.text, fontSize: fontSize.title }]}>
              {profile?.name || "User"}
            </Text>
            {profile?.username ? (
              <Text style={[styles.profileHandle, { color: colors.primary, fontSize: fontSize.caption }]}>
                @{profile.username}
              </Text>
            ) : null}
            <Text style={[styles.profilePhone, { color: colors.textSecondary, fontSize: fontSize.small }]}>
              {profile?.phone || "No phone linked"}
            </Text>
            <Text style={[styles.profileAbout, { color: colors.textMuted, fontSize: fontSize.caption }]} numberOfLines={2}>
              "{profile?.about || "Available"}"
            </Text>
          </View>
        </View>

        <Divider marginVertical={14} />

        <Button
          title="Edit Profile"
          variant="outline"
          size="sm"
          onPress={() => setEditModalVisible(true)}
          fullWidth={true}
        />
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          ACCOUNT & CONNECTIVITY
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <Pressable
          style={styles.settingRow}
          onPress={() => {
            setEditServerText(getApiBaseUrl());
            setServerModalVisible(true);
          }}
        >
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Backend Server URL</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              {serverUrl}
            </Text>
            {serverStatus !== "unknown" && (
              <Text style={[styles.settingSub, {
                color: serverStatus === "connected" ? colors.success : serverStatus === "checking" ? colors.warning : colors.danger,
                fontWeight: "600",
                marginTop: 2,
              }]}>
                {serverStatus === "connected" ? "● Connected" : serverStatus === "checking" ? "● Checking..." : "● Unreachable"}
              </Text>
            )}
          </View>
          <Text style={[styles.arrowIndicator, { color: colors.primary }]}>Change ➔</Text>
        </Pressable>

        <Divider marginVertical={8} />

        <Pressable style={styles.settingRow} onPress={handleTestServerConnection}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Test Connection</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Verify the backend server is reachable
            </Text>
          </View>
          <Text style={[styles.arrowIndicator, { color: colors.accent }]}>Test ➔</Text>
        </Pressable>

        <Divider marginVertical={10} />

        <Pressable
          style={styles.settingRow}
          onPress={() => {
            setPasswordError("");
            setPasswordModalVisible(true);
          }}
        >
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Change Password</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Update your account login password
            </Text>
          </View>
          <Text style={[styles.arrowIndicator, { color: colors.primary }]}>Update ➔</Text>
        </Pressable>

        <Divider marginVertical={10} />

        <Pressable style={styles.settingRow} onPress={handleLogout}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.dangerLabel, { color: colors.danger }]}>Sign Out</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Switch account or log out from current session
            </Text>
          </View>
          <Text style={[styles.dangerAction, { color: colors.danger }]}>Exit</Text>
        </Pressable>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          NOTIFICATIONS PREFERENCES
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Push Notifications</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Receive real-time alerts for incoming messages
            </Text>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={handleToggleNotifications}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <Divider marginVertical={10} />

        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Notification Sound</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Play sound when a notification is delivered
            </Text>
          </View>
          <Switch
            value={soundEnabled}
            onValueChange={handleToggleSound}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <Divider marginVertical={10} />

        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Vibration</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Vibrate phone for message alerts
            </Text>
          </View>
          <Switch
            value={vibrationEnabled}
            onValueChange={handleToggleVibration}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <Divider marginVertical={10} />

        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Message Previews</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Show message text preview in push banner
            </Text>
          </View>
          <Switch
            value={previewEnabled}
            onValueChange={handleTogglePreview}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>
      </Card>

      <Card style={styles.noticeCard}>
        <View style={styles.noticeHeader}>
          <Text style={[styles.noticeTitle, { color: colors.primary }]}>
            ℹ️ Device Notification Permissions
          </Text>
          <Text
            style={[
              styles.permBadge,
              {
                color: osPermStatus === "granted" ? colors.success : colors.warning,
              },
            ]}
          >
            {osPermStatus === "granted" ? "Allowed" : osPermStatus === "denied" ? "Blocked in OS" : "Pending"}
          </Text>
        </View>
        <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
          OS-level permissions control whether notifications appear on your lock screen and banner. If alerts are blocked at the system level, enable them in your device's System Settings.
        </Text>
        <Pressable
          onPress={() => Linking.openSettings()}
          style={[styles.osSettingsBtn, { borderColor: colors.primary }]}
        >
          <Text style={[styles.osSettingsBtnText, { color: colors.primary }]}>
            Open Device Settings
          </Text>
        </Pressable>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          PRIVACY & SECURITY
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <View style={styles.privacyColumn}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>Who Can See Last Seen</Text>
          <View style={styles.chipsRow}>
            {["everyone", "contacts", "nobody"].map((opt) => (
              <Pressable
                key={opt}
                onPress={() => handleChangeLastSeen(opt)}
                style={[
                  styles.optionChip,
                  {
                    backgroundColor:
                      lastSeenVisibility === opt ? colors.primary : colors.surfaceSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.optionChipText,
                    {
                      color: lastSeenVisibility === opt ? "#ffffff" : colors.text,
                      fontWeight: lastSeenVisibility === opt ? "700" : "500",
                    },
                  ]}
                >
                  {opt.charAt(0).toUpperCase() + opt.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Divider marginVertical={10} />

        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Online Presence</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Broadcast green indicator when connected
            </Text>
          </View>
          <Switch
            value={onlineStatusEnabled}
            onValueChange={handleToggleOnline}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <Divider marginVertical={10} />

        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Read Receipts</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Show blue double checks when messages are opened
            </Text>
          </View>
          <Switch
            value={readReceiptsEnabled}
            onValueChange={handleToggleReadReceipts}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <Divider marginVertical={10} />

        <Pressable
          style={styles.settingRow}
          onPress={() => navigation.navigate("BlockedUsers")}
        >
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Blocked Contacts</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Manage blocked users and unblock permissions
            </Text>
          </View>
          <Text style={[styles.arrowIndicator, { color: colors.primary }]}>View ➔</Text>
        </Pressable>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          CHAT PREFERENCES
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <Pressable
          style={styles.settingRow}
          onPress={() => navigation.navigate("ArchivedChats")}
        >
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Archived Conversations</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Review and unarchive saved discussions
            </Text>
          </View>
          <Text style={[styles.arrowIndicator, { color: colors.primary }]}>View ➔</Text>
        </Pressable>

        <Divider marginVertical={10} />

        <Pressable
          style={styles.settingRow}
          onPress={handleOpenMutedChats}
        >
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Muted Conversations</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Manage conversations with silenced alerts
            </Text>
          </View>
          <Text style={[styles.arrowIndicator, { color: colors.primary }]}>View ➔</Text>
        </Pressable>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          APPEARANCE & THEME
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Dark Mode</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              {isDarkMode ? "Dark palette active" : "Light palette active"}
            </Text>
          </View>
          <Switch
            value={isDarkMode}
            onValueChange={handleToggleDarkMode}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          STORAGE & DIAGNOSTICS
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <Pressable onPress={handleResetData} style={styles.actionRow}>
          <View>
            <Text style={[styles.dangerLabel, { color: colors.danger }]}>Clear Local Cache</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Refresh locally saved chats and contacts
            </Text>
          </View>
          <Text style={[styles.dangerAction, { color: colors.danger }]}>Clear</Text>
        </Pressable>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          SYSTEM DETAILS
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>Application Version</Text>
          <Text style={[styles.settingSub, { color: colors.textSecondary }]}>1.0.0 (Day 2 Build)</Text>
        </View>
        <Divider marginVertical={10} />
        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>Real-Time Engine</Text>
          <Text style={[styles.settingSub, { color: colors.textSecondary }]}>WebSocket + SQLite</Text>
        </View>
        <Divider marginVertical={10} />
        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>Push Provider</Text>
          <Text style={[styles.settingSub, { color: colors.textSecondary }]}>Expo Push Notifications</Text>
        </View>
      </Card>

      <View style={styles.bottomSpace} />

      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text, fontSize: fontSize.title }]}>
                Edit Profile
              </Text>
              <IconButton icon="✕" size={32} onPress={() => setEditModalVisible(false)} />
            </View>

            <Input
              label="Display Name"
              value={editName}
              onChangeText={setEditName}
              error={formErrors.name}
            />

            <Input
              label="Phone Number"
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
            />

            <Input
              label="About / Status"
              value={editAbout}
              onChangeText={setEditAbout}
              multiline
              numberOfLines={2}
            />

            <View style={styles.modalFooter}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setEditModalVisible(false)}
                style={styles.footerBtn}
              />
              <Button
                title="Save Changes"
                variant="primary"
                onPress={handleSaveProfile}
                style={styles.footerBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={serverModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setServerModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text, fontSize: fontSize.title }]}>
                Server Address
              </Text>
              <IconButton icon="✕" size={32} onPress={() => setServerModalVisible(false)} />
            </View>
            <Text style={[styles.modalDesc, { color: colors.textSecondary }]}>
              Enter your computer's LAN IP address to connect directly from a physical Android device on the same Wi-Fi.
            </Text>

            <Input
              label="Host URL (e.g. http://192.168.1.10:3001)"
              value={editServerText}
              onChangeText={setEditServerText}
              autoCapitalize="none"
            />

            <View style={styles.modalFooter}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setServerModalVisible(false)}
                style={styles.footerBtn}
              />
              <Button
                title="Apply Server"
                variant="primary"
                onPress={handleSaveServerUrl}
                style={styles.footerBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={passwordModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setPasswordModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text, fontSize: fontSize.title }]}>
                Change Password
              </Text>
              <IconButton icon="✕" size={32} onPress={() => setPasswordModalVisible(false)} />
            </View>

            {passwordError ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>{passwordError}</Text>
            ) : null}

            <Input
              label="Current Password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
            />

            <Input
              label="New Password"
              placeholder="Minimum 6 characters"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
            />

            <Input
              label="Confirm New Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
            />

            <View style={styles.modalFooter}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setPasswordModalVisible(false)}
                style={styles.footerBtn}
              />
              <Button
                title="Update"
                variant="primary"
                loading={passwordSaving}
                onPress={handleChangePassword}
                style={styles.footerBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={mutedModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setMutedModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, maxHeight: "75%" }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text, fontSize: fontSize.title }]}>
                Muted Conversations
              </Text>
              <IconButton icon="✕" size={32} onPress={() => setMutedModalVisible(false)} />
            </View>

            {mutedLoading ? (
              <LoadingIndicator message="Loading muted chats..." />
            ) : (
              <FlatList
                data={mutedChats}
                keyExtractor={(item) => String(item.id)}
                style={styles.mutedList}
                renderItem={({ item }) => (
                  <View style={[styles.mutedRow, { borderBottomColor: colors.border }]}>
                    <Avatar text={item.name} size={40} backgroundColor={item.avatarColor} />
                    <View style={styles.mutedInfo}>
                      <Text style={[styles.mutedName, { color: colors.text }]}>{item.name}</Text>
                      <Text style={[styles.settingSub, { color: colors.textSecondary }]} numberOfLines={1}>
                        {item.lastMessage || "Muted"}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => handleUnmuteChat(item)}
                      style={[styles.unmuteBtn, { borderColor: colors.primary }]}
                    >
                      <Text style={[styles.unmuteText, { color: colors.primary }]}>Unmute</Text>
                    </Pressable>
                  </View>
                )}
                ListEmptyComponent={
                  <Text style={[styles.mutedEmpty, { color: colors.textSecondary }]}>
                    No muted conversations. Swipe right on any chat in the Chats tab to mute notifications for that conversation.
                  </Text>
                }
              />
            )}
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  headerTitle: {
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  profileCard: {
    marginHorizontal: 16,
    marginVertical: 10,
    padding: 16,
  },
  profileTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  profileDetails: {
    marginLeft: 16,
    flex: 1,
  },
  profileName: {
    fontWeight: "700",
  },
  profileHandle: {
    marginTop: 2,
    fontWeight: "600",
  },
  profilePhone: {
    marginTop: 2,
  },
  profileAbout: {
    marginTop: 4,
    fontStyle: "italic",
  },
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  settingsGroup: {
    marginHorizontal: 16,
    marginVertical: 4,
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
  arrowIndicator: {
    fontSize: 13,
    fontWeight: "700",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dangerLabel: {
    fontSize: 15,
    fontWeight: "700",
  },
  dangerAction: {
    fontWeight: "700",
    fontSize: 14,
  },
  noticeCard: {
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 14,
    borderRadius: 12,
  },
  noticeTitle: {
    fontWeight: "700",
    fontSize: 13,
  },
  noticeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  permBadge: {
    fontSize: 12,
    fontWeight: "700",
  },
  noticeText: {
    fontSize: 12,
    lineHeight: 18,
  },
  osSettingsBtn: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  osSettingsBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 10,
  },
  mutedList: {
    maxHeight: 320,
  },
  mutedRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  mutedInfo: {
    flex: 1,
    marginLeft: 10,
    marginRight: 8,
  },
  mutedName: {
    fontSize: 14,
    fontWeight: "600",
  },
  unmuteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  unmuteText: {
    fontSize: 12,
    fontWeight: "700",
  },
  mutedEmpty: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    paddingVertical: 20,
  },
  privacyColumn: {
    gap: 10,
  },
  chipsRow: {
    flexDirection: "row",
    gap: 8,
  },
  optionChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
  },
  optionChipText: {
    fontSize: 12,
  },
  bottomSpace: {
    height: 36,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    borderRadius: 20,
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
  modalDesc: {
    fontSize: 13,
    marginBottom: 14,
    lineHeight: 18,
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
  },
  footerBtn: {
    flex: 1,
    marginHorizontal: 6,
  },
});
