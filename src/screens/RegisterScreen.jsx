import React, { useState } from "react";
import { StyleSheet, View, Text, Pressable, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { Input, Button, ErrorBanner, Card } from "../components/common";

export default function RegisterScreen({ navigation }) {
  const { colors, spacing, fontSize, fontWeight } = useTheme();
  const { register } = useAuth();

  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [about, setAbout] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleRegister = async () => {
    if (!username.trim() || !name.trim() || !password) {
      setError("Username, full name and password are required");
      return;
    }

    if (username.trim().length < 3) {
      setError("Username must be at least 3 characters");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await register({
        username: username.trim().toLowerCase(),
        name: name.trim(),
        phone: phone.trim(),
        about: about.trim() || "Hey there! I am using ChatApp.",
        password
      });
    } catch (err) {
      setError(err.message || "Failed to create account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text, fontSize: fontSize.display }]}>
            Create Account
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary, fontSize: fontSize.body }]}>
            Join the conversation with instant real-time messaging
          </Text>
        </View>

        {error ? (
          <ErrorBanner message={error} onDismiss={() => setError(null)} style={styles.errorBanner} />
        ) : null}

        <Card style={styles.formCard}>
          <Input
            label="Username"
            placeholder="e.g. rahul123"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
          />

          <Input
            label="Full Name"
            placeholder="e.g. Rahul Sharma"
            value={name}
            onChangeText={setName}
          />

          <Input
            label="Phone (Optional)"
            placeholder="e.g. +91 98765 43210"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />

          <Input
            label="Status / Bio"
            placeholder="e.g. Available"
            value={about}
            onChangeText={setAbout}
          />

          <Input
            label="Password"
            placeholder="Minimum 6 characters"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <Input
            label="Confirm Password"
            placeholder="Repeat password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
          />

          <Button
            title="Create Account"
            onPress={handleRegister}
            loading={loading}
            fullWidth
            style={styles.registerBtn}
          />

          <View style={styles.loginPrompt}>
            <Text style={{ color: colors.textSecondary, fontSize: fontSize.caption }}>
              Already registered?{" "}
            </Text>
            <Pressable onPress={() => navigation.navigate("Login")}>
              <Text style={{ color: colors.primary, fontWeight: "700", fontSize: fontSize.caption }}>
                Sign In
              </Text>
            </Pressable>
          </View>
        </Card>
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
    marginBottom: 24,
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
  registerBtn: {
    marginTop: 12,
  },
  loginPrompt: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 18,
  },
});
