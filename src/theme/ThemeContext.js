import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { lightColors, darkColors } from "./colors";
import { spacing, borderRadius } from "./spacing";
import { fontSize, fontWeight } from "./typography";
import { useAuth } from "../context/AuthContext";

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const { userSettings } = useAuth();
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem("app_theme");
        if (savedTheme !== null) {
          setIsDarkMode(savedTheme === "dark");
        }
      } catch (e) {
      }
    };
    loadTheme();
  }, []);

  useEffect(() => {
    if (userSettings && userSettings.dark_mode !== undefined) {
      const remoteDark = Boolean(userSettings.dark_mode);
      setIsDarkMode(remoteDark);
      AsyncStorage.setItem("app_theme", remoteDark ? "dark" : "light").catch(() => {});
    }
  }, [userSettings?.dark_mode]);

  const toggleTheme = async () => {
    try {
      const nextMode = !isDarkMode;
      setIsDarkMode(nextMode);
      await AsyncStorage.setItem("app_theme", nextMode ? "dark" : "light");
    } catch (e) {
    }
  };

  const colors = isDarkMode ? darkColors : lightColors;

  const value = {
    isDarkMode,
    colors,
    spacing,
    borderRadius,
    fontSize,
    fontWeight,
    toggleTheme,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
