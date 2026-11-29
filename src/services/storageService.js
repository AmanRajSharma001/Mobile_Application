import AsyncStorage from "@react-native-async-storage/async-storage";
import initialChats from "../data/initialChats.json";
import initialContacts from "../data/initialContacts.json";
import initialStatuses from "../data/initialStatuses.json";

const CHATS_KEY = "@chat_app_chats";
const CONTACTS_KEY = "@chat_app_contacts";
const STATUSES_KEY = "@chat_app_statuses";
const PROFILE_KEY = "@chat_app_profile";
const DRAFTS_KEY = "@chatapp_message_drafts";
const LAST_CONVERSATION_KEY = "@chatapp_last_conversation";
const PREFERENCES_KEY = "@chatapp_user_preferences";
const PUSH_TOKEN_KEY = "@chatapp_push_token";

const defaultProfile = {
  name: "Aman Sharma",
  about: "Hey there! I am using ChatApp.",
  phone: "+91 98765 43210",
  avatar: "AS",
  avatarColor: "#1f7aec",
};

function safeParse(raw, fallback, validator) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (validator && !validator(parsed)) {
      return fallback;
    }
    return parsed;
  } catch (e) {
    return fallback;
  }
}

export const storageService = {
  async getChats() {
    try {
      const data = await AsyncStorage.getItem(CHATS_KEY);
      const parsed = safeParse(data, null, Array.isArray);
      if (parsed) return parsed;
      await AsyncStorage.setItem(CHATS_KEY, JSON.stringify(initialChats));
      return initialChats;
    } catch (e) {
      return initialChats;
    }
  },

  async saveChats(chats) {
    try {
      await AsyncStorage.setItem(CHATS_KEY, JSON.stringify(chats));
      return true;
    } catch (e) {
      return false;
    }
  },

  async getCachedChats(userId) {
    if (!userId) return [];
    try {
      const raw = await AsyncStorage.getItem(`${CHATS_KEY}_${userId}`);
      return safeParse(raw, [], Array.isArray);
    } catch (e) {
      return [];
    }
  },

  async saveCachedChats(userId, chats) {
    if (!userId || !Array.isArray(chats)) return false;
    try {
      await AsyncStorage.setItem(`${CHATS_KEY}_${userId}`, JSON.stringify(chats));
      return true;
    } catch (e) {
      return false;
    }
  },

  async getCachedMessages(userId, chatId) {
    if (!userId || !chatId) return [];
    try {
      const raw = await AsyncStorage.getItem(`@chatapp_msgs_${userId}_${chatId}`);
      return safeParse(raw, [], Array.isArray);
    } catch (e) {
      return [];
    }
  },

  async saveCachedMessages(userId, chatId, messages) {
    if (!userId || !chatId || !Array.isArray(messages)) return false;
    try {
      await AsyncStorage.setItem(
        `@chatapp_msgs_${userId}_${chatId}`,
        JSON.stringify(messages.slice(-150))
      );
      return true;
    } catch (e) {
      return false;
    }
  },

  async getCachedStatuses(userId) {
    if (!userId) return [];
    try {
      const raw = await AsyncStorage.getItem(`${STATUSES_KEY}_${userId}`);
      return safeParse(raw, [], Array.isArray);
    } catch (e) {
      return [];
    }
  },

  async saveCachedStatuses(userId, statuses) {
    if (!userId || !Array.isArray(statuses)) return false;
    try {
      await AsyncStorage.setItem(`${STATUSES_KEY}_${userId}`, JSON.stringify(statuses));
      return true;
    } catch (e) {
      return false;
    }
  },

  async getDraft(chatId) {
    if (!chatId) return "";
    try {
      const raw = await AsyncStorage.getItem(DRAFTS_KEY);
      const drafts = safeParse(raw, {}, (v) => v && typeof v === "object" && !Array.isArray(v));
      return typeof drafts[String(chatId)] === "string" ? drafts[String(chatId)] : "";
    } catch (e) {
      return "";
    }
  },

  async saveDraft(chatId, text) {
    if (!chatId) return false;
    try {
      const raw = await AsyncStorage.getItem(DRAFTS_KEY);
      const drafts = safeParse(raw, {}, (v) => v && typeof v === "object" && !Array.isArray(v));
      if (!text || !text.trim()) {
        delete drafts[String(chatId)];
      } else {
        drafts[String(chatId)] = text;
      }
      await AsyncStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
      return true;
    } catch (e) {
      return false;
    }
  },

  async clearDraft(chatId) {
    return this.saveDraft(chatId, "");
  },

  async getLastConversation(userId) {
    if (!userId) return null;
    try {
      const raw = await AsyncStorage.getItem(`${LAST_CONVERSATION_KEY}_${userId}`);
      return safeParse(raw, null, (v) => v && typeof v === "object" && v.chatId);
    } catch (e) {
      return null;
    }
  },

  async saveLastConversation(userId, conversation) {
    if (!userId) return false;
    try {
      if (!conversation) {
        await AsyncStorage.removeItem(`${LAST_CONVERSATION_KEY}_${userId}`);
        return true;
      }
      await AsyncStorage.setItem(
        `${LAST_CONVERSATION_KEY}_${userId}`,
        JSON.stringify(conversation)
      );
      return true;
    } catch (e) {
      return false;
    }
  },

  async getPreferences(userId) {
    if (!userId) return null;
    try {
      const raw = await AsyncStorage.getItem(`${PREFERENCES_KEY}_${userId}`);
      return safeParse(raw, null, (v) => v && typeof v === "object" && !Array.isArray(v));
    } catch (e) {
      return null;
    }
  },

  async savePreferences(userId, prefs) {
    if (!userId || !prefs) return false;
    try {
      const current = (await this.getPreferences(userId)) || {};
      const merged = { ...current, ...prefs };
      await AsyncStorage.setItem(`${PREFERENCES_KEY}_${userId}`, JSON.stringify(merged));
      return true;
    } catch (e) {
      return false;
    }
  },

  async getSavedPushToken() {
    try {
      return await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    } catch (e) {
      return null;
    }
  },

  async savePushToken(token) {
    try {
      if (!token) {
        await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
      } else {
        await AsyncStorage.setItem(PUSH_TOKEN_KEY, String(token));
      }
      return true;
    } catch (e) {
      return false;
    }
  },

  async addMessage(chatId, message) {
    try {
      const chats = await this.getChats();
      const updated = chats.map((chat) => {
        if (Number(chat.id) === Number(chatId)) {
          return {
            ...chat,
            messages: [...(chat.messages || []), message],
            lastMessage: message.text || "📷 Photo",
            lastTime: message.time,
          };
        }
        return chat;
      });
      await this.saveChats(updated);
      return updated;
    } catch (e) {
      return null;
    }
  },

  async markAsRead(chatId) {
    try {
      const chats = await this.getChats();
      const updated = chats.map((chat) => {
        if (Number(chat.id) === Number(chatId)) {
          return {
            ...chat,
            unreadCount: 0,
          };
        }
        return chat;
      });
      await this.saveChats(updated);
      return updated;
    } catch (e) {
      return null;
    }
  },

  async createChat(newChat) {
    try {
      const chats = await this.getChats();
      const existing = chats.find(
        (c) => c.name.toLowerCase() === newChat.name.toLowerCase()
      );
      if (existing) {
        return existing;
      }
      const chatEntry = {
        id: Date.now(),
        name: newChat.name,
        avatar: newChat.avatar || newChat.name.slice(0, 2).toUpperCase(),
        unreadCount: 0,
        messages: newChat.initialMessage
          ? [
              {
                id: Date.now(),
                sender: "me",
                text: newChat.initialMessage,
                time: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              },
            ]
          : [],
      };
      const updated = [chatEntry, ...chats];
      await this.saveChats(updated);
      return chatEntry;
    } catch (e) {
      return null;
    }
  },

  async getContacts() {
    try {
      const data = await AsyncStorage.getItem(CONTACTS_KEY);
      const parsed = safeParse(data, null, Array.isArray);
      if (parsed) return parsed;
      await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(initialContacts));
      return initialContacts;
    } catch (e) {
      return initialContacts;
    }
  },

  async addContact(contact) {
    try {
      const contacts = await this.getContacts();
      const newEntry = {
        id: Date.now(),
        name: contact.name,
        about: contact.about || "Available",
        phone: contact.phone || "+91 90000 00000",
        avatar: contact.avatar || contact.name.slice(0, 2).toUpperCase(),
        isOnline: Boolean(contact.isOnline),
      };
      const updated = [newEntry, ...contacts];
      await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(updated));
      return updated;
    } catch (e) {
      return null;
    }
  },

  async getStatuses() {
    try {
      const data = await AsyncStorage.getItem(STATUSES_KEY);
      const parsed = safeParse(data, null, Array.isArray);
      if (parsed) return parsed;
      await AsyncStorage.setItem(STATUSES_KEY, JSON.stringify(initialStatuses));
      return initialStatuses;
    } catch (e) {
      return initialStatuses;
    }
  },

  async addStatus(status) {
    try {
      const statuses = await this.getStatuses();
      const newEntry = {
        id: Date.now(),
        userName: status.userName || "My Status",
        avatar: status.avatar || "ME",
        updatedAt: "Just now",
        content: status.content,
        bgColor: status.bgColor || "#1f7aec",
      };
      const updated = [newEntry, ...statuses];
      await AsyncStorage.setItem(STATUSES_KEY, JSON.stringify(updated));
      return updated;
    } catch (e) {
      return null;
    }
  },

  async getUserProfile() {
    try {
      const data = await AsyncStorage.getItem(PROFILE_KEY);
      const parsed = safeParse(data, null, (v) => v && typeof v === "object");
      if (parsed) return parsed;
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(defaultProfile));
      return defaultProfile;
    } catch (e) {
      return defaultProfile;
    }
  },

  async saveUserProfile(profile) {
    try {
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      return true;
    } catch (e) {
      return false;
    }
  },

  async resetAllData(userId = null) {
    try {
      await AsyncStorage.setItem(CHATS_KEY, JSON.stringify(initialChats));
      await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(initialContacts));
      await AsyncStorage.setItem(STATUSES_KEY, JSON.stringify(initialStatuses));
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(defaultProfile));
      await AsyncStorage.removeItem(DRAFTS_KEY);
      if (userId) {
        await AsyncStorage.removeItem(`${CHATS_KEY}_${userId}`);
        await AsyncStorage.removeItem(`${STATUSES_KEY}_${userId}`);
        await AsyncStorage.removeItem(`${LAST_CONVERSATION_KEY}_${userId}`);
        await AsyncStorage.removeItem(`${PREFERENCES_KEY}_${userId}`);
      }
      return true;
    } catch (e) {
      return false;
    }
  },
};
