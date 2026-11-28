import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApiBaseUrl } from "../config/api";

const TOKEN_KEY = "@chatapp_auth_token";

async function request(endpoint, options = {}) {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint}`;

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  } catch (e) {
  }

  const config = {
    ...options,
    headers
  };

  const response = await fetch(url, config);
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.error || data.message || "Network request failed");
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const apiService = {
  async register(userData) {
    const res = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(userData)
    });
    if (res.token) {
      await AsyncStorage.setItem(TOKEN_KEY, res.token);
    }
    return res;
  },

  async login(username, password) {
    const res = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password })
    });
    if (res.token) {
      await AsyncStorage.setItem(TOKEN_KEY, res.token);
    }
    return res;
  },

  async getMe() {
    return request("/api/auth/me");
  },

  async logout() {
    try {
      await request("/api/auth/logout", { method: "POST" });
    } catch (e) {
    } finally {
      await AsyncStorage.removeItem(TOKEN_KEY);
    }
  },

  async changePassword(currentPassword, newPassword) {
    return request("/api/auth/password", {
      method: "PUT",
      body: JSON.stringify({ currentPassword, newPassword })
    });
  },

  async searchUsers(query = "") {
    return request(`/api/users/search?q=${encodeURIComponent(query)}`);
  },

  async updateProfile(profileData) {
    return request("/api/users/profile", {
      method: "PUT",
      body: JSON.stringify(profileData)
    });
  },

  async registerPushToken(pushToken) {
    return request("/api/users/push-token", {
      method: "POST",
      body: JSON.stringify({ pushToken })
    });
  },

  async getSettings() {
    return request("/api/users/settings");
  },

  async updateSettings(settings) {
    return request("/api/users/settings", {
      method: "PUT",
      body: JSON.stringify(settings)
    });
  },

  async getBlockedUsers() {
    return request("/api/users/blocked");
  },

  async blockUser(userId) {
    return request(`/api/users/block/${userId}`, { method: "POST" });
  },

  async unblockUser(userId) {
    return request(`/api/users/block/${userId}`, { method: "DELETE" });
  },

  async getChats() {
    return request("/api/chats");
  },

  async createChat(partnerId, username) {
    return request("/api/chats", {
      method: "POST",
      body: JSON.stringify({ partnerId, username })
    });
  },

  async getChat(id) {
    return request(`/api/chats/${id}`);
  },

  async getMessages(id) {
    return request(`/api/chats/${id}/messages`);
  },

  async sendMessage(id, text) {
    return request(`/api/chats/${id}/messages`, {
      method: "POST",
      body: JSON.stringify({ text })
    });
  },

  async markAsRead(id) {
    return request(`/api/chats/${id}/read`, {
      method: "POST"
    });
  },

  async updateChatMeta(id, meta) {
    return request(`/api/chats/${id}/meta`, {
      method: "PUT",
      body: JSON.stringify(meta)
    });
  },

  async deleteChat(id) {
    return request(`/api/chats/${id}`, {
      method: "DELETE"
    });
  },

  async checkHealth() {
    return request("/api/health");
  },

  async getBlockedUsers() {
    return request("/api/users/blocked");
  },

  async blockUser(userId) {
    return request(`/api/users/block/${userId}`, { method: "POST" });
  },

  async unblockUser(userId) {
    return request(`/api/users/block/${userId}`, { method: "DELETE" });
  }
};
