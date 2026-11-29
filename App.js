import React, { useEffect, useRef } from "react";
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "./src/theme";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { AppNavigator } from "./src/navigation";
import { notificationService } from "./src/services/notificationService";
import { socketService } from "./src/services/socketService";
import { queueChatDeepLink } from "./src/navigation/navigationRef";

function RootContent() {
  const { isDarkMode } = useTheme();
  const { isAuthenticated, token, user } = useAuth();
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    const foregroundSub = notificationService.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification?.request?.content?.data || {};
        queueChatDeepLink(data);
      }
    );

    const tokenSub = notificationService.subscribeToTokenRefresh();

    notificationService.getLastNotificationResponseAsync().then((response) => {
      const data = response?.notification?.request?.content?.data;
      if (data?.conversationId) {
        queueChatDeepLink(data);
      }
    });

    return () => {
      foregroundSub.remove();
      tokenSub.remove();
    };
  }, []);

  useEffect(() => {
    const appStateSub = AppState.addEventListener("change", (nextAppState) => {
      const previous = appStateRef.current;
      appStateRef.current = nextAppState;

      if (nextAppState === "background" || nextAppState === "inactive") {
        const activeId = socketService.currentActiveChatId;
        if (activeId) {
          socketService.clearActiveChat(activeId, true);
        }
        notificationService.clearActiveConversation();
      } else if (nextAppState === "active" && previous !== "active") {
        if (isAuthenticated && token && user?.id) {
          socketService.reconnectNow();
          const activeId = socketService.currentActiveChatId;
          if (activeId) {
            notificationService.setActiveConversation(activeId);
            socketService.setActiveChat(activeId);
          }
          socketService.emit("app:foreground", { timestamp: Date.now() });
        }
      }
    });

    const netInfoUnsub = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      socketService.emit("network:change", { isOnline: online });
      if (online && isAuthenticated && AppState.currentState === "active") {
        socketService.reconnectNow();
      }
    });

    return () => {
      appStateSub.remove();
      netInfoUnsub();
    };
  }, [isAuthenticated, token, user?.id]);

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
