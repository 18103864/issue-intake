"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, Loader2 } from "lucide-react";

import {
  ApiRequestError,
  createIssue,
  listIssues,
  updateIssue,
} from "@/lib/api";
import {
  PRIORITIES,
  STATUSES,
  type Issue,
  type ListFilters,
  type Priority,
  type Status,
} from "@/lib/types";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const PRIORITY_BADGE: Record<Priority, string> = {
  CRITICAL: "bg-red-500/15 text-red-400 border-red-500/30",
  HIGH: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  MEDIUM: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  LOW: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
};

const STATUS_BADGE = "bg-zinc-800 text-zinc-300 border-zinc-700";
const ESCALATED_BADGE = "bg-red-500/15 text-red-400 border-red-500/30";

const ALL = "__all__";
const SURFACE =
  "bg-zinc-900 border border-zinc-800 rounded-lg";
const INPUT_CLS =
  "h-9 bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-1 focus-visible:ring-zinc-600 focus-visible:ring-offset-0";
const SELECT_TRIGGER_CLS =
  "h-9 bg-zinc-950 border-zinc-800 text-zinc-100 focus:ring-1 focus:ring-zinc-600 focus:ring-offset-0";

type FormState = {
  title: string;
  description: string;
  priority: Priority;
  category: string;
  status: Status;
};

const EMPTY_FORM: FormState = {
  title: "",
  description: "",
  priority: "MEDIUM",
  category: "",
  status: "OPEN",
};

function useDebounced<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

const RTF = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function relativeTime(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diffMs);
  const min = 60_000;
  const hour = 60 * min;
  const day = 24 * hour;
  if (abs < hour) return RTF.format(Math.round(diffMs / min), "minute");
  if (abs < day) return RTF.format(Math.round(diffMs / hour), "hour");
  return RTF.format(Math.round(diffMs / day), "day");
}

