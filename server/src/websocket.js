import { WebSocketServer } from "ws";
import jwt from "jsonwebtoken";
import { db } from "./db.js";
import { JWT_SECRET } from "./middleware/auth.js";
import { sendPushNotification } from "./services/notificationService.js";
import { getUserSettings, applyVisibilityMask } from "./utils/privacy.js";

function formatTime(date = new Date()) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function createWebSocketServer(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  const userSockets = new Map();
  const activeChats = new Map();

  function sendToUser(userId, payload) {
    const sockets = userSockets.get(Number(userId));
    if (!sockets) return false;
    const data = JSON.stringify(payload);
    let sentCount = 0;
    for (const socket of sockets) {
      if (socket.readyState === socket.OPEN) {
        socket.send(data);
        sentCount++;
      }
    }
    return sentCount > 0;
  }

  function broadcastPresence(userId, isOnline, lastSeen) {
    const settings = getUserSettings(userId);
    const masked = applyVisibilityMask({ online: isOnline ? 1 : 0, last_seen: lastSeen }, settings);
    const payload = JSON.stringify({
      type: "presence",
      userId,
      isOnline: masked.isOnline,
      lastSeen: masked.lastSeen
    });
    for (const client of wss.clients) {
      if (client.readyState === client.OPEN) {
        client.send(payload);
      }
    }
  }

  wss.on("connection", (socket, req) => {
    let authUser = null;

    try {
      const url = new URL(req.url, "http://localhost");
      const token = url.searchParams.get("token");
      const userIdParam = url.searchParams.get("userId");

      if (token) {
        const decoded = jwt.verify(token, JWT_SECRET);
        authUser = db.prepare(`
          SELECT id, username, name, phone, about, avatar, avatar_color, online, last_seen
          FROM users WHERE id = ?
        `).get(decoded.id);
      } else if (userIdParam) {
        authUser = db.prepare(`
          SELECT id, username, name, phone, about, avatar, avatar_color, online, last_seen
          FROM users WHERE id = ?
        `).get(Number(userIdParam));
      }
    } catch (err) {
    }

    if (!authUser) {
      socket.send(JSON.stringify({ type: "error", message: "Unauthorized connection" }));
      socket.close(4001, "Unauthorized");
      return;
    }

    const userId = authUser.id;

    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(socket);

    db.prepare("UPDATE users SET online = 1, last_seen = 'Online' WHERE id = ?").run(userId);
    broadcastPresence(userId, true, "Online");

    socket.send(JSON.stringify({
      type: "connected",
      userId,
      message: "Connected to real-time chat server"
    }));

    socket.on("message", async (raw) => {
      let data;
      try {
        data = JSON.parse(raw.toString());
      } catch (e) {
        return;
      }

      const { type } = data;

      if (type === "chat:active") {
        const convId = Number(data.conversationId);
        if (convId) {
          activeChats.set(`${userId}:${convId}`, true);
        }
        return;
      }

      if (type === "chat:inactive") {
        const convId = Number(data.conversationId);
        if (convId) {
          activeChats.delete(`${userId}:${convId}`);
        }
        return;
      }

      if (type === "typing:start" || type === "typing:stop") {
        const convId = Number(data.conversationId);
        if (!convId) return;

        const conv = db.prepare(`
          SELECT participant1_id, participant2_id FROM conversations
          WHERE id = ? AND (participant1_id = ? OR participant2_id = ?)
        `).get(convId, userId, userId);

        if (!conv) return;

        const recipientId = conv.participant1_id === userId ? conv.participant2_id : conv.participant1_id;

        sendToUser(recipientId, {
          type: "typing",
          conversationId: convId,
          userId,
          isTyping: type === "typing:start"
        });
        return;
      }

      if (type === "message:read") {
        const convId = Number(data.conversationId);
        if (!convId) return;

        db.prepare(`
          UPDATE messages
          SET status = 'read'
          WHERE conversation_id = ? AND recipient_id = ? AND status != 'read'
        `).run(convId, userId);

        const readerSettings = getUserSettings(userId);
        if (readerSettings.read_receipts_enabled) {
          const conv = db.prepare(`
            SELECT participant1_id, participant2_id FROM conversations
            WHERE id = ? AND (participant1_id = ? OR participant2_id = ?)
          `).get(convId, userId, userId);

          if (conv) {
            const partnerId = conv.participant1_id === userId ? conv.participant2_id : conv.participant1_id;
            sendToUser(partnerId, {
              type: "message:read",
              conversationId: convId,
              readerId: userId
            });
          }
        }
        return;
      }

      if (type === "message:send") {
        const convId = Number(data.conversationId);
        const text = String(data.text || "").trim();
        const clientMsgId = data.clientMsgId || String(Date.now());

        if (!convId || !text) {
          socket.send(JSON.stringify({
            type: "error",
            message: "Conversation ID and non-empty text are required"
          }));
          return;
        }

        const conv = db.prepare(`
          SELECT participant1_id, participant2_id FROM conversations
          WHERE id = ? AND (participant1_id = ? OR participant2_id = ?)
        `).get(convId, userId, userId);

        if (!conv) {
          socket.send(JSON.stringify({
            type: "error",
            message: "Conversation not found or unauthorized"
          }));
          return;
        }

        const recipientId = conv.participant1_id === userId ? conv.participant2_id : conv.participant1_id;

        const isBlocked = db.prepare(`
          SELECT 1 FROM blocked_users
          WHERE (user_id = ? AND blocked_id = ?) OR (user_id = ? AND blocked_id = ?)
        `).get(recipientId, userId, userId, recipientId);

        if (isBlocked) {
          socket.send(JSON.stringify({
            type: "error",
            message: "Cannot send message to this user"
          }));
          return;
        }

        const now = Date.now();
        const time = formatTime(new Date(now));
        const recipientIsConnected = userSockets.has(recipientId) && userSockets.get(recipientId).size > 0;
        const initialStatus = recipientIsConnected ? "delivered" : "sent";

        const insertStmt = db.prepare(`
          INSERT INTO messages (conversation_id, sender_id, recipient_id, text, time, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        const insertResult = insertStmt.run(convId, userId, recipientId, text, time, initialStatus, now);
        const serverMsgId = Number(insertResult.lastInsertRowid);

        db.prepare("UPDATE conversations SET updated_at = ? WHERE id = ?").run(now, convId);
        db.prepare(`
          UPDATE user_chat_meta SET is_deleted = 0
          WHERE conversation_id = ? AND (user_id = ? OR user_id = ?)
        `).run(convId, userId, recipientId);

        const newMsg = {
          id: serverMsgId,
          conversation_id: convId,
          sender_id: userId,
          recipient_id: recipientId,
          text,
          time,
          status: initialStatus,
          created_at: now
        };

        socket.send(JSON.stringify({
          type: "message:ack",
          clientMsgId,
          message: newMsg
        }));

        sendToUser(recipientId, {
          type: "message:receive",
          conversationId: convId,
          message: newMsg
        });

        const isActivelyViewing = activeChats.has(`${recipientId}:${convId}`);
        if (!isActivelyViewing) {
          sendPushNotification(recipientId, authUser, text, convId);
        }
      }
    });

    socket.on("close", () => {
      const userSet = userSockets.get(userId);
      if (userSet) {
        userSet.delete(socket);
        if (userSet.size === 0) {
          userSockets.delete(userId);
          const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          const lastSeenStr = `Today at ${time}`;
          db.prepare("UPDATE users SET online = 0, last_seen = ? WHERE id = ?").run(lastSeenStr, userId);
          broadcastPresence(userId, false, lastSeenStr);
        }
      }

      for (const [key] of activeChats.entries()) {
        if (key.startsWith(`${userId}:`)) {
          activeChats.delete(key);
        }
      }
    });
  });

  return { wss, userSockets };
}
