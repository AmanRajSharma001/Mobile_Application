import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiService } from "../services/apiService";
import { initServerUrl } from "../config/api";

const AuthContext = createContext(null);

const USER_STORAGE_KEY = "@chatapp_current_user";
const TOKEN_KEY = "@chatapp_auth_token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [userSettings, setUserSettings] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSession = useCallback(async () => {
    try {
      setIsLoading(true);
      await initServerUrl();
      const storedToken = await AsyncStorage.getItem(TOKEN_KEY);
      const storedUser = await AsyncStorage.getItem(USER_STORAGE_KEY);

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      }

      if (storedToken) {
        try {
          const res = await apiService.getMe();
          if (res.user) {
            setUser(res.user);
            setUserSettings(res.settings);
            await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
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
    try {
      const res = await apiService.login(username, password);
      setUser(res.user);
      setToken(res.token);
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
      try {
        const meRes = await apiService.getMe();
        if (meRes.settings) {
          setUserSettings(meRes.settings);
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
    try {
      const res = await apiService.register(userData);
      setUser(res.user);
      setToken(res.token);
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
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
      setUser(null);
      setToken(null);
      setUserSettings(null);
      await AsyncStorage.removeItem(USER_STORAGE_KEY);
      await AsyncStorage.removeItem(TOKEN_KEY);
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
    const res = await apiService.updateSettings(newSettings);
    if (res.settings) {
      setUserSettings(res.settings);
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
        login,
        register,
        logout,
        updateProfile,
        updateSettings,
        refreshSession: loadSession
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
