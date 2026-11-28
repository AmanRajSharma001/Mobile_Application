import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY_SERVER = "@chatapp_server_url";

const DEFAULT_PORT = 3001;

function getDefaultHost() {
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

export async function setCustomServerUrl(url) {
  try {
    let clean = url.trim();
    if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
      clean = `http://${clean}`;
    }
    if (clean.endsWith("/")) {
      clean = clean.slice(0, -1);
    }
    activeBaseUrl = clean;
    await AsyncStorage.setItem(STORAGE_KEY_SERVER, clean);
    return clean;
  } catch (e) {
    return activeBaseUrl;
  }
}
