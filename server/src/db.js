import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "..", "chat.db");

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    about TEXT DEFAULT 'Available',
    avatar TEXT,
    avatar_url TEXT,
    avatar_color TEXT DEFAULT '#1f7aec',
    online INTEGER DEFAULT 0,
    last_seen TEXT,
    push_token TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    participant1_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    participant2_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE(participant1_id, participant2_id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL DEFAULT '',
    media_url TEXT,
    media_type TEXT,
    client_msg_id TEXT,
    time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'sent',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_chat_meta (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    is_pinned INTEGER DEFAULT 0,
    is_muted INTEGER DEFAULT 0,
    is_archived INTEGER DEFAULT 0,
    is_deleted INTEGER DEFAULT 0,
    PRIMARY KEY (user_id, conversation_id)
  );

  CREATE TABLE IF NOT EXISTS user_settings (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    dark_mode INTEGER DEFAULT 0,
    notifications_enabled INTEGER DEFAULT 1,
    sound_enabled INTEGER DEFAULT 1,
    vibration_enabled INTEGER DEFAULT 1,
    preview_enabled INTEGER DEFAULT 1,
    last_seen_visibility TEXT DEFAULT 'everyone',
    online_visibility INTEGER DEFAULT 1,
    read_receipts_enabled INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS blocked_users (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, blocked_id)
  );

  CREATE TABLE IF NOT EXISTS statuses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    bg_color TEXT DEFAULT '#1f7aec',
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, id);
  CREATE INDEX IF NOT EXISTS idx_conversations_p1 ON conversations(participant1_id);
  CREATE INDEX IF NOT EXISTS idx_conversations_p2 ON conversations(participant2_id);
  CREATE INDEX IF NOT EXISTS idx_statuses_created ON statuses(created_at DESC);
`);

function ensureColumn(tableName, columnName, definition) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  const exists = cols.some((c) => c.name === columnName);
  if (!exists) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

ensureColumn("users", "avatar_url", "TEXT");
ensureColumn("messages", "media_url", "TEXT");
ensureColumn("messages", "media_type", "TEXT");
ensureColumn("messages", "client_msg_id", "TEXT");
ensureColumn("messages", "reaction", "TEXT");

db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_client_msg
  ON messages(conversation_id, sender_id, client_msg_id)
  WHERE client_msg_id IS NOT NULL;
`);

export function seedInitialStatuses() {
  const statusCount = db.prepare("SELECT COUNT(*) AS total FROM statuses").get();
  if (statusCount && statusCount.total > 0) {
    return;
  }

  const samples = [
    { username: "priya", content: "Just tested real-time messaging & push alerts!", bg_color: "#1f7aec", offsetMs: 15 * 60000 },
    { username: "rahul", content: "Working on mobile architecture & WebSockets ✨", bg_color: "#8b5cf6", offsetMs: 42 * 60000 },
    { username: "sneha", content: "Coffee + Sprint demo prep ☕📱", bg_color: "#10b981", offsetMs: 120 * 60000 },
  ];

  const getUser = db.prepare("SELECT id FROM users WHERE username = ?");
  const insertStatus = db.prepare(`
    INSERT INTO statuses (user_id, content, bg_color, created_at)
    VALUES (?, ?, ?, ?)
  `);
  const now = Date.now();

  for (const s of samples) {
    const userRow = getUser.get(s.username);
    if (userRow) {
      insertStatus.run(userRow.id, s.content, s.bg_color, now - s.offsetMs);
    }
  }
}

