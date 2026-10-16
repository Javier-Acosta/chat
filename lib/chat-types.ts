export type ChatUser = {
  id: string;
  email: string;
  name: string;
  active: boolean;
  admin: boolean;
};

export type ChatConversation = {
  id: string;
  type: "direct";
  otherUser: ChatUser;
  lastMessageAt: string | null;
  lastReadAt: string | null;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  created: string;
  read: boolean;
};

export type ChatInvitation = {
  id: string;
  email: string;
  expiresAt: string;
  status: "pending" | "revoked" | "used" | "expired";
  created: string;
};

export type ChatAppSettings = {
  displayName: string;
};
