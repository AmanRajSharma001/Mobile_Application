import React, { useState } from "react";
import { StyleSheet, View, Text, Pressable, Alert } from "react-native";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import { mediaService } from "../services/mediaService";
import {
  ScreenContainer,
  Avatar,
  Card,
  Input,
  Button,
  IconButton,
  ErrorBanner,
} from "../components/common";

export default function EditProfileScreen({ navigation }) {
  const { colors, fontSize } = useTheme();
  const { user, updateProfile } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [about, setAbout] = useState(user?.about || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || null);
  const [pendingAsset, setPendingAsset] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const handlePickFromGallery = async () => {
    const res = await mediaService.pickFromGallery({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (res.status === "picked" && res.asset) {
      setPendingAsset(res.asset);
      setAvatarUrl(res.asset.uri);
    }
  };

  const handleTakePhoto = async () => {
    const res = await mediaService.captureWithCamera(
      {
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      },
      handlePickFromGallery
    );
    if (res.status === "picked" && res.asset) {
      setPendingAsset(res.asset);
      setAvatarUrl(res.asset.uri);
    }
  };

  const handleChangeAvatar = () => {
    const options = [
      { text: "Take Photo", onPress: handleTakePhoto },
      { text: "Choose from Gallery", onPress: handlePickFromGallery },
    ];
    if (avatarUrl) {
      options.push({
        text: "Remove Photo",
        style: "destructive",
        onPress: () => {
          setPendingAsset(null);
          setAvatarUrl(null);
        },
      });
    }
    options.push({ text: "Cancel", style: "cancel" });
    Alert.alert("Profile Photo", "Choose an option", options);
  };

  const handleSave = async () => {
    const nextErrors = {};
    if (!name.trim()) {
      nextErrors.name = "Display name cannot be empty.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      setSaving(true);
      setError(null);
      let finalAvatarUrl = avatarUrl;

      if (pendingAsset) {
        const uploaded = await apiService.uploadMedia(
          pendingAsset.uri,
          pendingAsset.fileName,
          pendingAsset.mimeType
        );
        finalAvatarUrl = uploaded.mediaUrl;
      }

      await updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        about: about.trim() || "Available",
        avatar_url: finalAvatarUrl,
      });

      Alert.alert("Profile Updated", "Your profile changes have been saved.", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      setError(err.message || "Failed to save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer scrollable={true}>
      <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <IconButton icon="←" size={36} onPress={() => navigation.goBack()} />
        <Text style={[styles.headerTitle, { color: colors.text, fontSize: fontSize.title }]}>
          Edit Profile
        </Text>
      </View>

      {error ? (
        <ErrorBanner message={error} onRetry={handleSave} onDismiss={() => setError(null)} />
      ) : null}

      <View style={styles.avatarSection}>
        <Pressable onPress={handleChangeAvatar} style={styles.avatarTap}>
          <Avatar
            text={name || user?.name || "User"}
            imageUrl={avatarUrl}
            size={100}
            backgroundColor={user?.avatar_color || "#1f7aec"}
          />
          <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
            <Text style={styles.cameraIcon}>📷</Text>
          </View>
        </Pressable>
        <Pressable onPress={handleChangeAvatar}>
          <Text style={[styles.changePhotoText, { color: colors.primary }]}>
            Change Profile Photo
          </Text>
        </Pressable>
      </View>

      <Card style={styles.formCard}>
        <Input
          label="Display Name"
          value={name}
          onChangeText={(val) => {
            setName(val);
            setFieldErrors((prev) => ({ ...prev, name: null }));
          }}
          error={fieldErrors.name}
          placeholder="Your full name"
        />

        <Input
          label="Phone Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="+91 98765 43210"
        />

        <Input
          label="About / Bio"
          value={about}
          onChangeText={setAbout}
          multiline
          numberOfLines={3}
          placeholder="Hey there! I am using ChatApp."
        />

        <View style={styles.actions}>
          <Button
            title="Cancel"
            variant="outline"
            onPress={() => navigation.goBack()}
            style={styles.actionBtn}
          />
          <Button
            title="Save Changes"
            variant="primary"
            loading={saving}
            onPress={handleSave}
            style={styles.actionBtn}
          />
        </View>
      </Card>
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
  avatarSection: {
    alignItems: "center",
    paddingVertical: 24,
  },
  avatarTap: {
    position: "relative",
  },
  cameraBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  cameraIcon: {
    fontSize: 16,
  },
  changePhotoText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: "700",
  },
  formCard: {
    marginHorizontal: 16,
    padding: 18,
    marginBottom: 28,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 18,
  },
  actionBtn: {
    flex: 1,
  },
});
