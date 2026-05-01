import Anthropic from '@anthropic-ai/sdk';

export type AIInsights = {
  summary: string;
  nextAction: string;
  source: 'claude' | 'rules';
};

type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

const CLAUDE_TIMEOUT_MS = 5000;
const CLAUDE_MODEL = 'claude-haiku-4-5';

const SYSTEM_PROMPT =
  'You generate concise issue summaries and next actions for a support team. ' +
  'Respond ONLY with JSON: { summary: string (max 200 chars), nextAction: string (max 200 chars) }.';

const KEYWORD_RULES: Array<{ pattern: RegExp; action: string }> = [
  {
    pattern: /login|auth|password/,
    action: 'Check authentication service and recent auth-related deploys.',
  },
  {
    pattern: /payment|billing|charge/,
    action: 'Review payment gateway logs and recent transactions.',
  },
  {
    pattern: /slow|timeout|performance/,
    action: 'Investigate performance metrics and recent infrastructure changes.',
  },
  {
    pattern: /crash|error|broken/,
    action: 'Reproduce locally and check error logs for stack traces.',
  },
  {
    pattern: /data|missing|lost/,
    action: 'Verify database integrity and recent migrations.',
  },
];

const PRIORITY_DEFAULTS: Record<Priority, string> = {
  CRITICAL: 'Escalate to on-call engineer immediately.',
  HIGH: 'Assign to a senior team member within 4 hours.',
  MEDIUM: 'Triage and assign within one business day.',
  LOW: 'Add to backlog and review in next planning cycle.',
};

function truncate(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max);
}

function ruleSummary(description: string): string {
  const trimmed = description.trim();
  const sentenceMatch = trimmed.match(/^[^.!?]*[.!?]/);
  if (sentenceMatch) {
    return truncate(sentenceMatch[0].trim(), 200);
  }
  if (trimmed.length <= 150) return trimmed;
  return trimmed.slice(0, 150) + '...';
}

function ruleNextAction(description: string, priority: Priority): string {
  const lower = description.toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(lower)) return rule.action;
  }
  return PRIORITY_DEFAULTS[priority];
}

export function generateWithRules(
  description: string,
  priority: Priority,
  _category: string,
): AIInsights {
  return {
    summary: ruleSummary(description),
    nextAction: ruleNextAction(description, priority),
    source: 'rules',
  };
}

export async function generateWithClaude(
  description: string,
  priority: Priority,
  category: string,
): Promise<AIInsights> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CLAUDE_TIMEOUT_MS);

  try {
    const message = await client.messages.create(
      {
        model: CLAUDE_MODEL,
        max_tokens: 300,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: `Priority: ${priority}\nCategory: ${category}\nDescription: ${description}`,
          },
        ],
      },
      { signal: controller.signal },
    );

    const textBlock = message.content.find((b) => b.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      throw new Error('Claude returned no text content');
    }

    const jsonMatch = textBlock.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Claude response did not contain JSON');

    const parsed = JSON.parse(jsonMatch[0]) as { summary?: unknown; nextAction?: unknown };
    if (typeof parsed.summary !== 'string' || typeof parsed.nextAction !== 'string') {
      throw new Error('Claude JSON missing required fields');
    }

    return {
      summary: truncate(parsed.summary, 200),
      nextAction: truncate(parsed.nextAction, 200),
      source: 'claude',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateInsights(
  description: string,
  priority: Priority,
  category: string,
): Promise<AIInsights> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return generateWithRules(description, priority, category);
  }

  try {
    return await generateWithClaude(description, priority, category);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(`[ai] Claude failed, falling back to rules: ${reason}`);
    return generateWithRules(description, priority, category);
  }
}
