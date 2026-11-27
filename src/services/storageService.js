import AsyncStorage from "@react-native-async-storage/async-storage";
import initialChats from "../data/initialChats.json";
import initialContacts from "../data/initialContacts.json";
import initialStatuses from "../data/initialStatuses.json";

const CHATS_KEY = "@chat_app_chats";
const CONTACTS_KEY = "@chat_app_contacts";
const STATUSES_KEY = "@chat_app_statuses";
const PROFILE_KEY = "@chat_app_profile";

const defaultProfile = {
  name: "Aman Sharma",
  about: "Hey there! I am using ChatApp.",
  phone: "+91 98765 43210",
  avatar: "AS",
  avatarColor: "#1f7aec",
};

export const storageService = {
  async getChats() {
    try {
      const data = await AsyncStorage.getItem(CHATS_KEY);
      if (data) {
        return JSON.parse(data);
      }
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

  async addMessage(chatId, message) {
    try {
      const chats = await this.getChats();
      const updated = chats.map((chat) => {
        if (Number(chat.id) === Number(chatId)) {
          return {
            ...chat,
            messages: [...chat.messages, message],
            lastMessage: message.text,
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
      if (data) {
        return JSON.parse(data);
      }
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
      if (data) {
        return JSON.parse(data);
      }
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
      if (data) {
        return JSON.parse(data);
      }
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

  async resetAllData() {
    try {
      await AsyncStorage.setItem(CHATS_KEY, JSON.stringify(initialChats));
      await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(initialContacts));
      await AsyncStorage.setItem(STATUSES_KEY, JSON.stringify(initialStatuses));
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(defaultProfile));
      return true;
    } catch (e) {
      return false;
    }
  },
};
