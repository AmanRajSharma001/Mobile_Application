import express from "express";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { authenticateToken } from "../middleware/auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.join(__dirname, "..", "..", "uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif"
]);

function getExtensionFromMime(mime, originalName = "") {
  const extFromName = path.extname(originalName).toLowerCase();
  if (extFromName && [".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif"].includes(extFromName)) {
    return extFromName;
  }
  if (mime === "image/png") return ".png";
  if (mime === "image/webp") return ".webp";
  if (mime === "image/gif") return ".gif";
  if (mime === "image/heic" || mime === "image/heif") return ".heic";
  return ".jpg";
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = getExtensionFromMime(file.mimetype, file.originalname);
    const uniqueId = crypto.randomBytes(6).toString("hex");
    cb(null, `media_${req.user.id}_${Date.now()}_${uniqueId}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype) || file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are supported"));
    }
  }
});

const router = express.Router();

router.use(authenticateToken);

router.post("/upload", (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || "Media upload failed" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "No image file provided" });
    }

    const mediaUrl = `/uploads/${req.file.filename}`;
    res.status(201).json({
      mediaUrl,
      mediaType: "image",
      filename: req.file.filename,
      size: req.file.size
    });
  });
});

router.post("/upload-base64", (req, res) => {
  const { data, mimeType } = req.body || {};
  if (!data || typeof data !== "string") {
    return res.status(400).json({ error: "Base64 image data is required" });
  }

  const base64Body = data.includes(",") ? data.split(",")[1] : data;
  const buffer = Buffer.from(base64Body, "base64");
  if (!buffer.length || buffer.length > 10 * 1024 * 1024) {
    return res.status(400).json({ error: "Invalid image size" });
  }

  const ext = getExtensionFromMime(mimeType || "image/jpeg");
  const filename = `media_${req.user.id}_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`;
  const fullPath = path.join(UPLOADS_DIR, filename);

  fs.writeFileSync(fullPath, buffer);

  res.status(201).json({
    mediaUrl: `/uploads/${filename}`,
    mediaType: "image",
    filename,
    size: buffer.length
  });
});

export default router;
