import React, { useState, useEffect, useCallback } from "react";
import { Text, StyleSheet, Platform } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useTheme } from "../theme";
import { useAuth } from "../context/AuthContext";
import { apiService } from "../services/apiService";
import { storageService } from "../services/storageService";
import { socketService } from "../services/socketService";
import ChatListScreen from "../screens/ChatListScreen";
import StatusScreen from "../screens/StatusScreen";
import ContactsScreen from "../screens/ContactsScreen";
import SettingsScreen from "../screens/SettingsScreen";

const Tab = createBottomTabNavigator();

export const TabNavigator = () => {
  const { colors, fontSize } = useTheme();
  const { isAuthenticated } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  const updateUnread = useCallback(async () => {
    try {
      if (isAuthenticated) {
        try {
          const remoteChats = await apiService.getChats();
          const total = remoteChats.reduce(
            (acc, c) => acc + (Number(c.unreadCount) || 0),
            0
          );
          setUnreadCount(total);
          return;
        } catch (netErr) {
        }
      }
      const localChats = await storageService.getChats();
      const total = localChats.reduce(
        (acc, c) => acc + (Number(c.unreadCount) || 0),
        0
      );
      setUnreadCount(total);
    } catch (e) {
    }
  }, [isAuthenticated]);

  useEffect(() => {
    updateUnread();
    const unsubReceive = socketService.on("message:receive", () => {
      setUnreadCount((prev) => prev + 1);
    });
    const unsubRead = socketService.on("message:read", () => {
      updateUnread();
    });

    return () => {
      unsubReceive();
      unsubRead();
    };
  }, [updateUnread]);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.border,
          height: Platform.OS === "ios" ? 84 : 64,
          paddingBottom: Platform.OS === "ios" ? 24 : 8,
          paddingTop: 8,
        },
        tabBarActiveTintColor: colors.tabBarActive,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarLabelStyle: {
          fontSize: fontSize.caption,
          fontWeight: "600",
        },
      }}
    >
      <Tab.Screen
        name="ChatsTab"
        component={ChatListScreen}
        options={{
          tabBarLabel: "Chats",
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.badgeBg,
            color: colors.badgeText,
            fontSize: 11,
            fontWeight: "700",
          },
          tabBarIcon: ({ color }) => (
            <Text style={[styles.tabIcon, { color }]}>💬</Text>
          ),
        }}
      />
      <Tab.Screen
        name="StatusTab"
        component={StatusScreen}
        options={{
          tabBarLabel: "Status",
          tabBarIcon: ({ color }) => (
            <Text style={[styles.tabIcon, { color }]}>⭕</Text>
          ),
        }}
      />
      <Tab.Screen
        name="ContactsTab"
        component={ContactsScreen}
        options={{
          tabBarLabel: "Contacts",
          tabBarIcon: ({ color }) => (
            <Text style={[styles.tabIcon, { color }]}>👥</Text>
          ),
        }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{
          tabBarLabel: "Settings",
          tabBarIcon: ({ color }) => (
            <Text style={[styles.tabIcon, { color }]}>⚙️</Text>
          ),
        }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabIcon: {
    fontSize: 20,
  },
});
