import express from "express";
import { db } from "../db.js";
import { authenticateToken } from "../middleware/auth.js";
import { getUserSettings, applyVisibilityMask } from "../utils/privacy.js";

const router = express.Router();

router.use(authenticateToken);

function formatTime(date = new Date()) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

router.get("/", (req, res) => {
  const currentUserId = req.user.id;

  const convs = db.prepare(`
    SELECT c.id, c.participant1_id, c.participant2_id, c.created_at, c.updated_at,
           COALESCE(m.is_pinned, 0) AS is_pinned,
           COALESCE(m.is_muted, 0) AS is_muted,
           COALESCE(m.is_archived, 0) AS is_archived,
           COALESCE(m.is_deleted, 0) AS is_deleted
    FROM conversations c
    LEFT JOIN user_chat_meta m ON m.conversation_id = c.id AND m.user_id = ?
    WHERE (c.participant1_id = ? OR c.participant2_id = ?)
      AND COALESCE(m.is_deleted, 0) = 0
    ORDER BY is_pinned DESC, c.updated_at DESC
  `).all(currentUserId, currentUserId, currentUserId);

  const getPartnerStmt = db.prepare(`
    SELECT id, username, name, phone, about, avatar, avatar_color, online, last_seen
    FROM users WHERE id = ?
  `);

  const getLastMsgStmt = db.prepare(`
    SELECT id, conversation_id, sender_id, recipient_id, text, time, status, created_at
    FROM messages
    WHERE conversation_id = ?
    ORDER BY id DESC
    LIMIT 1
  `);

  const getUnreadStmt = db.prepare(`
    SELECT COUNT(*) AS count
    FROM messages
    WHERE conversation_id = ? AND recipient_id = ? AND status != 'read'
  `);

  const results = convs.map((c) => {
    const partnerId = c.participant1_id === currentUserId ? c.participant2_id : c.participant1_id;
    const partner = getPartnerStmt.get(partnerId) || {
      id: partnerId,
      name: "User",
      username: "user",
      avatar: "U",
      online: 0,
      last_seen: "Offline"
    };

    const lastMsg = getLastMsgStmt.get(c.id) || null;
    const unread = getUnreadStmt.get(c.id, currentUserId)?.count || 0;
    const partnerSettings = getUserSettings(partnerId);
    const visibility = applyVisibilityMask(partner, partnerSettings);

    return {
      id: c.id,
      partnerId,
      name: partner.name,
      avatar: partner.avatar,
      avatarColor: partner.avatar_color,
      isOnline: visibility.isOnline,
      lastSeen: visibility.lastSeen,
      lastMessage: lastMsg ? lastMsg.text : "No messages yet",
      lastTime: lastMsg ? lastMsg.time : "",
      lastSenderId: lastMsg ? lastMsg.sender_id : null,
      lastMessageStatus: lastMsg ? lastMsg.status : null,
      unreadCount: unread,
      isPinned: Boolean(c.is_pinned),
      isMuted: Boolean(c.is_muted),
      isArchived: Boolean(c.is_archived),
      updatedAt: c.updated_at
    };
  });

  res.json(results);
});

