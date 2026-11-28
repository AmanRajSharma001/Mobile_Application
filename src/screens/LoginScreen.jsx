import React, { useState } from "react";
import { StyleSheet, View, Text, Pressable, ScrollView, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { Input, Button, ErrorBanner, Card } from "../components/common";

export default function LoginScreen({ navigation }) {
  const { colors, spacing, fontSize, fontWeight } = useTheme();
  const { login } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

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

        {error ? (
          <ErrorBanner message={error} onDismiss={() => setError(null)} style={styles.errorBanner} />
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
        </View>
      </ScrollView>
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
});
