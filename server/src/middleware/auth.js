import jwt from "jsonwebtoken";
import { db } from "../db.js";

export const JWT_SECRET = process.env.JWT_SECRET || "chatapp_jwt_secret_dev_key_2026";

export function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username
    },
    JWT_SECRET,
    { expiresIn: "30d" }
  );
}

export function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Access token is required" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.prepare(`
      SELECT id, username, name, phone, about, avatar, avatar_url, avatar_color, online, last_seen, push_token
      FROM users WHERE id = ?
    `).get(decoded.id);

    if (!user) {
      return res.status(401).json({ error: "Invalid token or user not found" });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Token is invalid or expired" });
  }
}
