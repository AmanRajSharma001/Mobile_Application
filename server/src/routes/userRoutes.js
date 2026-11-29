import express from "express";
import { db } from "../db.js";
import { authenticateToken } from "../middleware/auth.js";
import { getUserSettings, applyVisibilityMask } from "../utils/privacy.js";

const router = express.Router();

router.use(authenticateToken);

function maskUsers(users, viewerId) {
  return users.map((u) => {
    const settings = getUserSettings(u.id);
    const masked = applyVisibilityMask(u, settings, viewerId);
    return {
      ...u,
      online: masked.isOnline ? 1 : 0,
      last_seen: masked.lastSeen
    };
  });
}

router.get("/search", (req, res) => {
  const query = String(req.query.q || "").trim().toLowerCase();
  if (!query) {
    const recent = db.prepare(`
      SELECT id, username, name, phone, about, avatar, avatar_url, avatar_color, online, last_seen
      FROM users
      WHERE id != ?
      AND id NOT IN (SELECT blocked_id FROM blocked_users WHERE user_id = ?)
      ORDER BY name ASC
      LIMIT 30
    `).all(req.user.id, req.user.id);
    return res.json(maskUsers(recent, req.user.id));
  }

  const likePattern = `%${query}%`;
  const users = db.prepare(`
    SELECT id, username, name, phone, about, avatar, avatar_url, avatar_color, online, last_seen
    FROM users
    WHERE id != ?
      AND (LOWER(username) LIKE ? OR LOWER(name) LIKE ? OR phone LIKE ?)
      AND id NOT IN (SELECT blocked_id FROM blocked_users WHERE user_id = ?)
    ORDER BY name ASC
    LIMIT 30
  `).all(req.user.id, likePattern, likePattern, likePattern, req.user.id);

  res.json(maskUsers(users, req.user.id));
});

router.get("/profile", (req, res) => {
  res.json(req.user);
});

router.put("/profile", (req, res) => {
  const { name, phone, about, avatar, avatar_url, avatar_color } = req.body;

  const current = req.user;
  const newName = name !== undefined ? String(name).trim() : current.name;
  const newPhone = phone !== undefined ? String(phone).trim() : current.phone;
  const newAbout = about !== undefined ? String(about).trim() : current.about;
  const newAvatar = avatar !== undefined ? String(avatar).trim() : current.avatar;
  const newAvatarUrl = avatar_url !== undefined ? (avatar_url ? String(avatar_url).trim() : null) : current.avatar_url;
  const newColor = avatar_color !== undefined ? String(avatar_color).trim() : current.avatar_color;

  if (!newName) {
    return res.status(400).json({ error: "Name cannot be empty" });
  }

  db.prepare(`
    UPDATE users
    SET name = ?, phone = ?, about = ?, avatar = ?, avatar_url = ?, avatar_color = ?
    WHERE id = ?
  `).run(newName, newPhone, newAbout, newAvatar, newAvatarUrl, newColor, req.user.id);

  const updated = db.prepare(`
    SELECT id, username, name, phone, about, avatar, avatar_url, avatar_color, online, last_seen
    FROM users WHERE id = ?
  `).get(req.user.id);

  res.json({ message: "Profile updated successfully", user: updated });
});

router.post("/push-token", (req, res) => {
  const { pushToken } = req.body;
  if (!pushToken) {
    return res.status(400).json({ error: "Push token is required" });
  }

  db.prepare("UPDATE users SET push_token = ? WHERE id = ?").run(String(pushToken).trim(), req.user.id);

  res.json({ message: "Push token registered successfully" });
});

router.get("/settings", (req, res) => {
  let settings = db.prepare(`
    SELECT dark_mode, notifications_enabled, sound_enabled, vibration_enabled, preview_enabled,
           last_seen_visibility, online_visibility, read_receipts_enabled
    FROM user_settings WHERE user_id = ?
  `).get(req.user.id);

  if (!settings) {
    db.prepare("INSERT INTO user_settings (user_id) VALUES (?)").run(req.user.id);
    settings = db.prepare(`
      SELECT dark_mode, notifications_enabled, sound_enabled, vibration_enabled, preview_enabled,
             last_seen_visibility, online_visibility, read_receipts_enabled
      FROM user_settings WHERE user_id = ?
    `).get(req.user.id);
  }

  res.json(settings);
});

