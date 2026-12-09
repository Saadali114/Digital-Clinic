import { z } from 'zod';

export const aiChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2000),
});

export const aiChatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, 'Please describe your symptoms or health question (at least 2 characters).')
    .max(2000, 'Message cannot exceed 2000 characters.'),
  history: z.array(aiChatMessageSchema).max(12).default([]),
});

export type AiChatRequestInput = z.infer<typeof aiChatRequestSchema>;
