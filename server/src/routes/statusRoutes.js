import express from "express";
import { db } from "../db.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticateToken);

function formatRelativeTime(createdAt) {
  const diffMs = Math.max(0, Date.now() - Number(createdAt));
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function mapStatusRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    userName: row.user_name,
    avatar: row.avatar,
    avatarUrl: row.avatar_url || null,
    avatarColor: row.avatar_color,
    content: row.content,
    bgColor: row.bg_color || "#1f7aec",
    createdAt: row.created_at,
    updatedAt: formatRelativeTime(row.created_at),
  };
}

router.get("/", (req, res) => {
  const rows = db.prepare(`
    SELECT s.id, s.user_id, s.content, s.bg_color, s.created_at,
           u.username, u.name AS user_name, u.avatar, u.avatar_url, u.avatar_color
    FROM statuses s
    JOIN users u ON u.id = s.user_id
    WHERE s.user_id NOT IN (
      SELECT blocked_id FROM blocked_users WHERE user_id = ?
      UNION
      SELECT user_id FROM blocked_users WHERE blocked_id = ?
    )
    ORDER BY s.created_at DESC
    LIMIT 50
  `).all(req.user.id, req.user.id);

  res.json(rows.map(mapStatusRow));
});

router.post("/", (req, res) => {
  const { content, bgColor } = req.body || {};
  const cleanContent = String(content || "").trim();

  if (!cleanContent) {
    return res.status(400).json({ error: "Status message cannot be empty" });
  }
  if (cleanContent.length > 250) {
    return res.status(400).json({ error: "Status message must be 250 characters or fewer" });
  }

  const cleanBg = bgColor ? String(bgColor).trim() : "#1f7aec";
  const now = Date.now();

  const insertRes = db.prepare(`
    INSERT INTO statuses (user_id, content, bg_color, created_at)
    VALUES (?, ?, ?, ?)
  `).run(req.user.id, cleanContent, cleanBg, now);

  const createdRow = db.prepare(`
    SELECT s.id, s.user_id, s.content, s.bg_color, s.created_at,
           u.username, u.name AS user_name, u.avatar, u.avatar_url, u.avatar_color
    FROM statuses s
    JOIN users u ON u.id = s.user_id
    WHERE s.id = ?
  `).get(Number(insertRes.lastInsertRowid));

  const mapped = mapStatusRow(createdRow);

  const wsContext = req.app.get("wsContext");
  if (wsContext?.wss) {
    const payload = JSON.stringify({ type: "status:new", status: mapped });
    for (const client of wsContext.wss.clients) {
      if (client.readyState === client.OPEN && client.userId) {
        client.send(payload);
      }
    }
  }

  res.status(201).json(mapped);
});

router.delete("/:id", (req, res) => {
  const statusId = Number(req.params.id);
  const delRes = db.prepare(`
    DELETE FROM statuses
    WHERE id = ? AND user_id = ?
  `).run(statusId, req.user.id);

  if (delRes.changes === 0) {
    return res.status(404).json({ error: "Status not found or unauthorized" });
  }

  res.json({ message: "Status deleted", id: statusId });
});

export default router;
