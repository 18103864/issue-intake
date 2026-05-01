import type { Issue } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { CreateIssueInput, ListIssueQuery, UpdateIssueInput } from '../lib/validation';
import { generateInsights } from './ai';

const ESCALATION_WINDOW_MS = 24 * 60 * 60 * 1000;

export type IssueWithEscalation = Issue & { escalated: boolean };

function withEscalation(issue: Issue): IssueWithEscalation {
  const isHighPriority = issue.priority === 'HIGH' || issue.priority === 'CRITICAL';
  const isActive = issue.status === 'OPEN' || issue.status === 'IN_PROGRESS';
  const isStale = Date.now() - issue.createdAt.getTime() > ESCALATION_WINDOW_MS;
  return { ...issue, escalated: isHighPriority && isActive && isStale };
}

export async function createIssue(data: CreateIssueInput): Promise<IssueWithEscalation> {
  const insights = await generateInsights(data.description, data.priority, data.category);
  const issue = await prisma.issue.create({
    data: {
      title: data.title,
      description: data.description,
      priority: data.priority,
      category: data.category,
      status: data.status,
      summary: insights.summary,
      nextAction: insights.nextAction,
      aiSource: insights.source,
    },
  });
  return withEscalation(issue);
}

export async function listIssues(filters: ListIssueQuery): Promise<IssueWithEscalation[]> {
  const issues = await prisma.issue.findMany({
    where: {
      status: filters.status,
      category: filters.category,
      priority: filters.priority,
    },
    orderBy: { createdAt: 'desc' },
  });
  return issues.map(withEscalation);
}

export async function getIssue(id: string): Promise<IssueWithEscalation | null> {
  const issue = await prisma.issue.findUnique({ where: { id } });
  return issue ? withEscalation(issue) : null;
}

export async function updateIssue(
  id: string,
  data: UpdateIssueInput,
): Promise<IssueWithEscalation | null> {
  const existing = await prisma.issue.findUnique({ where: { id } });
  if (!existing) return null;
  const updated = await prisma.issue.update({ where: { id }, data });
  return withEscalation(updated);
}
