import { db } from "../db.js";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

function resolveAndroidChannelId(soundEnabled, vibrationEnabled) {
  if (soundEnabled && vibrationEnabled) return "chat-messages";
  if (!soundEnabled && vibrationEnabled) return "chat-messages-silent";
  if (soundEnabled && !vibrationEnabled) return "chat-messages-quiet";
  return "chat-messages-muted";
}

function formatNotificationBody(text, mediaType, previewEnabled) {
  if (!previewEnabled) {
    return "New message received";
  }
  const cleanText = String(text || "").trim();
  if (mediaType === "image") {
    return cleanText ? `📷 ${cleanText}` : "📷 Sent a photo";
  }
  return cleanText || "New message received";
}

export async function sendPushNotification(recipientId, senderUser, text, conversationId, mediaType = null) {
  try {
    const recipient = db.prepare(`
      SELECT u.id, u.name, u.push_token,
             COALESCE(s.notifications_enabled, 1) AS notifications_enabled,
             COALESCE(s.sound_enabled, 1) AS sound_enabled,
             COALESCE(s.vibration_enabled, 1) AS vibration_enabled,
             COALESCE(s.preview_enabled, 1) AS preview_enabled
      FROM users u
      LEFT JOIN user_settings s ON s.user_id = u.id
      WHERE u.id = ?
    `).get(recipientId);

    if (!recipient || !recipient.push_token) {
      return { sent: false, reason: "No push token registered" };
    }

    if (!recipient.notifications_enabled) {
      return { sent: false, reason: "Notifications disabled by user" };
    }

    const chatMeta = db.prepare(`
      SELECT is_muted FROM user_chat_meta
      WHERE user_id = ? AND conversation_id = ?
    `).get(recipientId, conversationId);

    if (chatMeta && chatMeta.is_muted) {
      return { sent: false, reason: "Conversation muted by user" };
    }

    const token = recipient.push_token.trim();
    if (!token.startsWith("ExponentPushToken[") && !token.startsWith("ExpoPushToken[")) {
      return { sent: false, reason: "Invalid push token format" };
    }

    const soundEnabled = Boolean(recipient.sound_enabled);
    const vibrationEnabled = Boolean(recipient.vibration_enabled);
    const bodyPreview = formatNotificationBody(text, mediaType, Boolean(recipient.preview_enabled));
    const channelId = resolveAndroidChannelId(soundEnabled, vibrationEnabled);

    const payload = {
      to: token,
      sound: soundEnabled ? "default" : null,
      title: senderUser.name,
      body: bodyPreview,
      data: {
        conversationId,
        senderId: senderUser.id,
        senderName: senderUser.name
      },
      channelId,
      priority: "high"
    };

    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (result.data && result.data.status === "error") {
      if (result.data.details && result.data.details.error === "DeviceNotRegistered") {
        db.prepare("UPDATE users SET push_token = NULL WHERE id = ?").run(recipientId);
      }
      return { sent: false, error: result.data.message };
    }

    return { sent: true, result };
  } catch (error) {
    return { sent: false, error: error.message };
  }
}
