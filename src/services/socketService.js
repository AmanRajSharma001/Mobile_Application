import { getWsBaseUrl } from "../config/api";

class SocketService {
  constructor() {
    this.ws = null;
    this.listeners = new Map();
    this.token = null;
    this.userId = null;
    this.isConnected = false;
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 12;
    this.manualClose = false;
    this.currentActiveChatId = null;
  }

  connect(token, userId) {
    if (token) this.token = token;
    if (userId) this.userId = userId;

    if (!this.token && !this.userId) return;

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.manualClose = false;
    const base = getWsBaseUrl();
    const query = this.token ? `token=${encodeURIComponent(this.token)}` : `userId=${encodeURIComponent(this.userId)}`;
    const url = `${base}?${query}`;

    try {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        if (this.currentActiveChatId) {
          this.setActiveChat(this.currentActiveChatId);
        }
        this.emit("connection:change", { isConnected: true });
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type) {
            this.emit(data.type, data);
          }
        } catch (e) {
        }
      };

      this.ws.onerror = (error) => {
        this.emit("error", error);
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.emit("connection:change", { isConnected: false });
        if (!this.manualClose) {
          this.scheduleReconnect();
        }
      };
    } catch (e) {
      this.scheduleReconnect();
    }
  }

  reconnectNow() {
    if (this.manualClose) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempts = 0;
    if (!this.isConnected && (this.token || this.userId)) {
      this.connect(this.token, this.userId);
    }
  }

  scheduleReconnect() {
    if (this.reconnectTimer) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;

    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), 10000);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.isConnected && !this.manualClose) {
        this.connect(this.token, this.userId);
      }
    }, delay);
  }

  disconnect() {
    this.manualClose = true;
    this.currentActiveChatId = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.emit("connection:change", { isConnected: false });
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
      return true;
    }
    return false;
  }

  sendMessage(conversationId, text, clientMsgId, mediaUrl = null, mediaType = null) {
    return this.send({
      type: "message:send",
      conversationId,
      text: text || "",
      mediaUrl,
      mediaType,
      clientMsgId: clientMsgId || String(Date.now()),
    });
  }

  sendTypingStart(conversationId) {
    return this.send({
      type: "typing:start",
      conversationId,
    });
  }

  sendTypingStop(conversationId) {
    return this.send({
      type: "typing:stop",
      conversationId,
    });
  }

  sendMarkAsRead(conversationId) {
    return this.send({
      type: "message:read",
      conversationId,
    });
  }

  setActiveChat(conversationId) {
    this.currentActiveChatId = conversationId;
    return this.send({
      type: "chat:active",
      conversationId,
    });
  }

  clearActiveChat(conversationId, keepTracking = false) {
    if (!keepTracking) {
      this.currentActiveChatId = null;
    }
    return this.send({
      type: "chat:inactive",
      conversationId,
    });
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  off(event, callback) {
    const subs = this.listeners.get(event);
    if (subs) {
      subs.delete(callback);
    }
  }

  emit(event, data) {
    const subs = this.listeners.get(event);
    if (subs) {
      for (const cb of subs) {
        try {
          cb(data);
        } catch (e) {
        }
      }
    }
  }
}

export const socketService = new SocketService();
