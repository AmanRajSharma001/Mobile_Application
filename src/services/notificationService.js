import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { apiService } from "./apiService";

let currentActiveConversationId = null;
let localPrefs = {
  notifications_enabled: true,
  sound_enabled: true,
};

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

    if (currentActiveConversationId && Number(notifChatId) === Number(currentActiveConversationId)) {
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

export const notificationService = {
  setLocalPreferences(prefs) {
    localPrefs = {
      ...localPrefs,
      ...prefs,
    };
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

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("chat-messages", {
        name: "Chat Messages",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#1f7aec",
        sound: "default",
      });
    }

    if (!Device.isDevice) {
      return {
        token: null,
        status: "simulator",
        message: "Push notifications require a physical device"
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
        message: "Push notification permissions were not granted"
      };
    }

    try {
      const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
      const pushTokenData = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined
      );
      token = pushTokenData.data;

      if (token) {
        try {
          await apiService.registerPushToken(token);
        } catch (apiErr) {
        }
      }

      return {
        token,
        status: "granted",
        message: "Push notifications registered successfully"
      };
    } catch (e) {
      return {
        token: null,
        status: "error",
        message: e.message || "Failed to retrieve push token"
      };
    }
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
  }
};
