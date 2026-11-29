import express from "express";
import cors from "cors";
import http from "node:http";
import os from "node:os";
import { seedInitialData } from "./db.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import mediaRoutes, { UPLOADS_DIR } from "./routes/mediaRoutes.js";
import statusRoutes from "./routes/statusRoutes.js";
import { createWebSocketServer } from "./websocket.js";

const PORT = Number(process.env.PORT) || 3001;

seedInitialData();

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use("/uploads", express.static(UPLOADS_DIR));

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "ChatApp Mobile API",
    time: new Date().toISOString()
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/statuses", statusRoutes);

app.use((err, _req, res, _next) => {
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

const server = http.createServer(app);
const wsContext = createWebSocketServer(server);
app.set("wsContext", wsContext);

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const results = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === "IPv4" && !net.internal) {
        results.push(net.address);
      }
    }
  }
  return results;
}

server.listen(PORT, "0.0.0.0", () => {
  const ips = getLanAddresses();
  console.log(`Backend server listening on port ${PORT}`);
  console.log(`Local: http://localhost:${PORT}`);
  for (const ip of ips) {
    console.log(`Network: http://${ip}:${PORT}`);
  }
});
