import { Alert, Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";

function normalizeMimeType(mimeType, fileName = "") {
  if (mimeType && mimeType.includes("/")) {
    return mimeType;
  }
  const lower = String(fileName || "").toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".heic") || lower.endsWith(".heif")) return "image/heic";
  return "image/jpeg";
}

function promptWithRationale(title, message) {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Not Now", style: "cancel", onPress: () => resolve(false) },
      { text: "Continue", onPress: () => resolve(true) },
    ]);
  });
}

function promptOpenSettings(title, message, onFallback = null) {
  const buttons = [{ text: "Cancel", style: "cancel" }];
  if (onFallback) {
    buttons.push({ text: "Use Gallery", onPress: onFallback });
  }
  buttons.push({
    text: "Open Settings",
    onPress: () => Linking.openSettings(),
  });
  Alert.alert(title, message, buttons);
}

async function ensurePermission(kind, onFallback = null) {
  const isCamera = kind === "camera";
  const getPerm = isCamera
    ? ImagePicker.getCameraPermissionsAsync
    : ImagePicker.getMediaLibraryPermissionsAsync;
  const reqPerm = isCamera
    ? ImagePicker.requestCameraPermissionsAsync
    : ImagePicker.requestMediaLibraryPermissionsAsync;

  const current = await getPerm();
  if (current.granted) {
    return { granted: true, status: "granted" };
  }

  if (current.status === "denied" && !current.canAskAgain) {
    promptOpenSettings(
      isCamera ? "Camera Access Required" : "Photo Library Access Required",
      isCamera
        ? "Camera access was permanently denied or revoked. Open Device Settings to enable Camera permission for ChatApp."
        : "Photo library access was permanently denied or revoked. Open Device Settings to allow ChatApp to read your photos.",
      isCamera ? onFallback : null
    );
    return { granted: false, status: "blocked" };
  }

  const agreed = await promptWithRationale(
    isCamera ? "Allow Camera Access" : "Allow Photo Library Access",
    isCamera
      ? "ChatApp uses your camera so you can take photos and share them in conversations or set your profile picture."
      : "ChatApp needs access to your photo library so you can preview and share images in conversations."
  );

  if (!agreed) {
    return { granted: false, status: "cancelled" };
  }

  const requested = await reqPerm();
  if (requested.granted) {
    return { granted: true, status: "granted" };
  }

  if (!requested.canAskAgain) {
    promptOpenSettings(
      isCamera ? "Permission Required" : "Photo Access Required",
      isCamera
        ? "Enable Camera permission in Device Settings to take photos."
        : "Enable Photos permission in Device Settings to select images.",
      isCamera ? onFallback : null
    );
    return { granted: false, status: "blocked" };
  }

  Alert.alert(
    isCamera ? "Camera Permission Denied" : "Gallery Permission Denied",
    isCamera
      ? "You can still choose an existing photo from your gallery or send text messages."
      : "Photo selection was cancelled because library permission was denied."
  );
  return { granted: false, status: "denied" };
}

export const mediaService = {
  async pickFromGallery(options = {}) {
    const perm = await ensurePermission("gallery");
    if (!perm.granted) {
      return { status: perm.status, asset: null };
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: options.allowsEditing ?? false,
        aspect: options.aspect,
        quality: options.quality ?? 0.8,
      });

      if (result.canceled || !result.assets?.length) {
        return { status: "canceled", asset: null };
      }

      const asset = result.assets[0];
      const resolvedName = asset.fileName || `gallery_${Date.now()}.jpg`;
      return {
        status: "picked",
        asset: {
          uri: asset.uri,
          fileName: resolvedName,
          mimeType: normalizeMimeType(asset.mimeType, resolvedName),
          width: asset.width,
          height: asset.height,
        },
      };
    } catch (e) {
      Alert.alert("Gallery Error", e.message || "Unable to open photo gallery on this device.");
      return { status: "error", asset: null };
    }
  },

  async captureWithCamera(options = {}, onGalleryFallback = null) {
    const perm = await ensurePermission("camera", onGalleryFallback);
    if (!perm.granted) {
      return { status: perm.status, asset: null };
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: options.allowsEditing ?? false,
        aspect: options.aspect,
        quality: options.quality ?? 0.8,
      });

      if (result.canceled || !result.assets?.length) {
        return { status: "canceled", asset: null };
      }

      const asset = result.assets[0];
      const resolvedName = asset.fileName || `camera_${Date.now()}.jpg`;
      return {
        status: "picked",
        asset: {
          uri: asset.uri,
          fileName: resolvedName,
          mimeType: normalizeMimeType(asset.mimeType, resolvedName),
          width: asset.width,
          height: asset.height,
        },
      };
    } catch (e) {
      const buttons = [{ text: "OK", style: "cancel" }];
      if (onGalleryFallback) {
        buttons.unshift({ text: "Choose from Gallery", onPress: onGalleryFallback });
      }
      Alert.alert(
        "Camera Unavailable",
        "Camera hardware could not be opened on this device. You can select an image from your gallery instead.",
        buttons
      );
      return { status: "unavailable", asset: null };
    }
  },
};
