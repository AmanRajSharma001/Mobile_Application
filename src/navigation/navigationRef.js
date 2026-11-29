import { createNavigationContainerRef } from "@react-navigation/native";

export const navigationRef = createNavigationContainerRef();

let pendingNavigation = null;

export function navigate(name, params) {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name, params);
  } else {
    pendingNavigation = { name, params };
  }
}

export function queueChatDeepLink(data) {
  if (!data?.conversationId) return;
  const params = {
    chatId: Number(data.conversationId),
    partnerId: data.senderId ? Number(data.senderId) : undefined,
    name: data.senderName || "Chat",
  };
  if (navigationRef.isReady()) {
    navigationRef.navigate("IndividualChat", params);
    pendingNavigation = null;
  } else {
    pendingNavigation = { name: "IndividualChat", params };
  }
}

export function flushPendingNavigation() {
  if (pendingNavigation && navigationRef.isReady()) {
    const target = pendingNavigation;
    pendingNavigation = null;
    navigationRef.navigate(target.name, target.params);
    return true;
  }
  return false;
}
