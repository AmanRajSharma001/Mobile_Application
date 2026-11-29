import React, { useEffect } from "react";
import { NavigationContainer, DefaultTheme, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { navigationRef, flushPendingNavigation } from "./navigationRef";
import { TabNavigator } from "./TabNavigator";
import IndividualChatScreen from "../screens/IndividualChatScreen";
import NewChatModal from "../screens/NewChatModal";
import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import ArchivedChatsScreen from "../screens/ArchivedChatsScreen";
import BlockedUsersScreen from "../screens/BlockedUsersScreen";
import UserProfileScreen from "../screens/UserProfileScreen";
import EditProfileScreen from "../screens/EditProfileScreen";
import NotificationSettingsScreen from "../screens/NotificationSettingsScreen";
import PrivacySettingsScreen from "../screens/PrivacySettingsScreen";
import { LoadingIndicator, ScreenContainer } from "../components/common";

const Stack = createNativeStackNavigator();

export const AppNavigator = () => {
  const { isDarkMode, colors } = useTheme();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      flushPendingNavigation();
    }
  }, [isAuthenticated, isLoading]);

  const navigationTheme = {
    ...(isDarkMode ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDarkMode ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.border,
    },
  };

  if (isLoading) {
    return (
      <ScreenContainer>
        <LoadingIndicator message="Initializing ChatApp..." />
      </ScreenContainer>
    );
  }

  return (
    <NavigationContainer
      theme={navigationTheme}
      ref={navigationRef}
      onReady={() => {
        if (isAuthenticated) {
          flushPendingNavigation();
        }
      }}
    >
      <Stack.Navigator
        screenOptions={{
          headerStyle: {
            backgroundColor: colors.card,
          },
          headerTintColor: colors.primary,
          headerTitleStyle: {
            color: colors.text,
            fontWeight: "700",
          },
          headerShadowVisible: false,
        }}
      >
        {!isAuthenticated ? (
          <>
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Register"
              component={RegisterScreen}
              options={{
                title: "Create Account",
                headerShown: true,
              }}
            />
          </>
        ) : (
          <>
            <Stack.Screen
              name="MainTabs"
              component={TabNavigator}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="IndividualChat"
              component={IndividualChatScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="NewChatModal"
              component={NewChatModal}
              options={{
                presentation: "modal",
                title: "New Conversation",
                headerShown: true,
              }}
            />
            <Stack.Screen
              name="ArchivedChats"
              component={ArchivedChatsScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="BlockedUsers"
              component={BlockedUsersScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="UserProfile"
              component={UserProfileScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="EditProfile"
              component={EditProfileScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="NotificationSettings"
              component={NotificationSettingsScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="PrivacySettings"
              component={PrivacySettingsScreen}
              options={{
                headerShown: false,
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