router.put("/settings", (req, res) => {
  const current = db.prepare(`
    SELECT dark_mode, notifications_enabled, sound_enabled, vibration_enabled, preview_enabled,
           last_seen_visibility, online_visibility, read_receipts_enabled
    FROM user_settings WHERE user_id = ?
  `).get(req.user.id) || {};

  const dark_mode = req.body.dark_mode !== undefined ? (req.body.dark_mode ? 1 : 0) : current.dark_mode ?? 0;
  const notifications_enabled = req.body.notifications_enabled !== undefined ? (req.body.notifications_enabled ? 1 : 0) : current.notifications_enabled ?? 1;
  const sound_enabled = req.body.sound_enabled !== undefined ? (req.body.sound_enabled ? 1 : 0) : current.sound_enabled ?? 1;
  const vibration_enabled = req.body.vibration_enabled !== undefined ? (req.body.vibration_enabled ? 1 : 0) : current.vibration_enabled ?? 1;
  const preview_enabled = req.body.preview_enabled !== undefined ? (req.body.preview_enabled ? 1 : 0) : current.preview_enabled ?? 1;
  const last_seen_visibility = req.body.last_seen_visibility !== undefined ? String(req.body.last_seen_visibility) : current.last_seen_visibility ?? "everyone";
  const online_visibility = req.body.online_visibility !== undefined ? (req.body.online_visibility ? 1 : 0) : current.online_visibility ?? 1;
  const read_receipts_enabled = req.body.read_receipts_enabled !== undefined ? (req.body.read_receipts_enabled ? 1 : 0) : current.read_receipts_enabled ?? 1;

  db.prepare(`
    INSERT INTO user_settings (user_id, dark_mode, notifications_enabled, sound_enabled, vibration_enabled,
                               preview_enabled, last_seen_visibility, online_visibility, read_receipts_enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      dark_mode = excluded.dark_mode,
      notifications_enabled = excluded.notifications_enabled,
      sound_enabled = excluded.sound_enabled,
      vibration_enabled = excluded.vibration_enabled,
      preview_enabled = excluded.preview_enabled,
      last_seen_visibility = excluded.last_seen_visibility,
      online_visibility = excluded.online_visibility,
      read_receipts_enabled = excluded.read_receipts_enabled
  `).run(
    req.user.id,
    dark_mode,
    notifications_enabled,
    sound_enabled,
    vibration_enabled,
    preview_enabled,
    last_seen_visibility,
    online_visibility,
    read_receipts_enabled
  );

  const updated = db.prepare(`
    SELECT dark_mode, notifications_enabled, sound_enabled, vibration_enabled, preview_enabled,
           last_seen_visibility, online_visibility, read_receipts_enabled
    FROM user_settings WHERE user_id = ?
  `).get(req.user.id);

  if (req.body.online_visibility !== undefined || req.body.last_seen_visibility !== undefined) {
    const wsContext = req.app.get("wsContext");
    if (wsContext) {
      const liveOnline = wsContext.isUserConnected(req.user.id) || Boolean(req.user.online);
      wsContext.broadcastPresence(req.user.id, liveOnline, liveOnline ? "Online" : req.user.last_seen);
    }
  }

  res.json({ message: "Settings updated successfully", settings: updated });
});

router.get("/blocked", (req, res) => {
  const blocked = db.prepare(`
    SELECT u.id, u.username, u.name, u.avatar, u.avatar_url, u.avatar_color, b.created_at
    FROM blocked_users b
    JOIN users u ON u.id = b.blocked_id
    WHERE b.user_id = ?
    ORDER BY u.name ASC
  `).all(req.user.id);

  res.json(blocked);
});

router.post("/block/:id", (req, res) => {
  const targetId = Number(req.params.id);
  if (!targetId || targetId === req.user.id) {
    return res.status(400).json({ error: "Invalid user to block" });
  }

  const userExists = db.prepare("SELECT id FROM users WHERE id = ?").get(targetId);
  if (!userExists) {
    return res.status(404).json({ error: "User not found" });
  }

  db.prepare(`
    INSERT OR IGNORE INTO blocked_users (user_id, blocked_id, created_at)
    VALUES (?, ?, ?)
  `).run(req.user.id, targetId, Date.now());

  res.json({ message: "User blocked successfully" });
});

router.delete("/block/:id", (req, res) => {
  const targetId = Number(req.params.id);
  db.prepare("DELETE FROM blocked_users WHERE user_id = ? AND blocked_id = ?").run(req.user.id, targetId);
  res.json({ message: "User unblocked successfully" });
});

export default router;
