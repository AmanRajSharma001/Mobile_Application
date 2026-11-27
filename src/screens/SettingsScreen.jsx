import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  Switch,
  Pressable,
  Modal,
  Alert,
} from "react-native";
import { useTheme } from "../theme";
import { storageService } from "../services/storageService";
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

export default function SettingsScreen() {
  const { colors, spacing, fontSize, fontWeight, isDarkMode, toggleTheme } = useTheme();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [readReceiptsEnabled, setReadReceiptsEnabled] = useState(true);
  const [onlineStatusEnabled, setOnlineStatusEnabled] = useState(true);

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAbout, setEditAbout] = useState("");
  const [formErrors, setFormErrors] = useState({});

  const loadProfile = useCallback(async () => {
    try {
      const data = await storageService.getUserProfile();
      setProfile(data);
      setEditName(data.name);
      setEditPhone(data.phone);
      setEditAbout(data.about);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const validateEditForm = () => {
    const errors = {};
    if (!editName.trim()) {
      errors.name = "Name cannot be empty.";
    }
    if (!editPhone.trim()) {
      errors.phone = "Phone number is required.";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveProfile = async () => {
    if (!validateEditForm()) return;

    const updated = {
      ...profile,
      name: editName.trim(),
      phone: editPhone.trim(),
      about: editAbout.trim() || "Available",
      avatar: editName.trim().slice(0, 2).toUpperCase(),
    };

    const success = await storageService.saveUserProfile(updated);
    if (success) {
      setProfile(updated);
      setEditModalVisible(false);
      setFormErrors({});
      Alert.alert("Success", "Your profile has been updated.");
    }
  };

  const handleResetData = () => {
    Alert.alert(
      "Reset All App Data",
      "This will restore all chats, contacts, and statuses to initial demo state. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            await storageService.resetAllData();
            loadProfile();
            Alert.alert("Reset Completed", "All data has been reset successfully.");
          },
        },
      ]
    );
  };

  if (loading || !profile) {
    return (
      <ScreenContainer>
        <LoadingIndicator message="Loading settings..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={true}>
      <View style={styles.header}>
        <Text
          style={[
            styles.headerTitle,
            { color: colors.text, fontSize: fontSize.display },
          ]}
        >
          Settings
        </Text>
      </View>

      <Card style={styles.profileCard}>
        <View style={styles.profileTop}>
          <Avatar
            text={profile.name}
            size={68}
            backgroundColor={profile.avatarColor}
          />
          <View style={styles.profileDetails}>
            <Text
              style={[
                styles.profileName,
                { color: colors.text, fontSize: fontSize.title },
              ]}
            >
              {profile.name}
            </Text>
            <Text
              style={[
                styles.profilePhone,
                { color: colors.textSecondary, fontSize: fontSize.small },
              ]}
            >
              {profile.phone}
            </Text>
            <Text
              style={[
                styles.profileAbout,
                { color: colors.textMuted, fontSize: fontSize.caption },
              ]}
              numberOfLines={2}
            >
              "{profile.about}"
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
          APPEARANCE & THEME
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>
              Dark Mode
            </Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              {isDarkMode ? "Dark palette active" : "Light palette active"}
            </Text>
          </View>
          <Switch
            value={isDarkMode}
            onValueChange={toggleTheme}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          NOTIFICATIONS & PRIVACY
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>
              Push Notifications
            </Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Receive alerts for incoming messages
            </Text>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={setNotificationsEnabled}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <Divider marginVertical={10} />

        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>
              Read Receipts
            </Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Show blue checkmarks when messages are viewed
            </Text>
          </View>
          <Switch
            value={readReceiptsEnabled}
            onValueChange={setReadReceiptsEnabled}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <Divider marginVertical={10} />

        <View style={styles.settingRow}>
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>
              Online Indicator
            </Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Allow friends to see your active status
            </Text>
          </View>
          <Switch
            value={onlineStatusEnabled}
            onValueChange={setOnlineStatusEnabled}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          DATA & STORAGE
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <Pressable
          onPress={handleResetData}
          style={({ pressed }) => [
            styles.actionRow,
            pressed && { opacity: 0.7 },
          ]}
        >
          <View>
            <Text style={[styles.dangerLabel, { color: colors.danger }]}>
              Reset Sample Data
            </Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Restore initial chats, contacts and statuses
            </Text>
          </View>
          <Text style={[styles.dangerAction, { color: colors.danger }]}>
            Reset
          </Text>
        </Pressable>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          ABOUT
        </Text>
      </View>
      <Card style={styles.settingsGroup}>
        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>
            Application Version
          </Text>
          <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
            1.0.0
          </Text>
        </View>
        <Divider marginVertical={10} />
        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>
            Framework
          </Text>
          <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
            React Native & Expo
          </Text>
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
              <Text
                style={[
                  styles.modalTitle,
                  { color: colors.text, fontSize: fontSize.title },
                ]}
              >
                Edit Profile
              </Text>
              <IconButton
                icon="✕"
                size={32}
                onPress={() => setEditModalVisible(false)}
              />
            </View>

            <Input
              label="Display Name"
              value={editName}
              onChangeText={setEditName}
              error={formErrors.name}
            />

            <Input
              label="Phone"
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
              error={formErrors.phone}
            />

            <Input
              label="About"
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
  bottomSpace: {
    height: 32,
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
  modalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
    marginBottom: 10,
  },
  footerBtn: {
    flex: 1,
    marginHorizontal: 6,
    alignSelf: "stretch",
  },
});
