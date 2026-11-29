import React, { useState, useEffect, useCallback } from "react";
import { StyleSheet, View, Text, Switch, Pressable } from "react-native";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import {
  ScreenContainer,
  Card,
  Divider,
  IconButton,
  ErrorBanner,
  LoadingIndicator,
} from "../components/common";

export default function PrivacySettingsScreen({ navigation }) {
  const { colors, fontSize } = useTheme();
  const { userSettings, updateSettings } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastSeenVisibility, setLastSeenVisibility] = useState("everyone");
  const [onlineStatusEnabled, setOnlineStatusEnabled] = useState(true);
  const [readReceiptsEnabled, setReadReceiptsEnabled] = useState(true);

  const loadPrivacy = useCallback(async () => {
    try {
      setError(null);
      const remote = await apiService.getSettings();
      if (remote) {
        setLastSeenVisibility(remote.last_seen_visibility || "everyone");
        setOnlineStatusEnabled(Boolean(remote.online_visibility));
        setReadReceiptsEnabled(Boolean(remote.read_receipts_enabled));
      }
    } catch (e) {
      if (userSettings) {
        setLastSeenVisibility(userSettings.last_seen_visibility || "everyone");
        setOnlineStatusEnabled(Boolean(userSettings.online_visibility));
        setReadReceiptsEnabled(Boolean(userSettings.read_receipts_enabled));
      } else {
        setError("Could not load privacy preferences from server.");
      }
    } finally {
      setLoading(false);
    }
  }, [userSettings]);

  useEffect(() => {
    loadPrivacy();
  }, [loadPrivacy]);

  const handleChangeLastSeen = async (option) => {
    setLastSeenVisibility(option);
    try {
      await updateSettings({ last_seen_visibility: option });
    } catch (e) {
      setError("Failed to update last seen preference.");
    }
  };

  const handleToggleOnline = async (val) => {
    setOnlineStatusEnabled(val);
    try {
      await updateSettings({ online_visibility: val ? 1 : 0 });
    } catch (e) {
      setError("Failed to update online visibility.");
    }
  };

  const handleToggleReadReceipts = async (val) => {
    setReadReceiptsEnabled(val);
    try {
      await updateSettings({ read_receipts_enabled: val ? 1 : 0 });
    } catch (e) {
      setError("Failed to update read receipts preference.");
    }
  };

  return (
    <ScreenContainer scrollable={true}>
      <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <IconButton icon="←" size={36} onPress={() => navigation.goBack()} />
        <Text style={[styles.headerTitle, { color: colors.text, fontSize: fontSize.title }]}>
          Privacy Settings
        </Text>
      </View>

      {error ? (
        <ErrorBanner message={error} onRetry={loadPrivacy} onDismiss={() => setError(null)} />
      ) : null}

      {loading ? (
        <LoadingIndicator message="Loading privacy settings..." />
      ) : (
        <Card style={styles.groupCard}>
          <View style={styles.privacyColumn}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Who Can See Last Seen</Text>
            <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
              Controls visibility of your last seen timestamp and active status
            </Text>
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

          <Divider marginVertical={14} />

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

          <Divider marginVertical={14} />

          <View style={styles.settingRow}>
            <View style={styles.settingTextGroup}>
              <Text style={[styles.settingLabel, { color: colors.text }]}>Read Receipts</Text>
              <Text style={[styles.settingSub, { color: colors.textSecondary }]}>
                Show blue double checks when you open messages
              </Text>
            </View>
            <Switch
              value={readReceiptsEnabled}
              onValueChange={handleToggleReadReceipts}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#ffffff"
            />
          </View>

          <Divider marginVertical={14} />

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
  privacyColumn: {
    gap: 8,
  },
  chipsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  optionChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
  },
  optionChipText: {
    fontSize: 12,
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
});
