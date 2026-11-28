import React, { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "./src/theme";
import { AuthProvider } from "./src/context/AuthContext";
import { AppNavigator } from "./src/navigation";
import { notificationService } from "./src/services/notificationService";
import { navigationRef } from "./src/navigation/navigationRef";

function navigateToChat(data) {
  if (!data?.conversationId) return;
  if (navigationRef.isReady()) {
    navigationRef.navigate("IndividualChat", {
      chatId: data.conversationId,
      name: data.senderName || "Chat",
    });
  }
}

function RootContent() {
  const { isDarkMode } = useTheme();

  useEffect(() => {
    const foregroundSub = notificationService.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification?.request?.content?.data || {};
        navigateToChat(data);
      }
    );

    notificationService.getLastNotificationResponseAsync().then((response) => {
      if (response?.notification?.request?.content?.data) {
        const data = response.notification.request.content.data;
        setTimeout(() => navigateToChat(data), 500);
      }
    });

    return () => {
      foregroundSub.remove();
    };
  }, []);

  return (
    <>
      <StatusBar style={isDarkMode ? "light" : "dark"} />
      <AppNavigator />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider>
          <RootContent />
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