router.post("/", (req, res) => {
  const currentUserId = req.user.id;
  const { partnerId, username } = req.body;

  let targetId = partnerId ? Number(partnerId) : null;

  if (!targetId && username) {
    const targetUser = db.prepare("SELECT id FROM users WHERE LOWER(username) = ?").get(String(username).trim().toLowerCase());
    if (targetUser) {
      targetId = targetUser.id;
    }
  }

  if (!targetId || targetId === currentUserId) {
    return res.status(400).json({ error: "Valid partner user is required" });
  }

  const partner = db.prepare(`
    SELECT id, username, name, phone, about, avatar, avatar_color, online, last_seen
    FROM users WHERE id = ?
  `).get(targetId);

  if (!partner) {
    return res.status(404).json({ error: "User not found" });
  }

  const p1 = Math.min(currentUserId, targetId);
  const p2 = Math.max(currentUserId, targetId);

  let conv = db.prepare(`
    SELECT id, participant1_id, participant2_id, created_at, updated_at
    FROM conversations
    WHERE participant1_id = ? AND participant2_id = ?
  `).get(p1, p2);

  const now = Date.now();

  if (!conv) {
    const insertConv = db.prepare(`
      INSERT INTO conversations (participant1_id, participant2_id, created_at, updated_at)
      VALUES (?, ?, ?, ?)
    `).run(p1, p2, now, now);

    const convId = Number(insertConv.lastInsertRowid);

    db.prepare(`
      INSERT INTO user_chat_meta (user_id, conversation_id, is_pinned, is_muted, is_archived, is_deleted)
      VALUES (?, ?, 0, 0, 0, 0)
    `).run(currentUserId, convId);

    db.prepare(`
      INSERT INTO user_chat_meta (user_id, conversation_id, is_pinned, is_muted, is_archived, is_deleted)
      VALUES (?, ?, 0, 0, 0, 0)
    `).run(targetId, convId);

    conv = { id: convId, participant1_id: p1, participant2_id: p2, created_at: now, updated_at: now };
  } else {
    db.prepare(`
      INSERT INTO user_chat_meta (user_id, conversation_id, is_deleted)
      VALUES (?, ?, 0)
      ON CONFLICT(user_id, conversation_id) DO UPDATE SET is_deleted = 0
    `).run(currentUserId, conv.id);
  }

  const messages = db.prepare(`
    SELECT id, conversation_id, sender_id, recipient_id, text, time, status, created_at
    FROM messages
    WHERE conversation_id = ?
    ORDER BY id ASC
  `).all(conv.id);

  const partnerSettings = getUserSettings(partner.id);
  const visibility = applyVisibilityMask(partner, partnerSettings);

  res.status(200).json({
    id: conv.id,
    partnerId: partner.id,
    name: partner.name,
    avatar: partner.avatar,
    avatarColor: partner.avatar_color,
    isOnline: visibility.isOnline,
    lastSeen: visibility.lastSeen,
    unreadCount: 0,
    messages
  });
});

router.get("/:id", (req, res) => {
  const currentUserId = req.user.id;
  const convId = Number(req.params.id);

  const conv = db.prepare(`
    SELECT c.id, c.participant1_id, c.participant2_id, c.created_at, c.updated_at,
           COALESCE(m.is_pinned, 0) AS is_pinned,
           COALESCE(m.is_muted, 0) AS is_muted,
           COALESCE(m.is_archived, 0) AS is_archived
    FROM conversations c
    LEFT JOIN user_chat_meta m ON m.conversation_id = c.id AND m.user_id = ?
    WHERE c.id = ? AND (c.participant1_id = ? OR c.participant2_id = ?)
  `).get(currentUserId, convId, currentUserId, currentUserId);

  if (!conv) {
    return res.status(404).json({ error: "Conversation not found" });
  }

  const partnerId = conv.participant1_id === currentUserId ? conv.participant2_id : conv.participant1_id;
  const partner = db.prepare(`
    SELECT id, username, name, phone, about, avatar, avatar_color, online, last_seen
    FROM users WHERE id = ?
  `).get(partnerId);

  const rawMessages = db.prepare(`
    SELECT id, conversation_id, sender_id, recipient_id, text, time, status, created_at
    FROM messages
    WHERE conversation_id = ?
    ORDER BY id ASC
  `).all(convId);

  const partnerSettings = getUserSettings(partnerId);
  const visibility = applyVisibilityMask(partner, partnerSettings);
  const messages = rawMessages.map((msg) => {
    if (!partnerSettings.read_receipts_enabled && msg.sender_id === currentUserId && msg.status === "read") {
      return { ...msg, status: "delivered" };
    }
    return msg;
  });

  res.json({
    id: conv.id,
    partnerId,
    partnerUsername: partner.username,
    partnerPhone: partner.phone,
    partnerAbout: partner.about,
    name: partner.name,
    avatar: partner.avatar,
    avatarColor: partner.avatar_color,
    isOnline: visibility.isOnline,
    lastSeen: visibility.lastSeen,
    isPinned: Boolean(conv.is_pinned),
    isMuted: Boolean(conv.is_muted),
    isArchived: Boolean(conv.is_archived),
    messages
  });
});

router.get("/:id/messages", (req, res) => {
  const currentUserId = req.user.id;
  const convId = Number(req.params.id);

  const isMember = db.prepare(`
    SELECT 1 FROM conversations
    WHERE id = ? AND (participant1_id = ? OR participant2_id = ?)
  `).get(convId, currentUserId, currentUserId);

  if (!isMember) {
    return res.status(403).json({ error: "Not authorized for this conversation" });
  }

  const messages = db.prepare(`
    SELECT id, conversation_id, sender_id, recipient_id, text, time, status, created_at
    FROM messages
    WHERE conversation_id = ?
    ORDER BY id ASC
  `).all(convId);

  res.json(messages);
});

