export type MessageState = "sent" | "received" | "read";
export type SenderSide = "mesa" | "computer";
export type AuditAction = "created" | "updated" | "activated" | "deactivated";
export type ClientKind = "browser" | "windows-notifier";

export type Computer = {
  id: string;
  ipAddress: string;
  alias: string;
  sector: string;
  active: boolean;
  created: string;
  updated: string;
};

export type ComputerAuditEvent = {
  id: string;
  computerId: string;
  action: AuditAction;
  changedFields: Record<string, { from: unknown; to: unknown }>;
  snapshot: Partial<Computer>;
  created: string;
};

export type ReceiverSession = {
  id: string;
  computerId: string;
  ipAddress: string;
  kind: ClientKind;
  lastSeen: string;
  created: string;
};

export type LocalMessage = {
  id: string;
  computerId: string;
  senderSide: SenderSide;
  text: string;
  state: MessageState;
  created: string;
  updated: string;
};

export type ComputerWithPresence = Computer & {
  online: boolean;
  notifierOnline: boolean;
  lastSeen: string | null;
};

export type AppSnapshot = {
  computers: ComputerWithPresence[];
  messages: LocalMessage[];
  audits: ComputerAuditEvent[];
};
