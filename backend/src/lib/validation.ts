import { z } from 'zod';

export const prioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
export const statusSchema = z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);

export const createIssueSchema = z.object({
  title: z.string().min(1, 'title is required').max(200, 'title must be at most 200 characters'),
  description: z
    .string()
    .min(1, 'description is required')
    .max(5000, 'description must be at most 5000 characters'),
  priority: prioritySchema,
  category: z
    .string()
    .min(1, 'category is required')
    .max(50, 'category must be at most 50 characters'),
  status: statusSchema.optional().default('OPEN'),
});

export const updateIssueSchema = z
  .object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().min(1).max(5000).optional(),
    priority: prioritySchema.optional(),
    category: z.string().min(1).max(50).optional(),
    status: statusSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const listQuerySchema = z.object({
  status: statusSchema.optional(),
  category: z.string().min(1).max(50).optional(),
  priority: prioritySchema.optional(),
});

export type CreateIssueInput = z.infer<typeof createIssueSchema>;
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;
export type ListIssueQuery = z.infer<typeof listQuerySchema>;