router.post("/:id/messages", (req, res) => {
  const currentUserId = req.user.id;
  const convId = Number(req.params.id);
  const { text } = req.body;

  if (!text || !String(text).trim()) {
    return res.status(400).json({ error: "Message text cannot be empty" });
  }

  const conv = db.prepare(`
    SELECT participant1_id, participant2_id FROM conversations
    WHERE id = ? AND (participant1_id = ? OR participant2_id = ?)
  `).get(convId, currentUserId, currentUserId);

  if (!conv) {
    return res.status(404).json({ error: "Conversation not found or unauthorized" });
  }

  const recipientId = conv.participant1_id === currentUserId ? conv.participant2_id : conv.participant1_id;

  const isBlocked = db.prepare(`
    SELECT 1 FROM blocked_users
    WHERE (user_id = ? AND blocked_id = ?) OR (user_id = ? AND blocked_id = ?)
  `).get(recipientId, currentUserId, currentUserId, recipientId);

  if (isBlocked) {
    return res.status(403).json({ error: "Message cannot be sent to this user" });
  }

  const now = Date.now();
  const time = formatTime(new Date(now));

  const insertStmt = db.prepare(`
    INSERT INTO messages (conversation_id, sender_id, recipient_id, text, time, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'sent', ?)
  `);

  const result = insertStmt.run(convId, currentUserId, recipientId, String(text).trim(), time, now);
  const msgId = Number(result.lastInsertRowid);

  db.prepare("UPDATE conversations SET updated_at = ? WHERE id = ?").run(now, convId);

  db.prepare(`
    UPDATE user_chat_meta SET is_deleted = 0
    WHERE conversation_id = ? AND (user_id = ? OR user_id = ?)
  `).run(convId, currentUserId, recipientId);

  const createdMessage = {
    id: msgId,
    conversation_id: convId,
    sender_id: currentUserId,
    recipient_id: recipientId,
    text: String(text).trim(),
    time,
    status: "sent",
    created_at: now
  };

  res.status(201).json(createdMessage);
});

router.post("/:id/read", (req, res) => {
  const currentUserId = req.user.id;
  const convId = Number(req.params.id);

  const updateResult = db.prepare(`
    UPDATE messages
    SET status = 'read'
    WHERE conversation_id = ? AND recipient_id = ? AND status != 'read'
  `).run(convId, currentUserId);

  res.json({ ok: true, updatedCount: updateResult.changes });
});

router.put("/:id/meta", (req, res) => {
  const currentUserId = req.user.id;
  const convId = Number(req.params.id);
  const { is_pinned, is_muted, is_archived } = req.body;

  let currentMeta = db.prepare(`
    SELECT is_pinned, is_muted, is_archived
    FROM user_chat_meta
    WHERE user_id = ? AND conversation_id = ?
  `).get(currentUserId, convId);

  const pinnedVal = is_pinned !== undefined ? (is_pinned ? 1 : 0) : currentMeta?.is_pinned ?? 0;
  const mutedVal = is_muted !== undefined ? (is_muted ? 1 : 0) : currentMeta?.is_muted ?? 0;
  const archivedVal = is_archived !== undefined ? (is_archived ? 1 : 0) : currentMeta?.is_archived ?? 0;

  db.prepare(`
    INSERT INTO user_chat_meta (user_id, conversation_id, is_pinned, is_muted, is_archived, is_deleted)
    VALUES (?, ?, ?, ?, ?, 0)
    ON CONFLICT(user_id, conversation_id) DO UPDATE SET
      is_pinned = excluded.is_pinned,
      is_muted = excluded.is_muted,
      is_archived = excluded.is_archived,
      is_deleted = 0
  `).run(currentUserId, convId, pinnedVal, mutedVal, archivedVal);

  res.json({
    conversationId: convId,
    isPinned: Boolean(pinnedVal),
    isMuted: Boolean(mutedVal),
    isArchived: Boolean(archivedVal)
  });
});

router.delete("/:id", (req, res) => {
  const currentUserId = req.user.id;
  const convId = Number(req.params.id);

  db.prepare(`
    INSERT INTO user_chat_meta (user_id, conversation_id, is_deleted)
    VALUES (?, ?, 1)
    ON CONFLICT(user_id, conversation_id) DO UPDATE SET is_deleted = 1
  `).run(currentUserId, convId);

  res.json({ message: "Conversation deleted" });
});

export default router;
