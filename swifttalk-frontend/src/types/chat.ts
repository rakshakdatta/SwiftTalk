export interface User {
  id: number;
  username: string;
  hasProfileImage: boolean;
  email: string;
  bio: string | null;
}

export interface Message {
  id?: number;
  clientId?: string;
  senderId: number;
  receiverId: number;
  content: string;
  timestamp: string;
  read?: boolean;
  failed?: boolean;
}

export interface Conversation {
  partnerId: number;
  lastMessage: Message;
  unread: number;
}

export interface FileMeta {
  fileName: string;
  mimeType: string;
  size: number;
}

export interface CallEntry {
  id: number;
  partnerId: number;
  outgoing: boolean;
  video: boolean;
  answered: boolean;
  declined: boolean;
  durationInSeconds: number;
  timestamp: string;
}
