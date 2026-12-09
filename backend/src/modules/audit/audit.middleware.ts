import type { Request, Response, NextFunction } from 'express';
import { recordRequestAudit } from './audit.service.js';

/**
 * Middleware that records an append-only AuditLog entry after a successful
 * PHI endpoint response completes.
 */
export function auditPhiAccess(
  action: string,
  resourceType: string,
  getResourceId?: (req: Request) => string | null
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        void recordRequestAudit(req, {
          action,
          resourceType,
          resourceId: getResourceId ? getResourceId(req) : null,
          metadata: {
            method: req.method,
            path: req.originalUrl,
            statusCode: res.statusCode,
          },
        });
      }
    });

    next();
  };
}
