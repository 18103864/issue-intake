export type Priority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type Status = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
export const STATUSES: Status[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];

export type Issue = {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  category: string;
  status: Status;
  summary: string | null;
  nextAction: string | null;
  aiSource: "claude" | "rules" | null;
  escalated: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateIssueInput = {
  title: string;
  description: string;
  priority: Priority;
  category: string;
  status?: Status;
};

export type UpdateIssueInput = Partial<CreateIssueInput>;

export type ListFilters = {
  status?: Status;
  category?: string;
  priority?: Priority;
};

export type ApiValidationError = {
  error: "ValidationError";
  details: Array<{ path: string; message: string; code: string }>;
};

export type ApiNotFound = { error: "NotFound"; message: string };

export type ApiError = ApiValidationError | ApiNotFound | { error: string; message?: string };
