import React, { useState } from "react";
import { StyleSheet, View, Text, Pressable, ScrollView, Modal, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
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
      setError(err.message || "Failed to sign in. Please verify your credentials.");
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
    setServerModalVisible(false);
    Alert.alert("Server Updated", `Backend URL set to:\n${clean}`);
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

          <Pressable
            onPress={() => {
              setServerInput(getApiBaseUrl());
              setServerModalVisible(true);
            }}
            style={styles.serverLink}
          >
            <Text style={[styles.serverLinkText, { color: colors.textSecondary }]}>
              Server: {getApiBaseUrl()} (Configure)
            </Text>
          </Pressable>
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
            <Input
              label="Server URL"
              value={serverInput}
              onChangeText={setServerInput}
              autoCapitalize="none"
              placeholder="https://your-backend.example.com"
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
    marginBottom: 28,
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
    marginTop: 28,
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
  serverLink: {
    marginTop: 18,
    paddingVertical: 6,
  },
  serverLinkText: {
    fontSize: 12,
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
    marginBottom: 12,
  },
  modalTitle: {
    fontWeight: "700",
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  footerBtn: {
    flex: 1,
  },
});
