export type Role = "user" | "assistant" | "system";

export type Reaction = "up" | "down";

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: number;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  fileName?: string | null;
  reaction?: Reaction | null;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  fileName?: string | null;
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  fileName?: string | null;
  messageCount: number;
  lastMessage?: string;
}

export interface RecentFile {
  id: string;
  name: string;
  type: "pdf" | "image";
  size: number;
  uploadedAt: number;
}

export interface HealthInfo {
  status: string;
  pdf_support?: boolean;
  text_model?: string;
  vision_model?: string;
}

export type ModelId = "openai/gpt-oss-120b" | "qwen/qwen3.8-27b";
export interface ModelConfig {
  id: ModelId;
  name: string;
  description: string;
  contextWindow: string;
}
