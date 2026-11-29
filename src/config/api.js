import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY_SERVER = "@chatapp_server_url";
const DEFAULT_PORT = 3001;

function getDefaultHost() {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, "");
  }
  if (Platform.OS === "android") {
    return `http://10.0.2.2:${DEFAULT_PORT}`;
  }
  return `http://localhost:${DEFAULT_PORT}`;
}

let activeBaseUrl = getDefaultHost();

export async function initServerUrl() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY_SERVER);
    if (saved) {
      activeBaseUrl = saved;
    }
  } catch (e) {
  }
  return activeBaseUrl;
}

export function getApiBaseUrl() {
  return activeBaseUrl;
}

export function getWsBaseUrl() {
  return activeBaseUrl.replace(/^http:/, "ws:").replace(/^https:/, "wss:") + "/ws";
}

export function resolveMediaUrl(pathOrUrl) {
  if (!pathOrUrl) return null;
  const val = String(pathOrUrl).trim();
  if (
    val.startsWith("http://") ||
    val.startsWith("https://") ||
    val.startsWith("file://") ||
    val.startsWith("content://")
  ) {
    return val;
  }
  const normalized = val.startsWith("/") ? val : `/${val}`;
  return `${activeBaseUrl}${normalized}`;
}

export async function setCustomServerUrl(url) {
  try {
    let clean = String(url || "").trim();
    if (!clean) {
      return activeBaseUrl;
    }
    if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
      clean = `http://${clean}`;
    }
    clean = clean.replace(/\/+$/, "");
    activeBaseUrl = clean;
    await AsyncStorage.setItem(STORAGE_KEY_SERVER, clean);
    return clean;
  } catch (e) {
    return activeBaseUrl;
  }
}

export async function resetServerUrl() {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY_SERVER);
  } catch (e) {
  }
  activeBaseUrl = getDefaultHost();
  return activeBaseUrl;
}
