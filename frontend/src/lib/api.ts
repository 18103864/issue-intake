import type {
  ApiError,
  CreateIssueInput,
  Issue,
  ListFilters,
  UpdateIssueInput,
} from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api";

export class ApiRequestError extends Error {
  status: number;
  body: ApiError;
  constructor(status: number, body: ApiError) {
    super(body.error ?? `HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let body: ApiError;
    try {
      body = (await res.json()) as ApiError;
    } catch {
      body = { error: "UnknownError", message: res.statusText };
    }
    throw new ApiRequestError(res.status, body);
  }
  return (await res.json()) as T;
}

export function listIssues(filters: ListFilters): Promise<Issue[]> {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.priority) params.set("priority", filters.priority);
  const qs = params.toString();
  return request<Issue[]>(`/issues${qs ? `?${qs}` : ""}`);
}

export function getIssue(id: string): Promise<Issue> {
  return request<Issue>(`/issues/${id}`);
}

export function createIssue(data: CreateIssueInput): Promise<Issue> {
  return request<Issue>("/issues", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateIssue(id: string, data: UpdateIssueInput): Promise<Issue> {
  return request<Issue>(`/issues/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}
