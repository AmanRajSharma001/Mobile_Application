import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { apiService } from "./apiService";
import { storageService } from "./storageService";

const NOTIF_PREFS_KEY = "@chatapp_notif_prefs";

let currentActiveConversationId = null;
let localPrefs = {
  notifications_enabled: true,
  sound_enabled: true,
  vibration_enabled: true,
  preview_enabled: true,
};

AsyncStorage.getItem(NOTIF_PREFS_KEY)
  .then((raw) => {
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        localPrefs = { ...localPrefs, ...parsed };
      }
    }
  })
  .catch(() => {});

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data || {};
    const notifChatId = data.conversationId;

    if (!localPrefs.notifications_enabled) {
      return {
        shouldShowAlert: false,
        shouldPlaySound: false,
        shouldSetBadge: false,
      };
    }

    const isAppActive = AppState.currentState === "active";
    if (
      isAppActive &&
      currentActiveConversationId &&
      notifChatId &&
      Number(notifChatId) === Number(currentActiveConversationId)
    ) {
      return {
        shouldShowAlert: false,
        shouldPlaySound: false,
        shouldSetBadge: false,
      };
    }

    return {
      shouldShowAlert: true,
      shouldPlaySound: Boolean(localPrefs.sound_enabled),
      shouldSetBadge: true,
    };
  },
});

async function setupAndroidChannels() {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync("chat-messages", {
    name: "Chat Messages",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    enableVibrate: true,
    lightColor: "#1f7aec",
    sound: "default",
  });

  await Notifications.setNotificationChannelAsync("chat-messages-silent", {
    name: "Chat Messages (Vibrate Only)",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    enableVibrate: true,
    lightColor: "#1f7aec",
    sound: null,
  });

  await Notifications.setNotificationChannelAsync("chat-messages-quiet", {
    name: "Chat Messages (No Vibration)",
    importance: Notifications.AndroidImportance.HIGH,
    enableVibrate: false,
    lightColor: "#1f7aec",
    sound: "default",
  });

  await Notifications.setNotificationChannelAsync("chat-messages-muted", {
    name: "Chat Messages (Silent)",
    importance: Notifications.AndroidImportance.DEFAULT,
    enableVibrate: false,
    sound: null,
  });
}

function getPreferredChannelId() {
  const soundOn = Boolean(localPrefs.sound_enabled);
  const vibOn = Boolean(localPrefs.vibration_enabled);
  if (soundOn && vibOn) return "chat-messages";
  if (!soundOn && vibOn) return "chat-messages-silent";
  if (soundOn && !vibOn) return "chat-messages-quiet";
  return "chat-messages-muted";
}

export const notificationService = {
  async setLocalPreferences(prefs) {
    localPrefs = {
      ...localPrefs,
      ...prefs,
    };
    try {
      await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(localPrefs));
    } catch (e) {
    }
  },

  getLocalPreferences() {
    return { ...localPrefs };
  },

  async getPermissionStatusAsync() {
    try {
      const res = await Notifications.getPermissionsAsync();
      return {
        status: res.status,
        canAskAgain: res.canAskAgain,
      };
    } catch (e) {
      return { status: "undetermined", canAskAgain: true };
    }
  },

  async requestPermissionAsync() {
    await setupAndroidChannels();
    const current = await Notifications.getPermissionsAsync();
    if (current.status === "granted") {
      return { status: "granted", canAskAgain: current.canAskAgain };
    }
    const requested = await Notifications.requestPermissionsAsync();
    return {
      status: requested.status,
      canAskAgain: requested.canAskAgain,
    };
  },

  setActiveConversation(conversationId) {
    currentActiveConversationId = conversationId;
  },

  clearActiveConversation() {
    currentActiveConversationId = null;
  },

  getActiveConversation() {
    return currentActiveConversationId;
  },

  async registerForPushNotificationsAsync() {
    let token = null;

    await setupAndroidChannels();

    if (!Device.isDevice) {
      return {
        token: null,
        status: "simulator",
        message: "Remote push tokens require a physical device",
      };
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      return {
        token: null,
        status: "denied",
        message: "Push notification permissions were not granted",
      };
    }

    try {
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
      const pushTokenData = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined
      );
      token = pushTokenData.data;

      if (token) {
        await storageService.savePushToken(token);
        try {
          await apiService.registerPushToken(token);
        } catch (apiErr) {
        }
      }

      return {
        token,
        status: "granted",
        message: "Push notifications registered successfully",
      };
    } catch (e) {
      return {
        token: null,
        status: "error",
        message: e.message || "Failed to retrieve push token",
      };
    }
  },

  subscribeToTokenRefresh() {
    return Notifications.addPushTokenListener(async (tokenData) => {
      try {
        const refreshed = tokenData?.data;
        if (!refreshed) return;
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
        const expoRes = await Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined
        );
        const expoToken = expoRes?.data;
        if (expoToken) {
          await storageService.savePushToken(expoToken);
          await apiService.registerPushToken(expoToken);
        }
      } catch (e) {
      }
    });
  },

  async scheduleLocalNotification(title, body, data = {}) {
    if (!localPrefs.notifications_enabled) {
      return { scheduled: false, reason: "Notifications disabled in preferences" };
    }
    const { status } = await this.getPermissionStatusAsync();
    if (status !== "granted") {
      const req = await this.requestPermissionAsync();
      if (req.status !== "granted") {
        return { scheduled: false, reason: "Notification permission denied" };
      }
    }
    await setupAndroidChannels();
    const displayBody = localPrefs.preview_enabled ? body : "New message received";
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: displayBody,
        sound: localPrefs.sound_enabled ? "default" : false,
        data,
        ...(Platform.OS === "android" ? { channelId: getPreferredChannelId() } : {}),
      },
      trigger: null,
    });
    return { scheduled: true, id };
  },

  addNotificationReceivedListener(callback) {
    return Notifications.addNotificationReceivedListener(callback);
  },

  addNotificationResponseReceivedListener(callback) {
    return Notifications.addNotificationResponseReceivedListener(callback);
  },

  async getLastNotificationResponseAsync() {
    try {
      return await Notifications.getLastNotificationResponseAsync();
    } catch (e) {
      return null;
    }
  },

  async dismissAllNotificationsAsync() {
    try {
      await Notifications.dismissAllNotificationsAsync();
    } catch (e) {
    }
  },
};