export function seedInitialData() {
  const countRow = db.prepare("SELECT COUNT(*) AS total FROM users").get();
  if (countRow && countRow.total > 0) {
    seedInitialStatuses();
    return;
  }

  const salt = bcrypt.genSaltSync(10);
  const defaultHash = bcrypt.hashSync("password123", salt);

  const initialUsers = [
    {
      username: "aman",
      name: "Aman Sharma",
      phone: "+91 98765 43210",
      about: "Hey there! I am using ChatApp.",
      avatar: "AS",
      avatar_color: "#1f7aec"
    },
    {
      username: "priya",
      name: "Priya Patel",
      phone: "+91 98111 22334",
      about: "At work, message only.",
      avatar: "PP",
      avatar_color: "#00a884"
    },
    {
      username: "rahul",
      name: "Rahul Verma",
      phone: "+91 98222 33445",
      about: "Coding late nights ☕",
      avatar: "RV",
      avatar_color: "#7c3aed"
    },
    {
      username: "sneha",
      name: "Sneha Kapoor",
      phone: "+91 98333 44556",
      about: "Available for quick catchup.",
      avatar: "SK",
      avatar_color: "#ec4899"
    },
    {
      username: "vikram",
      name: "Vikram Malhotra",
      phone: "+91 98444 55667",
      about: "In a meeting.",
      avatar: "VM",
      avatar_color: "#f59e0b"
    }
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (username, password_hash, name, phone, about, avatar, avatar_color, online, last_seen, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'Yesterday at 9:45 PM', ?)
  `);

  const insertSettings = db.prepare(`
    INSERT INTO user_settings (user_id) VALUES (?)
  `);

  const userIds = {};
  const now = Date.now();

  for (const u of initialUsers) {
    const res = insertUser.run(
      u.username,
      defaultHash,
      u.name,
      u.phone,
      u.about,
      u.avatar,
      u.avatar_color,
      now
    );
    const userId = Number(res.lastInsertRowid);
    userIds[u.username] = userId;
    insertSettings.run(userId);
  }

  const insertConv = db.prepare(`
    INSERT INTO conversations (participant1_id, participant2_id, created_at, updated_at)
    VALUES (?, ?, ?, ?)
  `);

  const insertMsg = db.prepare(`
    INSERT INTO messages (conversation_id, sender_id, recipient_id, text, time, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMeta = db.prepare(`
    INSERT INTO user_chat_meta (user_id, conversation_id, is_pinned, is_muted, is_archived, is_deleted)
    VALUES (?, ?, ?, ?, ?, 0)
  `);

  const seedConvs = [
    {
      p1: "aman",
      p2: "priya",
      pinnedForP1: 1,
      messages: [
        { sender: "priya", text: "Hey Aman, are we still meeting today at 4?", time: "10:15 AM", status: "read" },
        { sender: "aman", text: "Yes! The design review is at 4:30 PM.", time: "10:18 AM", status: "read" },
        { sender: "priya", text: "Awesome, see you in the conference room!", time: "10:20 AM", status: "read" }
      ]
    },
    {
      p1: "aman",
      p2: "rahul",
      pinnedForP1: 0,
      messages: [
        { sender: "rahul", text: "Check out the PR I just submitted.", time: "09:05 AM", status: "read" },
        { sender: "aman", text: "Reviewing it right now.", time: "09:12 AM", status: "read" },
        { sender: "rahul", text: "Thanks! Let me know if any changes are needed.", time: "09:15 AM", status: "delivered" }
      ]
    },
    {
      p1: "aman",
      p2: "sneha",
      pinnedForP1: 0,
      messages: [
        { sender: "sneha", text: "Can you send the mobile build link?", time: "Yesterday", status: "read" },
        { sender: "aman", text: "Sent the preview build link on Slack.", time: "Yesterday", status: "read" },
        { sender: "sneha", text: "Installed! Testing push notifications now.", time: "Yesterday", status: "read" }
      ]
    },
    {
      p1: "aman",
      p2: "vikram",
      pinnedForP1: 0,
      messages: [
        { sender: "vikram", text: "Good morning! Sprint demo is scheduled for Friday.", time: "2 days ago", status: "read" }
      ]
    }
  ];

  for (const c of seedConvs) {
    const id1 = Math.min(userIds[c.p1], userIds[c.p2]);
    const id2 = Math.max(userIds[c.p1], userIds[c.p2]);
    const convRes = insertConv.run(id1, id2, now, now);
    const convId = Number(convRes.lastInsertRowid);

    insertMeta.run(userIds[c.p1], convId, c.pinnedForP1 || 0, 0, 0);
    insertMeta.run(userIds[c.p2], convId, 0, 0, 0);

    let msgTime = now - (c.messages.length * 60000);
    for (const m of c.messages) {
      const sId = userIds[m.sender];
      const rId = m.sender === c.p1 ? userIds[c.p2] : userIds[c.p1];
      insertMsg.run(convId, sId, rId, m.text, m.time, m.status, msgTime);
      msgTime += 60000;
    }
  }

  seedInitialStatuses();
}
