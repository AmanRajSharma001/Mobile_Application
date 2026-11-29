import http from "node:http";
import express from "express";
import cors from "cors";
import { WebSocket } from "ws";
import { seedInitialData } from "../src/db.js";
import authRoutes from "../src/routes/authRoutes.js";
import userRoutes from "../src/routes/userRoutes.js";
import chatRoutes from "../src/routes/chatRoutes.js";
import mediaRoutes, { UPLOADS_DIR } from "../src/routes/mediaRoutes.js";
import statusRoutes from "../src/routes/statusRoutes.js";
import { createWebSocketServer } from "../src/websocket.js";

seedInitialData();

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use("/uploads", express.static(UPLOADS_DIR));
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/statuses", statusRoutes);

const server = http.createServer(app);
const wsContext = createWebSocketServer(server);
app.set("wsContext", wsContext);

function waitForSocketMessage(ws, predicate, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off("message", handler);
      reject(new Error("Timed out waiting for socket message"));
    }, timeoutMs);

    function handler(raw) {
      const msg = JSON.parse(raw.toString());
      if (predicate(msg)) {
        clearTimeout(timer);
        ws.off("message", handler);
        resolve(msg);
      }
    }

    ws.on("message", handler);
  });
}

server.listen(0, "127.0.0.1", async () => {
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const wsUrl = `ws://127.0.0.1:${port}/ws`;

  console.log(`Test server running at ${baseUrl}`);

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthData = await healthRes.json();
    if (healthData.status !== "ok") throw new Error("Health check failed");
    console.log("PASS: Health check verified");

    const badAuthRes = await fetch(`${baseUrl}/api/chats`, {
      headers: { Authorization: "Bearer invalid.jwt.token" }
    });
    if (badAuthRes.status !== 401) throw new Error("Expected 401 for invalid token");
    console.log("PASS: Expired/invalid JWT returns 401");

    const amanLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "aman", password: "password123" })
    });
    const amanData = await amanLogin.json();
    if (!amanData.token) throw new Error("Aman login failed");

    const priyaLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "priya", password: "password123" })
    });
    const priyaData = await priyaLogin.json();
    if (!priyaData.token) throw new Error("Priya login failed");
    console.log("PASS: Dual-user login verified");

    const amanHeaders = {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${amanData.token}`
    };
    const priyaHeaders = {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${priyaData.token}`
    };

    const tempUsername = `tester_${Date.now()}`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: tempUsername,
        password: "secret123",
        name: "Test User"
      })
    });
    const regData = await regRes.json();
    if (regRes.status !== 201 || !regData.token) throw new Error("User registration failed");

    const pwRes = await fetch(`${baseUrl}/api/auth/password`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${regData.token}`
      },
      body: JSON.stringify({ currentPassword: "secret123", newPassword: "newsecret456" })
    });
    if (!pwRes.ok) throw new Error("Password change failed");

    const reloginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: tempUsername, password: "newsecret456" })
    });
    if (!reloginRes.ok) throw new Error("Re-login after password change failed");
    console.log("PASS: Registration & password change verified");

    const searchRes = await fetch(`${baseUrl}/api/users/search?q=priya`, { headers: amanHeaders });
    const searchData = await searchRes.json();
    if (!searchData.length || searchData[0].username !== "priya" || !searchData[0].name) {
      throw new Error("User search failed");
    }
    console.log("PASS: User search & field schema verified");

    const pushRes = await fetch(`${baseUrl}/api/users/push-token`, {
      method: "POST",
      headers: priyaHeaders,
      body: JSON.stringify({ pushToken: "ExponentPushToken[test_token_12345]" })
    });
    if (!pushRes.ok) throw new Error("Push token registration failed");
    console.log("PASS: Push token registration verified");

    const tinyPngBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64"
    );
    const form = new FormData();
    form.append("file", new Blob([tinyPngBytes], { type: "image/png" }), "pixel.png");

    const uploadRes = await fetch(`${baseUrl}/api/media/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${amanData.token}` },
      body: form
    });
    const uploadData = await uploadRes.json();
    if (uploadRes.status !== 201 || !uploadData.mediaUrl) {
      throw new Error("Media upload failed");
    }

    const staticCheck = await fetch(`${baseUrl}${uploadData.mediaUrl}`);
    if (!staticCheck.ok) throw new Error("Uploaded media not accessible via static URL");
    console.log("PASS: Multipart media upload and static serving verified");

    const chatCreateRes = await fetch(`${baseUrl}/api/chats`, {
      method: "POST",
      headers: amanHeaders,
      body: JSON.stringify({ partnerId: priyaData.user.id })
    });
    const conv = await chatCreateRes.json();
    if (!conv.id) throw new Error("Conversation creation failed");
    console.log(`PASS: Conversation lookup/creation verified (id=${conv.id})`);

    const wsAman = new WebSocket(`${wsUrl}?token=${amanData.token}`);
    const wsPriya = new WebSocket(`${wsUrl}?token=${priyaData.token}`);

    await Promise.all([
      waitForSocketMessage(wsAman, (m) => m.type === "connected"),
      waitForSocketMessage(wsPriya, (m) => m.type === "connected")
    ]);
    console.log("PASS: Two authenticated WebSocket clients connected");

    const typingPromise = waitForSocketMessage(
      wsPriya,
      (m) => m.type === "typing" && m.conversationId === conv.id && m.isTyping === true
    );
    wsAman.send(JSON.stringify({ type: "typing:start", conversationId: conv.id }));
    await typingPromise;
    console.log("PASS: Real-time typing indicator verified");

    const clientId = `e2e-msg-${Date.now()}`;
    const ackPromise = waitForSocketMessage(
      wsAman,
      (m) => m.type === "message:ack" && m.clientMsgId === clientId
    );
    const receivePromise = waitForSocketMessage(
      wsPriya,
      (m) => m.type === "message:receive" && m.conversationId === conv.id && m.message.text === "Hello Priya E2E"
    );
    wsAman.send(JSON.stringify({
      type: "message:send",
      conversationId: conv.id,
      text: "Hello Priya E2E",
      clientMsgId: clientId
    }));

    const [ackMsg, recvMsg] = await Promise.all([ackPromise, receivePromise]);
    if (ackMsg.message.status !== "delivered" || recvMsg.message.id !== ackMsg.message.id) {
      throw new Error("Real-time delivery status mismatch");
    }

    const dupAckPromise = waitForSocketMessage(
      wsAman,
      (m) => m.type === "message:ack" && m.clientMsgId === clientId
    );
    wsAman.send(JSON.stringify({
      type: "message:send",
      conversationId: conv.id,
      text: "Hello Priya E2E",
      clientMsgId: clientId
    }));
    const dupAck = await dupAckPromise;
    if (dupAck.message.id !== ackMsg.message.id) {
      throw new Error("Duplicate message prevention failed");
    }
    console.log("PASS: Real-time messaging, delivery ack, and duplicate prevention verified");

    const mediaReceivePromise = waitForSocketMessage(
      wsPriya,
      (m) => m.type === "message:receive" && m.message.media_url === uploadData.mediaUrl
    );
    const restMediaRes = await fetch(`${baseUrl}/api/chats/${conv.id}/messages`, {
      method: "POST",
      headers: amanHeaders,
      body: JSON.stringify({
        text: "Check out this photo",
        mediaUrl: uploadData.mediaUrl,
        mediaType: "image",
        clientMsgId: `media-${Date.now()}`
      })
    });
    const restMediaData = await restMediaRes.json();
    const mediaRecv = await mediaReceivePromise;
    if (restMediaRes.status !== 201 || mediaRecv.message.id !== restMediaData.id) {
      throw new Error("REST media message + WebSocket broadcast failed");
    }
    console.log("PASS: Media message persistence and real-time broadcast verified");

    const readPromise = waitForSocketMessage(
      wsAman,
      (m) => m.type === "message:read" && m.conversationId === conv.id
    );
    wsPriya.send(JSON.stringify({ type: "message:read", conversationId: conv.id }));
    await readPromise;
    console.log("PASS: Real-time read receipt verified");

    await fetch(`${baseUrl}/api/users/settings`, {
      method: "PUT",
      headers: priyaHeaders,
      body: JSON.stringify({ read_receipts_enabled: 0 })
    });
    const msg2Receive = waitForSocketMessage(
      wsPriya,
      (m) => m.type === "message:receive" && m.message.text === "Privacy receipt test"
    );
    wsAman.send(JSON.stringify({
      type: "message:send",
      conversationId: conv.id,
      text: "Privacy receipt test",
      clientMsgId: `e2e-priv-${Date.now()}`
    }));
    await msg2Receive;
    wsPriya.send(JSON.stringify({ type: "message:read", conversationId: conv.id }));

    const chatDetailRes = await fetch(`${baseUrl}/api/chats/${conv.id}`, { headers: amanHeaders });
    const chatDetail = await chatDetailRes.json();
    const lastMsgDetail = chatDetail.messages[chatDetail.messages.length - 1];
    if (lastMsgDetail.status === "read") {
      throw new Error("Privacy setting failed: read receipt exposed when disabled");
    }
    await fetch(`${baseUrl}/api/users/settings`, {
      method: "PUT",
      headers: priyaHeaders,
      body: JSON.stringify({ read_receipts_enabled: 1 })
    });
    console.log("PASS: Read receipt privacy enforcement verified");

    const metaRes = await fetch(`${baseUrl}/api/chats/${conv.id}/meta`, {
      method: "PUT",
      headers: amanHeaders,
      body: JSON.stringify({ is_pinned: true, is_muted: true, is_archived: false })
    });
    const metaData = await metaRes.json();
    if (!metaData.isPinned || !metaData.isMuted) throw new Error("Chat meta failed");
    await fetch(`${baseUrl}/api/chats/${conv.id}/meta`, {
      method: "PUT",
      headers: amanHeaders,
      body: JSON.stringify({ is_pinned: false, is_muted: false, is_archived: false })
    });
    console.log("PASS: Chat pin/mute/archive meta persistence verified");

    const blockRes = await fetch(`${baseUrl}/api/users/block/${regData.user.id}`, {
      method: "POST",
      headers: amanHeaders
    });
    if (!blockRes.ok) throw new Error("Block user failed");

    const convBlockedRes = await fetch(`${baseUrl}/api/chats`, {
      method: "POST",
      headers: amanHeaders,
      body: JSON.stringify({ partnerId: regData.user.id })
    });
    const convBlocked = await convBlockedRes.json();
    const sendBlockedRes = await fetch(`${baseUrl}/api/chats/${convBlocked.id}/messages`, {
      method: "POST",
      headers: amanHeaders,
      body: JSON.stringify({ text: "Should fail" })
    });
    if (sendBlockedRes.status !== 403) throw new Error("Blocked user enforcement failed");

    await fetch(`${baseUrl}/api/users/block/${regData.user.id}`, {
      method: "DELETE",
      headers: amanHeaders
    });
    console.log("PASS: User block/unblock and message prevention verified");

    const reactionPromise = waitForSocketMessage(
      wsPriya,
      (m) => m.type === "message:reaction" && m.messageId === ackMsg.message.id && m.reaction === "🔥"
    );
    const reactRes = await fetch(`${baseUrl}/api/chats/${conv.id}/messages/${ackMsg.message.id}/reaction`, {
      method: "PUT",
      headers: amanHeaders,
      body: JSON.stringify({ reaction: "🔥" })
    });
    if (!reactRes.ok) throw new Error("Reaction update API failed");
    await reactionPromise;
    const chatAfterReact = await (await fetch(`${baseUrl}/api/chats/${conv.id}`, { headers: amanHeaders })).json();
    const reactedMsg = chatAfterReact.messages.find((m) => m.id === ackMsg.message.id);
    if (!reactedMsg || reactedMsg.reaction !== "🔥") {
      throw new Error("Message reaction did not persist in database");
    }
    console.log("PASS: Message reaction persistence and real-time broadcast verified");

    const statusBroadcastPromise = waitForSocketMessage(
      wsPriya,
      (m) => m.type === "status:new" && m.status?.content === "E2E live status test"
    );
    const statusCreateRes = await fetch(`${baseUrl}/api/statuses`, {
      method: "POST",
      headers: amanHeaders,
      body: JSON.stringify({ content: "E2E live status test", bgColor: "#10b981" })
    });
    const createdStatus = await statusCreateRes.json();
    if (statusCreateRes.status !== 201 || !createdStatus.id) {
      throw new Error("Status creation failed");
    }
    await statusBroadcastPromise;

    const statusListRes = await fetch(`${baseUrl}/api/statuses`, { headers: priyaHeaders });
    const statusList = await statusListRes.json();
    if (!statusList.some((s) => s.id === createdStatus.id)) {
      throw new Error("Status not returned from database query");
    }
    await fetch(`${baseUrl}/api/statuses/${createdStatus.id}`, {
      method: "DELETE",
      headers: amanHeaders
    });
    console.log("PASS: Status CRUD, DB persistence, and real-time broadcast verified");

    wsAman.close();
    wsPriya.close();

    console.log("\nALL BACKEND AND REAL-TIME INTEGRATION TESTS PASSED!");
    process.exit(0);
  } catch (err) {
    console.error("Test error:", err);
    process.exit(1);
  } finally {
    server.close();
  }
});