export default function HomePage() {
  const qc = useQueryClient();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formOpen, setFormOpen] = useState(true);

  const [filterStatus, setFilterStatus] = useState<Status | "">("");
  const [filterPriority, setFilterPriority] = useState<Priority | "">("");
  const [filterCategoryRaw, setFilterCategoryRaw] = useState("");
  const filterCategory = useDebounced(filterCategoryRaw, 300);

  const filters: ListFilters = useMemo(
    () => ({
      status: filterStatus || undefined,
      priority: filterPriority || undefined,
      category: filterCategory.trim() || undefined,
    }),
    [filterStatus, filterPriority, filterCategory],
  );

  const activeFilterCount =
    (filters.status ? 1 : 0) +
    (filters.priority ? 1 : 0) +
    (filters.category ? 1 : 0);

  const issuesQuery = useQuery({
    queryKey: ["issues", filters],
    queryFn: () => listIssues(filters),
  });

  const createMutation = useMutation({
    mutationFn: createIssue,
    onSuccess: () => {
      toast.success("Issue created");
      setForm(EMPTY_FORM);
      setFieldErrors({});
      qc.invalidateQueries({ queryKey: ["issues"] });
    },
    onError: (err) => {
      if (err instanceof ApiRequestError && err.body.error === "ValidationError") {
        const next: Record<string, string> = {};
        const details = (err.body as { details: Array<{ path: string; message: string }> })
          .details;
        for (const d of details) next[d.path || "_"] = d.message;
        setFieldErrors(next);
        toast.error("Please fix the highlighted fields");
      } else {
        toast.error(err instanceof Error ? err.message : "Failed to create issue");
      }
    },
  });

  const [selected, setSelected] = useState<Issue | null>(null);

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Status }) =>
      updateIssue(id, { status }),
    onSuccess: (updated) => {
      toast.success("Status updated");
      setSelected(updated);
      qc.invalidateQueries({ queryKey: ["issues"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to update issue");
    },
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    createMutation.mutate({
      title: form.title,
      description: form.description,
      priority: form.priority,
      category: form.category,
      status: form.status,
    });
  }

  function clearFilters() {
    setFilterStatus("");
    setFilterPriority("");
    setFilterCategoryRaw("");
  }

  const issues = issuesQuery.data ?? [];
  const hasFilters = activeFilterCount > 0;

  return (
    <div className="flex flex-col flex-1 min-h-screen">
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 h-14 flex items-center gap-3">
          <span className="text-sm font-medium tracking-tight">Issue Intake</span>
          <span className="hidden sm:inline text-xs text-zinc-500">
            Support triage with AI assist
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 lg:px-8 py-6 lg:py-8">
        <div className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
          <aside className="lg:sticky lg:top-20 lg:self-start space-y-4">
            <div className={SURFACE}>
              <button
                type="button"
                onClick={() => setFormOpen((v) => !v)}
                className="w-full flex items-center justify-between p-5 lg:cursor-default lg:pointer-events-none"
                aria-expanded={formOpen}
              >
                <div className="text-left">
                  <h2 className="text-sm font-medium tracking-tight">New Issue</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Submit a ticket and get an AI summary
                  </p>
                </div>
                <ChevronDown
                  className={`size-4 text-zinc-500 lg:hidden transition-transform ${
                    formOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {(formOpen || true) && (
                <form
                  onSubmit={onSubmit}
                  className={`px-5 pb-5 space-y-3 ${
                    formOpen ? "block" : "hidden lg:block"
                  }`}
                >
                  <div className="space-y-1">
                    <Label htmlFor="title" className="text-xs text-zinc-400">
                      Title
                    </Label>
                    <Input
                      id="title"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="Short summary of the issue"
                      className={INPUT_CLS}
                    />
                    {fieldErrors.title && (
                      <p className="text-xs text-red-400">{fieldErrors.title}</p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="description" className="text-xs text-zinc-400">
                      Description
                    </Label>
                    <Textarea
                      id="description"
                      rows={4}
                      value={form.description}
                      onChange={(e) =>
                        setForm({ ...form, description: e.target.value })
                      }
                      placeholder="What's happening? When did it start? Who's affected?"
                      className="bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-1 focus-visible:ring-zinc-600 focus-visible:ring-offset-0 resize-y"
                    />
                    {fieldErrors.description && (
                      <p className="text-xs text-red-400">
                        {fieldErrors.description}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-zinc-400">Priority</Label>
                      <Select
                        value={form.priority}
                        onValueChange={(v) =>
                          setForm({ ...form, priority: v as Priority })
                        }
                      >
                        <SelectTrigger className={SELECT_TRIGGER_CLS}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PRIORITIES.map((p) => (
                            <SelectItem key={p} value={p}>
                              {p}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {fieldErrors.priority && (
                        <p className="text-xs text-red-400">{fieldErrors.priority}</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-zinc-400">Status</Label>
                      <Select
                        value={form.status}
                        onValueChange={(v) =>
                          setForm({ ...form, status: v as Status })
                        }
                      >
                        <SelectTrigger className={SELECT_TRIGGER_CLS}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((s) => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="category" className="text-xs text-zinc-400">
                      Category
                    </Label>
                    <Input
                      id="category"
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value })
                      }
                      placeholder="auth, billing, ui..."
                      className={INPUT_CLS}
                    />
                    {fieldErrors.category && (
                      <p className="text-xs text-red-400">{fieldErrors.category}</p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    disabled={createMutation.isPending}
                    className="w-full lg:w-auto bg-white text-black hover:bg-zinc-200 transition-colors duration-150 h-9 font-medium"
                  >
                    {createMutation.isPending ? (
                      <>
                        <Loader2 className="size-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      "Create issue"
                    )}
                  </Button>
                </form>
              )}
            </div>
          </aside>

          <section className="space-y-4 min-w-0">
            <div className={`${SURFACE} p-3 sticky top-14 z-20 backdrop-blur bg-zinc-900/95`}>
              <div className="flex items-center gap-3">
                <div className="flex-1 overflow-x-auto scrollbar-fade-mask">
                  <div className="flex items-center gap-2 min-w-max pr-8">
                    <Select
                      value={filterStatus || null}
                      onValueChange={(v) =>
                        setFilterStatus(!v || (v as string) === ALL ? "" : (v as Status))
                      }
                    >
                      <SelectTrigger className={`${SELECT_TRIGGER_CLS} w-[150px]`}>
                        <SelectValue placeholder="All statuses" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL}>All statuses</SelectItem>
                        {STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={filterPriority || null}
                      onValueChange={(v) =>
                        setFilterPriority(!v || (v as string) === ALL ? "" : (v as Priority))
                      }
                    >
                      <SelectTrigger className={`${SELECT_TRIGGER_CLS} w-[150px]`}>
                        <SelectValue placeholder="All priorities" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL}>All priorities</SelectItem>
                        {PRIORITIES.map((p) => (
                          <SelectItem key={p} value={p}>
                            {p}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      value={filterCategoryRaw}
                      onChange={(e) => setFilterCategoryRaw(e.target.value)}
                      placeholder="Category"
                      className={`${INPUT_CLS} w-[160px]`}
                    />
                  </div>
                </div>
                {hasFilters && (
                  <Badge className="bg-zinc-800 text-zinc-300 border-zinc-700 hidden sm:inline-flex shrink-0">
                    {activeFilterCount} filter{activeFilterCount === 1 ? "" : "s"} active
                  </Badge>
                )}
                <Button
                  variant="ghost"
                  onClick={clearFilters}
                  disabled={!hasFilters}
                  className="h-9 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 shrink-0"
                >
                  Clear
                </Button>
              </div>
            </div>

            {issuesQuery.isLoading && (
              <div className="grid gap-3 grid-cols-1">
                {[0, 1, 2].map((i) => (
                  <div key={i} className={`${SURFACE} p-4 space-y-3`}>
                    <div className="flex items-center justify-between">
                      <Skeleton className="h-4 w-3/5 bg-zinc-800" />
                      <Skeleton className="h-5 w-16 bg-zinc-800 rounded-full" />
                    </div>
                    <div className="flex gap-2">
                      <Skeleton className="h-5 w-20 bg-zinc-800 rounded-full" />
                      <Skeleton className="h-4 w-24 bg-zinc-800" />
                    </div>
                    <Skeleton className="h-px w-full bg-zinc-800" />
                    <Skeleton className="h-3 w-full bg-zinc-800" />
                    <Skeleton className="h-3 w-4/5 bg-zinc-800" />
                  </div>
                ))}
              </div>
            )}

            {issuesQuery.isError && (
              <div className={`${SURFACE} p-5 text-sm text-red-400`}>
                Failed to load issues:{" "}
                {issuesQuery.error instanceof Error
                  ? issuesQuery.error.message
                  : "Unknown error"}
              </div>
            )}

            {!issuesQuery.isLoading && !issuesQuery.isError && issues.length === 0 && (
              <div className={`${SURFACE} p-10 text-center`}>
                <p className="text-sm text-zinc-500">
                  {hasFilters
                    ? "No issues match your filters."
                    : "No issues yet. Submit one above to get started."}
                </p>
                {hasFilters && (
                  <button
                    onClick={clearFilters}
                    className="mt-2 text-xs text-zinc-300 hover:text-white underline underline-offset-4"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}

            <div className="grid gap-3 grid-cols-1">
              {issues.map((issue) => (
                <article
                  key={issue.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(issue)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(issue);
                    }
                  }}
                  className={`${SURFACE} p-4 cursor-pointer transition-colors duration-150 hover:border-zinc-700 focus:outline-none focus-visible:ring-1 focus-visible:ring-zinc-600`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-medium tracking-tight line-clamp-1 min-w-0">
                      {issue.title}
                    </h3>
                    <Badge
                      className={`${PRIORITY_BADGE[issue.priority]} text-[10px] px-2 py-0.5 font-medium tracking-wide shrink-0`}
                    >
                      {issue.priority}
                    </Badge>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <Badge
                      className={`${STATUS_BADGE} text-[10px] px-2 py-0.5 font-medium tracking-wide`}
                    >
                      {issue.status}
                    </Badge>
                    <span className="text-zinc-500">{issue.category}</span>
                    {issue.escalated && (
                      <Badge
                        className={`${ESCALATED_BADGE} text-[10px] px-2 py-0.5 font-medium tracking-wide inline-flex items-center gap-1.5`}
                      >
                        <span className="size-1.5 rounded-full bg-red-400" />
                        Escalated
                      </Badge>
                    )}
                  </div>

                  <div className="my-3 border-t border-zinc-800" />

                  {issue.summary && (
                    <p className="text-sm text-zinc-300 line-clamp-2">
                      {issue.summary}
                    </p>
                  )}
                  {issue.nextAction && (
                    <p className="mt-2 text-xs text-zinc-400 line-clamp-1">
                      → {issue.nextAction}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-600">
                    <span>
                      {issue.aiSource
                        ? `via ${issue.aiSource === "claude" ? "Claude" : "rules"}`
                        : ""}
                    </span>
                    <span>{relativeTime(issue.createdAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-lg bg-zinc-900 border-zinc-800 text-zinc-100">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="text-base font-medium tracking-tight">
                  {selected.title}
                </DialogTitle>
                <DialogDescription className="text-xs text-zinc-500">
                  Created {new Date(selected.createdAt).toLocaleString()}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5 text-sm">
                <p className="text-zinc-300 whitespace-pre-wrap">
                  {selected.description}
                </p>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                  <div>
                    <dt className="text-zinc-500">Priority</dt>
                    <dd className="mt-1">
                      <Badge
                        className={`${PRIORITY_BADGE[selected.priority]} text-[10px] px-2 py-0.5 font-medium tracking-wide`}
                      >
                        {selected.priority}
                      </Badge>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Status</dt>
                    <dd className="mt-1">
                      <Badge
                        className={`${STATUS_BADGE} text-[10px] px-2 py-0.5 font-medium tracking-wide`}
                      >
                        {selected.status}
                      </Badge>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Category</dt>
                    <dd className="mt-1 text-sm text-zinc-200">{selected.category}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Escalated</dt>
                    <dd className="mt-1">
                      {selected.escalated ? (
                        <Badge
                          className={`${ESCALATED_BADGE} text-[10px] px-2 py-0.5 font-medium tracking-wide inline-flex items-center gap-1.5`}
                        >
                          <span className="size-1.5 rounded-full bg-red-400" />
                          Yes
                        </Badge>
                      ) : (
                        <span className="text-sm text-zinc-200">No</span>
                      )}
                    </dd>
                  </div>
                </dl>

                {(selected.summary || selected.nextAction) && (
                  <div className="border-t border-zinc-800 pt-4 space-y-3">
                    {selected.summary && (
                      <div>
                        <p className="text-xs text-zinc-500">AI summary</p>
                        <p className="mt-1 text-sm text-zinc-200">{selected.summary}</p>
                      </div>
                    )}
                    {selected.nextAction && (
                      <div>
                        <p className="text-xs text-zinc-500">Suggested next action</p>
                        <p className="mt-1 text-sm text-zinc-200">
                          → {selected.nextAction}
                        </p>
                        {selected.aiSource && (
                          <p className="mt-1 text-[11px] text-zinc-600">
                            via {selected.aiSource === "claude" ? "Claude" : "rules"}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="border-t border-zinc-800 pt-4 space-y-1">
                  <Label className="text-xs text-zinc-400">Update status</Label>
                  <Select
                    value={selected.status}
                    onValueChange={(v) =>
                      updateMutation.mutate({ id: selected.id, status: v as Status })
                    }
                  >
                    <SelectTrigger className={`${SELECT_TRIGGER_CLS} w-full sm:w-[220px]`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
