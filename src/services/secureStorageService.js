import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

const SECURE_TOKEN_KEY = "chatapp_auth_token";
const LEGACY_TOKEN_KEY = "@chatapp_auth_token";

export const secureStorageService = {
  async getToken() {
    try {
      if (Platform.OS === "web") {
        return await AsyncStorage.getItem(SECURE_TOKEN_KEY);
      }
      const token = await SecureStore.getItemAsync(SECURE_TOKEN_KEY);
      if (token) {
        return token;
      }
      const legacy = await AsyncStorage.getItem(LEGACY_TOKEN_KEY);
      if (legacy) {
        await SecureStore.setItemAsync(SECURE_TOKEN_KEY, legacy);
        await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
        return legacy;
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  async setToken(token) {
    try {
      await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
      if (Platform.OS === "web") {
        await AsyncStorage.setItem(SECURE_TOKEN_KEY, token);
        return true;
      }
      await SecureStore.setItemAsync(SECURE_TOKEN_KEY, token);
      return true;
    } catch (e) {
      return false;
    }
  },

  async removeToken() {
    try {
      await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
      if (Platform.OS === "web") {
        await AsyncStorage.removeItem(SECURE_TOKEN_KEY);
        return true;
      }
      await SecureStore.deleteItemAsync(SECURE_TOKEN_KEY);
      return true;
    } catch (e) {
      return false;
    }
  },
};
