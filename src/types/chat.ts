/**
 * TypeScript types for CampusAssist.
 * Types help catch mistakes early by describing the exact shape of our data.
 */

export type MessageSender = "user" | "assistant";

export type FeedbackRating = "up" | "down" | null;

export type TopicIconName =
  | "graduation"
  | "briefcase"
  | "clipboard"
  | "wallet"
  | "heart"
  | "building";

export interface SourceReference {
  /** Short heading or question title from the knowledge base */
  title: string;
  /** Short snippet from the verified FAQ entry */
  excerpt: string;
  /** Optional official URL found inside the knowledge base entry */
  url?: string;
}

export interface ChatMessage {
  /** Unique ID so React can keep track of each message bubble */
  id: string;
  /** Who sent the message: the student ("user") or the bot ("assistant") */
  sender: MessageSender;
  /** The text shown inside the chat bubble */
  text: string;
  /** Formatted time string (for example, "10:30 AM") */
  timestamp: string;
  /** Optional category tag shown on assistant replies */
  topicLabel?: string;
  /** Verified knowledge-base source references used for this answer */
  sources?: SourceReference[];
  /** Student feedback rating on an AI reply */
  feedback?: FeedbackRating;
  /** Marks a friendly error message so it is styled clearly and excluded from AI history */
  isError?: boolean;
  /** Original prompt saved on error bubbles so the student can click Retry */
  retryPrompt?: string;
}

export interface ChatSession {
  /** Unique ID for the saved conversation */
  id: string;
  /** Short title shown in the Recent Chats sidebar */
  title: string;
  /** Formatted date/time of the last update */
  updatedAt: string;
  /** Messages inside this conversation */
  messages: ChatMessage[];
}

export interface SuggestedTopic {
  /** Short unique key for the topic */
  id: string;
  /** Button label shown to the user (e.g., "Admissions") */
  label: string;
  /** Short subtitle shown on the welcome screen card */
  description: string;
  /** Question sent when the user clicks the button */
  question: string;
  /** Which icon to display next to the topic */
  iconName: TopicIconName;
}

/**
 * Simple conversation turn format sent from the browser to /api/chat.
 */
export interface ChatHistoryItem {
  role: "user" | "model";
  text: string;
}

export interface ChatApiResponse {
  reply?: string;
  sources?: SourceReference[];
  knowledgeBaseLoaded?: boolean;
  error?: string;
}
