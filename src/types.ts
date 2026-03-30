/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type MessageStatus = 'sent' | 'delivered' | 'read';

export interface User {
  id: string;
  username: string;
  avatar?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  timestamp: string;
  status: MessageStatus;
  encrypted: boolean;
}

export interface Conversation {
  id: string;
  name?: string;
  isGroup: boolean;
  participants: string[]; // User IDs
  lastMessage?: Message;
}
