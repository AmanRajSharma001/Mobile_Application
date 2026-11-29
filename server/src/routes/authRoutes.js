import express from "express";
import bcrypt from "bcryptjs";
import { db } from "../db.js";
import { generateToken, authenticateToken } from "../middleware/auth.js";

const router = express.Router();

router.post("/register", (req, res) => {
  const { username, password, name, phone, about } = req.body;

  if (!username || !password || !name) {
    return res.status(400).json({ error: "Username, password and name are required" });
  }

  const cleanUsername = String(username).trim().toLowerCase();
  if (cleanUsername.length < 3) {
    return res.status(400).json({ error: "Username must be at least 3 characters" });
  }

  if (String(password).length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  }

  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(cleanUsername);
  if (existing) {
    return res.status(409).json({ error: "Username is already taken" });
  }

  const salt = bcrypt.genSaltSync(10);
  const passwordHash = bcrypt.hashSync(String(password), salt);
  const initials = String(name).trim().slice(0, 2).toUpperCase() || cleanUsername.slice(0, 2).toUpperCase();
  const colors = ["#1f7aec", "#00a884", "#7c3aed", "#ec4899", "#f59e0b", "#10b981", "#6366f1"];
  const randomColor = colors[Math.floor(Math.random() * colors.length)];
  const now = Date.now();

  const userResult = db.prepare(`
    INSERT INTO users (username, password_hash, name, phone, about, avatar, avatar_color, online, last_seen, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'Online', ?)
  `).run(
    cleanUsername,
    passwordHash,
    String(name).trim(),
    phone ? String(phone).trim() : "",
    about ? String(about).trim() : "Available",
    initials,
    randomColor,
    now
  );

  const userId = Number(userResult.lastInsertRowid);

  db.prepare(`
    INSERT INTO user_settings (user_id) VALUES (?)
  `).run(userId);

  const user = db.prepare(`
    SELECT id, username, name, phone, about, avatar, avatar_url, avatar_color, online, last_seen
    FROM users WHERE id = ?
  `).get(userId);

  const token = generateToken(user);

  res.status(201).json({
    message: "Registration successful",
    token,
    user
  });
});

router.post("/login", (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  const cleanUsername = String(username).trim().toLowerCase();
  const user = db.prepare(`
    SELECT id, username, password_hash, name, phone, about, avatar, avatar_url, avatar_color, online, last_seen, push_token
    FROM users WHERE username = ?
  `).get(cleanUsername);

  if (!user) {
    return res.status(401).json({ error: "Invalid username or password" });
  }

  const isValidPassword = bcrypt.compareSync(String(password), user.password_hash);
  if (!isValidPassword) {
    return res.status(401).json({ error: "Invalid username or password" });
  }

  db.prepare("UPDATE users SET online = 1, last_seen = 'Online' WHERE id = ?").run(user.id);

  const { password_hash, ...safeUser } = user;
  safeUser.online = 1;
  safeUser.last_seen = "Online";

  const token = generateToken(safeUser);

  res.json({
    message: "Login successful",
    token,
    user: safeUser
  });
});

router.get("/me", authenticateToken, (req, res) => {
  const settings = db.prepare(`
    SELECT dark_mode, notifications_enabled, sound_enabled, vibration_enabled, preview_enabled,
           last_seen_visibility, online_visibility, read_receipts_enabled
    FROM user_settings WHERE user_id = ?
  `).get(req.user.id) || {};

  res.json({
    user: req.user,
    settings
  });
});

router.post("/logout", authenticateToken, (req, res) => {
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const lastSeenStr = `Today at ${time}`;

  db.prepare("UPDATE users SET online = 0, last_seen = ? WHERE id = ?").run(lastSeenStr, req.user.id);

  res.json({ message: "Logged out successfully" });
});

router.put("/password", authenticateToken, (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "Current password and new password are required" });
  }

  if (String(newPassword).length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters" });
  }

  const userRow = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(req.user.id);
  if (!userRow) {
    return res.status(404).json({ error: "User not found" });
  }

  const isMatch = bcrypt.compareSync(String(currentPassword), userRow.password_hash);
  if (!isMatch) {
    return res.status(401).json({ error: "Current password is incorrect" });
  }

  const salt = bcrypt.genSaltSync(10);
  const newHash = bcrypt.hashSync(String(newPassword), salt);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(newHash, req.user.id);

  res.json({ message: "Password updated successfully" });
});

export default router;
