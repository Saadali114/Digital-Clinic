import type { Request } from 'express';
import type { Prisma, Role } from '@prisma/client';
import { prisma } from '../../config/db.js';

export interface AuditEventInput {
  userId?: string | null;
  userRole?: Role | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export function extractRequestIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function extractUserAgent(req: Request): string | null {
  const ua = req.headers['user-agent'];
  return typeof ua === 'string' ? ua.slice(0, 250) : null;
}

/**
 * Writes an immutable append-only entry to the AuditLog table.
 * Never logs raw passwords, session tokens, or clinical note text.
 */
export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        userRole: input.userRole ?? null,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        metadata: input.metadata,
      },
    });
  } catch (err) {
    // Audit failure should not crash clinical operations, though it is logged for ops review
    console.error('[AuditLog Error]', err instanceof Error ? err.message : err);
  }
}

export async function recordRequestAudit(
  req: Request,
  params: {
    action: string;
    resourceType: string;
    resourceId?: string | null;
    userId?: string | null;
    userRole?: Role | null;
    metadata?: Prisma.InputJsonValue;
  }
): Promise<void> {
  await recordAuditEvent({
    userId: params.userId !== undefined ? params.userId : req.user?.userId ?? null,
    userRole: params.userRole !== undefined ? params.userRole : req.user?.role ?? null,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId ?? null,
    ipAddress: extractRequestIp(req),
    userAgent: extractUserAgent(req),
    metadata: params.metadata,
  });
}
