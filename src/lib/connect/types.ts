// Shapes every provider returns, so sync and the brief don't care where mail came from.

export type RawMessage = {
  externalId: string;
  url?: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  text: string; // plain-text body (trimmed) or preview
  receivedAt: Date;
  unread: boolean;
  answered?: boolean;
  /** Provider says it's important / flagged / high priority. */
  flagged?: boolean;
  highPriority?: boolean;
  /** Weak signal: the provider's own "important" guess (Gmail's yellow marker). */
  importantHint?: boolean;
  /** Provider already thinks this is bulk (promotions, newsletters, "Other" inbox). */
  bulkHint?: boolean;
  headers: Record<string, string>; // lower-case names
};

export type RawEvent = {
  externalId: string;
  calendar?: string;
  title: string;
  location?: string;
  start: Date;
  end: Date;
  allDay: boolean;
  url?: string;
  joinUrl?: string;
  joinLabel?: string;
};

export type FetchResult = { messages: RawMessage[]; events: RawEvent[]; warnings: string[] };

export type OAuthSecret = { refreshToken: string; accessToken?: string; expiresAt?: number; tenant?: string };
export type ICloudSecret = { appPassword: string };
