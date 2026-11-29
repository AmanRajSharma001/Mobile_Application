import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiService } from "../services/apiService";
import { secureStorageService } from "../services/secureStorageService";
import { storageService } from "../services/storageService";
import { socketService } from "../services/socketService";
import { initServerUrl } from "../config/api";

const AuthContext = createContext(null);

const USER_STORAGE_KEY = "@chatapp_current_user";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [userSettings, setUserSettings] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState(null);

  const handleSessionExpired = useCallback(async () => {
    socketService.disconnect();
    setUser(null);
    setToken(null);
    setUserSettings(null);
    setSessionExpiredMessage("Your session has expired. Please sign in again.");
    await secureStorageService.removeToken();
    await AsyncStorage.removeItem(USER_STORAGE_KEY);
  }, []);

  useEffect(() => {
    apiService.setUnauthorizedHandler(handleSessionExpired);
    return () => {
      apiService.setUnauthorizedHandler(null);
    };
  }, [handleSessionExpired]);

  const loadSession = useCallback(async () => {
    try {
      setIsLoading(true);
      await initServerUrl();
      const storedToken = await secureStorageService.getToken();
      const storedUserRaw = await AsyncStorage.getItem(USER_STORAGE_KEY);

      let parsedUser = null;
      if (storedUserRaw) {
        try {
          parsedUser = JSON.parse(storedUserRaw);
        } catch (parseErr) {
          await AsyncStorage.removeItem(USER_STORAGE_KEY);
        }
      }

      if (storedToken && parsedUser && parsedUser.id) {
        setToken(storedToken);
        setUser(parsedUser);
        const cachedPrefs = await storageService.getPreferences(parsedUser.id);
        if (cachedPrefs) {
          setUserSettings(cachedPrefs);
        }
      } else if (!storedToken) {
        setToken(null);
        setUser(null);
      }

      if (storedToken) {
        try {
          const res = await apiService.getMe();
          if (res.user) {
            setUser(res.user);
            setUserSettings(res.settings);
            await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
            await storageService.savePreferences(res.user.id, res.settings);
          }
        } catch (netErr) {
        }
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (username, password) => {
    setError(null);
    setSessionExpiredMessage(null);
    try {
      const res = await apiService.login(username, password);
      setUser(res.user);
      setToken(res.token);
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
      try {
        const meRes = await apiService.getMe();
        if (meRes.settings) {
          setUserSettings(meRes.settings);
          await storageService.savePreferences(res.user.id, meRes.settings);
        }
      } catch (e) {
      }
      return res.user;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const register = async (userData) => {
    setError(null);
    setSessionExpiredMessage(null);
    try {
      const res = await apiService.register(userData);
      setUser(res.user);
      setToken(res.token);
      const defaultSettings = {
        dark_mode: 0,
        notifications_enabled: 1,
        sound_enabled: 1,
        vibration_enabled: 1,
        preview_enabled: 1,
        last_seen_visibility: "everyone",
        online_visibility: 1,
        read_receipts_enabled: 1,
      };
      setUserSettings(defaultSettings);
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
      await storageService.savePreferences(res.user.id, defaultSettings);
      return res.user;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const logout = async () => {
    try {
      await apiService.logout();
    } catch (e) {
    } finally {
      socketService.disconnect();
      setUser(null);
      setToken(null);
      setUserSettings(null);
      await AsyncStorage.removeItem(USER_STORAGE_KEY);
      await secureStorageService.removeToken();
    }
  };

  const updateProfile = async (profileData) => {
    const res = await apiService.updateProfile(profileData);
    if (res.user) {
      setUser(res.user);
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
    }
    return res.user;
  };

  const updateSettings = async (newSettings) => {
    if (user?.id) {
      await storageService.savePreferences(user.id, newSettings);
      setUserSettings((prev) => ({ ...(prev || {}), ...newSettings }));
    }
    const res = await apiService.updateSettings(newSettings);
    if (res.settings) {
      setUserSettings(res.settings);
      if (user?.id) {
        await storageService.savePreferences(user.id, res.settings);
      }
    }
    return res.settings;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        userSettings,
        isAuthenticated: Boolean(user && token),
        isLoading,
        error,
        sessionExpiredMessage,
        clearSessionExpiredMessage: () => setSessionExpiredMessage(null),
        login,
        register,
        logout,
        updateProfile,
        updateSettings,
        refreshSession: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
