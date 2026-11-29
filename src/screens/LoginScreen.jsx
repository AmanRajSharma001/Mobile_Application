import React, { useState, useEffect, useCallback } from "react";
import { StyleSheet, View, Text, Pressable, ScrollView, Modal, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Device from "expo-device";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import { getApiBaseUrl, setCustomServerUrl } from "../config/api";
import { Input, Button, ErrorBanner, Card, IconButton } from "../components/common";

export default function LoginScreen({ navigation }) {
  const { colors, fontSize } = useTheme();
  const { login, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [serverModalVisible, setServerModalVisible] = useState(false);
  const [serverInput, setServerInput] = useState(getApiBaseUrl());
  const [activeServer, setActiveServer] = useState(getApiBaseUrl());
  const [serverStatus, setServerStatus] = useState("checking");
  const [testingModalServer, setTestingModalServer] = useState(false);

  const checkServerConnection = useCallback(async () => {
    setActiveServer(getApiBaseUrl());
    setServerStatus("checking");
    try {
      await apiService.checkHealth();
      setServerStatus("connected");
      return true;
    } catch (e) {
      setServerStatus("unreachable");
      return false;
    }
  }, []);

  useEffect(() => {
    checkServerConnection();
  }, [checkServerConnection]);

  const isPhysicalUsingEmulatorHost =
    Platform.OS === "android" && Device.isDevice && activeServer.includes("10.0.2.2");

  const handleLogin = async (userToLogin, passToLogin) => {
    const u = userToLogin || username;
    const p = passToLogin || password;

    if (!u.trim() || !p) {
      setError("Please enter both username and password");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      clearSessionExpiredMessage();
      await login(u.trim(), p);
    } catch (err) {
      const msg = err.message || "Failed to sign in. Please verify your credentials.";
      if (isPhysicalUsingEmulatorHost) {
        setError(
          `Cannot reach ${activeServer} from a physical phone. Tap "Configure Server" below and enter your computer's LAN IP (e.g. http://192.168.1.x:3001) or public backend URL.`
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (demoUsername) => {
    setUsername(demoUsername);
    setPassword("password123");
    handleLogin(demoUsername, "password123");
  };

  const handleApplyServer = async () => {
    const clean = await setCustomServerUrl(serverInput);
    setServerInput(clean);
    setActiveServer(clean);
    setServerModalVisible(false);
    const ok = await checkServerConnection();
    if (ok) {
      Alert.alert("Connected", `Successfully connected to backend:\n${clean}`);
    } else {
      Alert.alert(
        "Server Saved (Unreachable)",
        `Saved URL:\n${clean}\n\nMake sure the backend server is running and reachable on this network.`
      );
    }
  };

  const handleTestModalServer = async () => {
    try {
      setTestingModalServer(true);
      const clean = await setCustomServerUrl(serverInput);
      setServerInput(clean);
      setActiveServer(clean);
      await apiService.checkHealth();
      setServerStatus("connected");
      Alert.alert("Connection Successful", `Backend responded at:\n${clean}`);
    } catch (e) {
      setServerStatus("unreachable");
      Alert.alert(
        "Connection Failed",
        `Could not reach ${serverInput}.\n\nCheck that the Node server is running on port 3001 and both devices are on the same Wi-Fi (or use your deployed HTTPS URL).`
      );
    } finally {
      setTestingModalServer(false);
    }
  };

  const activeError = error || sessionExpiredMessage;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={[styles.logoCircle, { backgroundColor: colors.primary }]}>
            <Text style={styles.logoIcon}>💬</Text>
          </View>
          <Text style={[styles.title, { color: colors.text, fontSize: fontSize.display }]}>
            Welcome Back
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary, fontSize: fontSize.body }]}>
            Sign in to continue real-time messaging
          </Text>
        </View>

        <Pressable
          onPress={() => {
            setServerInput(getApiBaseUrl());
            setServerModalVisible(true);
          }}
          style={[
            styles.serverStatusPill,
            {
              backgroundColor:
                serverStatus === "connected"
                  ? "#dcfce7"
                  : serverStatus === "checking"
                  ? "#fef3c7"
                  : "#fee2e2",
              borderColor:
                serverStatus === "connected"
                  ? "#16a34a"
                  : serverStatus === "checking"
                  ? "#d97706"
                  : "#dc2626",
            },
          ]}
        >
          <Text
            style={[
              styles.serverStatusText,
              {
                color:
                  serverStatus === "connected"
                    ? "#166534"
                    : serverStatus === "checking"
                    ? "#92400e"
                    : "#991b1b",
              },
            ]}
            numberOfLines={2}
          >
            {serverStatus === "connected"
              ? `● Backend Connected: ${activeServer}`
              : serverStatus === "checking"
              ? `● Checking Backend: ${activeServer}...`
              : isPhysicalUsingEmulatorHost
              ? `● Tap to set LAN IP / Backend URL (10.0.2.2 is emulator-only)`
              : `● Backend Unreachable (${activeServer}) · Tap to configure`}
          </Text>
        </Pressable>

        {activeError ? (
          <ErrorBanner
            message={activeError}
            onDismiss={() => {
              setError(null);
              clearSessionExpiredMessage();
            }}
            style={styles.errorBanner}
          />
        ) : null}

        <Card style={styles.formCard}>
          <Input
            label="Username"
            placeholder="e.g. aman"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
          />

          <Input
            label="Password"
            placeholder="Enter password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <Button
            title="Sign In"
            onPress={() => handleLogin()}
            loading={loading}
            fullWidth
            style={styles.loginBtn}
          />

          <View style={styles.registerPrompt}>
            <Text style={{ color: colors.textSecondary, fontSize: fontSize.caption }}>
              Don't have an account?{" "}
            </Text>
            <Pressable onPress={() => navigation.navigate("Register")}>
              <Text style={{ color: colors.primary, fontWeight: "700", fontSize: fontSize.caption }}>
                Create one
              </Text>
            </Pressable>
          </View>
        </Card>

        <View style={styles.quickSection}>
          <Text style={[styles.quickTitle, { color: colors.textSecondary, fontSize: fontSize.caption }]}>
            TEST WITH PRE-CONFIGURED DEMO USERS
          </Text>
          <View style={styles.quickButtons}>
            <Pressable
              style={[styles.quickBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
              onPress={() => handleQuickLogin("aman")}
            >
              <Text style={[styles.quickText, { color: colors.text }]}>👤 Aman (User 1)</Text>
            </Pressable>
            <Pressable
              style={[styles.quickBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
              onPress={() => handleQuickLogin("priya")}
            >
              <Text style={[styles.quickText, { color: colors.text }]}>👤 Priya (User 2)</Text>
            </Pressable>
          </View>

          <View style={styles.serverActionsRow}>
            <Pressable
              onPress={() => {
                setServerInput(getApiBaseUrl());
                setServerModalVisible(true);
              }}
              style={styles.serverLink}
            >
              <Text style={[styles.serverLinkText, { color: colors.primary }]}>
                Configure Server URL
              </Text>
            </Pressable>
            <Pressable onPress={checkServerConnection} style={styles.serverLink}>
              <Text style={[styles.serverLinkText, { color: colors.textSecondary }]}>
                Re-check Connection
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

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
                Backend Server URL
              </Text>
              <IconButton icon="✕" size={32} onPress={() => setServerModalVisible(false)} />
            </View>
            <Text style={[styles.modalHint, { color: colors.textSecondary }]}>
              Physical phone: enter your computer's LAN IP (e.g. http://192.168.1.5:3001) or HTTPS backend URL. Android emulator uses http://10.0.2.2:3001.
            </Text>
            <Input
              label="Server URL"
              value={serverInput}
              onChangeText={setServerInput}
              autoCapitalize="none"
              placeholder="http://192.168.1.x:3001"
            />
            <Button
              title="Test Connection"
              variant="outline"
              size="sm"
              loading={testingModalServer}
              onPress={handleTestModalServer}
              fullWidth
              style={styles.testBtn}
            />
            <View style={styles.modalFooter}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setServerModalVisible(false)}
                style={styles.footerBtn}
              />
              <Button
                title="Save"
                variant="primary"
                onPress={handleApplyServer}
                style={styles.footerBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    justifyContent: "center",
  },
  header: {
    alignItems: "center",
    marginBottom: 18,
  },
  logoCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  logoIcon: {
    fontSize: 32,
  },
  title: {
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 6,
    textAlign: "center",
  },
  serverStatusPill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
    alignItems: "center",
  },
  serverStatusText: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  errorBanner: {
    marginBottom: 16,
  },
  formCard: {
    padding: 20,
    borderRadius: 16,
  },
  loginBtn: {
    marginTop: 12,
  },
  registerPrompt: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 18,
  },
  quickSection: {
    marginTop: 24,
    alignItems: "center",
  },
  quickTitle: {
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  quickButtons: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
  quickBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickText: {
    fontSize: 13,
    fontWeight: "600",
  },
  serverActionsRow: {
    flexDirection: "row",
    gap: 18,
    marginTop: 16,
  },
  serverLink: {
    paddingVertical: 6,
  },
  serverLinkText: {
    fontSize: 12,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    borderRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  modalTitle: {
    fontWeight: "700",
  },
  modalHint: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  testBtn: {
    marginTop: 10,
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
  footerBtn: {
    flex: 1,
  },
});
