import React, { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "./src/theme";
import { AuthProvider } from "./src/context/AuthContext";
import { AppNavigator } from "./src/navigation";
import { notificationService } from "./src/services/notificationService";
import { navigationRef } from "./src/navigation/navigationRef";

function RootContent() {
  const { isDarkMode } = useTheme();

  useEffect(() => {
    const subscription = notificationService.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification?.request?.content?.data || {};
        const conversationId = data.conversationId;
        const senderName = data.senderName || "Chat";

        if (conversationId && navigationRef.isReady()) {
          navigationRef.navigate("IndividualChat", {
            chatId: conversationId,
            name: senderName,
          });
        }
      }
    );

    return () => {
      subscription.remove();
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
