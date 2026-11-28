import http from "node:http";
import express from "express";
import cors from "cors";
import { WebSocket } from "ws";
import { seedInitialData, db } from "../src/db.js";
import authRoutes from "../src/routes/authRoutes.js";
import userRoutes from "../src/routes/userRoutes.js";
import chatRoutes from "../src/routes/chatRoutes.js";
import { createWebSocketServer } from "../src/websocket.js";

seedInitialData();

const app = express();
app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/chats", chatRoutes);

const server = http.createServer(app);
createWebSocketServer(server);

server.listen(0, "127.0.0.1", async () => {
  const address = server.address();
  const port = address.port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const wsUrl = `ws://127.0.0.1:${port}/ws`;

  console.log(`Test server running at ${baseUrl}`);

  try {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "aman", password: "password123" })
    });
    const loginData = await loginRes.json();
    if (!loginData.token) throw new Error("Login failed");
    console.log("PASS: User login verified");

    const token = loginData.token;
    const authHeaders = {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    };

    const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: authHeaders });
    const meData = await meRes.json();
    if (meData.user.username !== "aman") throw new Error("Me route failed");
    console.log("PASS: Get current user verified");

    const searchRes = await fetch(`${baseUrl}/api/users/search?q=priya`, { headers: authHeaders });
    const searchData = await searchRes.json();
    if (!searchData.length || searchData[0].username !== "priya") throw new Error("Search failed");
    console.log("PASS: User search verified");

    const chatsRes = await fetch(`${baseUrl}/api/chats`, { headers: authHeaders });
    const chatsData = await chatsRes.json();
    if (!Array.isArray(chatsData) || chatsData.length === 0) throw new Error("Chats list failed");
    console.log(`PASS: Chat list verified (${chatsData.length} chats)`);

    const convId = chatsData[0].id;
    const sendRes = await fetch(`${baseUrl}/api/chats/${convId}/messages`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ text: "Automated test message" })
    });
    const sendData = await sendRes.json();
    if (!sendData.id || sendData.text !== "Automated test message") throw new Error("Send message failed");
    console.log("PASS: Send message API verified");

    const readRes = await fetch(`${baseUrl}/api/chats/${convId}/read`, {
      method: "POST",
      headers: authHeaders
    });
    const readData = await readRes.json();
    if (!readData.ok) throw new Error("Mark read failed");
    console.log("PASS: Mark read API verified");

    const metaRes = await fetch(`${baseUrl}/api/chats/${convId}/meta`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({ is_pinned: true, is_muted: true })
    });
    const metaData = await metaRes.json();
    if (!metaData.isPinned || !metaData.isMuted) throw new Error("Meta update failed");
    console.log("PASS: Chat meta update verified");

    await new Promise((resolve, reject) => {
      const ws = new WebSocket(`${wsUrl}?token=${token}`);
      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error("WebSocket timeout"));
      }, 5000);

      ws.on("open", () => {
        console.log("PASS: WebSocket connection opened");
        ws.send(JSON.stringify({
          type: "message:send",
          conversationId: convId,
          text: "Live WebSocket ping",
          clientMsgId: "test-client-123"
        }));
      });

      ws.on("message", (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "message:ack" && msg.clientMsgId === "test-client-123") {
          console.log("PASS: WebSocket message send and ack verified");
          clearTimeout(timeout);
          ws.close();
          resolve();
        }
      });

      ws.on("error", (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    console.log("\nALL BACKEND VERIFICATION TESTS PASSED SUCCESSFULLY!");
    process.exit(0);
  } catch (err) {
    console.error("Test error:", err);
    process.exit(1);
  } finally {
    server.close();
  }
});
