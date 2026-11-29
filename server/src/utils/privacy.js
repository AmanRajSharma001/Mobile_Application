import { db } from "../db.js";

export function getUserSettings(userId) {
  const row = db.prepare(`
    SELECT dark_mode, notifications_enabled, sound_enabled, vibration_enabled, preview_enabled,
           last_seen_visibility, online_visibility, read_receipts_enabled
    FROM user_settings WHERE user_id = ?
  `).get(userId);

  return {
    dark_mode: row?.dark_mode ?? 0,
    notifications_enabled: row?.notifications_enabled ?? 1,
    sound_enabled: row?.sound_enabled ?? 1,
    vibration_enabled: row?.vibration_enabled ?? 1,
    preview_enabled: row?.preview_enabled ?? 1,
    last_seen_visibility: row?.last_seen_visibility || "everyone",
    online_visibility: row?.online_visibility ?? 1,
    read_receipts_enabled: row?.read_receipts_enabled ?? 1
  };
}

export function hasConversationBetween(userAId, userBId) {
  if (!userAId || !userBId) return false;
  const p1 = Math.min(Number(userAId), Number(userBId));
  const p2 = Math.max(Number(userAId), Number(userBId));
  const row = db.prepare(`
    SELECT 1 FROM conversations
    WHERE participant1_id = ? AND participant2_id = ?
  `).get(p1, p2);
  return Boolean(row);
}

export function applyVisibilityMask(partner, settings, viewerId = null) {
  let showLastSeen = true;
  if (settings.last_seen_visibility === "nobody") {
    showLastSeen = false;
  } else if (settings.last_seen_visibility === "contacts") {
    showLastSeen = viewerId ? hasConversationBetween(partner.id, viewerId) : false;
  }

  const showOnline = Boolean(settings.online_visibility) && showLastSeen;
  const isOnline = showOnline ? Boolean(partner.online) : false;
  let lastSeen = partner.last_seen || "Offline";

  if (!showLastSeen) {
    lastSeen = "Last seen hidden";
  } else if (!showOnline && !isOnline && lastSeen === "Online") {
    lastSeen = "Recently";
  }

  return { isOnline, lastSeen };
}

export function maskMessageForViewer(msg, viewerId, partnerSettings) {
  if (
    !partnerSettings.read_receipts_enabled &&
    Number(msg.sender_id) === Number(viewerId) &&
    msg.status === "read"
  ) {
    return { ...msg, status: "delivered" };
  }
  return msg;
}
