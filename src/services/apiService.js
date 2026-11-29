import { getApiBaseUrl } from "../config/api";
import { secureStorageService } from "./secureStorageService";

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

const AUTH_EXEMPT_ENDPOINTS = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/password",
]);

async function request(endpoint, options = {}) {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint}`;
  const isMultipart = options.body instanceof FormData;

  const headers = {
    ...(isMultipart ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  };

  try {
    const token = await secureStorageService.getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  } catch (e) {
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 15000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") {
      throw new Error("Request timed out. Please check your connection.");
    }
    throw err;
  }
  clearTimeout(timeoutId);

  let data = {};
  const rawText = await response.text();
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch (e) {
      data = { error: rawText };
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !AUTH_EXEMPT_ENDPOINTS.has(endpoint)) {
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
    }
    const error = new Error(data.error || data.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const apiService = {
  setUnauthorizedHandler,

  async register(userData) {
    const res = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(userData),
    });
    if (res.token) {
      await secureStorageService.setToken(res.token);
    }
    return res;
  },

  async login(username, password) {
    const res = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    if (res.token) {
      await secureStorageService.setToken(res.token);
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
      await secureStorageService.removeToken();
    }
  },

  async changePassword(currentPassword, newPassword) {
    return request("/api/auth/password", {
      method: "PUT",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async searchUsers(query = "") {
    return request(`/api/users/search?q=${encodeURIComponent(query)}`);
  },

  async updateProfile(profileData) {
    return request("/api/users/profile", {
      method: "PUT",
      body: JSON.stringify(profileData),
    });
  },

  async registerPushToken(pushToken) {
    return request("/api/users/push-token", {
      method: "POST",
      body: JSON.stringify({ pushToken }),
    });
  },

  async getSettings() {
    return request("/api/users/settings");
  },

  async updateSettings(settings) {
    return request("/api/users/settings", {
      method: "PUT",
      body: JSON.stringify(settings),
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
      body: JSON.stringify({ partnerId, username }),
    });
  },

  async getChat(id) {
    return request(`/api/chats/${id}`);
  },

  async getMessages(id) {
    return request(`/api/chats/${id}/messages`);
  },

  async sendMessage(id, payload) {
    const body = typeof payload === "string" ? { text: payload } : payload;
    return request(`/api/chats/${id}/messages`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  async uploadMedia(fileUri, fileName, mimeType) {
    const formData = new FormData();
    const resolvedName = fileName || `photo_${Date.now()}.jpg`;
    const resolvedType = mimeType || "image/jpeg";
    formData.append("file", {
      uri: fileUri,
      name: resolvedName,
      type: resolvedType,
    });
    return request("/api/media/upload", {
      method: "POST",
      body: formData,
      timeoutMs: 30000,
    });
  },

  async markAsRead(id) {
    return request(`/api/chats/${id}/read`, {
      method: "POST",
    });
  },

  async updateChatMeta(id, meta) {
    return request(`/api/chats/${id}/meta`, {
      method: "PUT",
      body: JSON.stringify(meta),
    });
  },

  async deleteChat(id) {
    return request(`/api/chats/${id}`, {
      method: "DELETE",
    });
  },

  async updateMessageReaction(chatId, messageId, reaction) {
    return request(`/api/chats/${chatId}/messages/${messageId}/reaction`, {
      method: "PUT",
      body: JSON.stringify({ reaction }),
    });
  },

  async getStatuses() {
    return request("/api/statuses");
  },

  async createStatus(content, bgColor) {
    return request("/api/statuses", {
      method: "POST",
      body: JSON.stringify({ content, bgColor }),
    });
  },

  async deleteStatus(statusId) {
    return request(`/api/statuses/${statusId}`, {
      method: "DELETE",
    });
  },

  async checkHealth() {
    return request("/api/health", { timeoutMs: 6000 });
  },
};
