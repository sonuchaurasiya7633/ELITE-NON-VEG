import type { Request } from 'express';
import { AuditLogModel } from '../database/models/index.js';

export async function recordAudit(params: {
  req?: Request;
  action: string;
  module: string;
  entityId?: string;
  previousValue?: unknown;
  updatedValue?: unknown;
}): Promise<void> {
  try {
    await AuditLogModel.create({
      userId: params.req?.user?.id,
      userName: params.req?.user?.name || 'System',
      userRole: params.req?.user?.roleCode || 'SYSTEM',
      action: params.action,
      module: params.module,
      entityId: params.entityId,
      previousValue: params.previousValue,
      updatedValue: params.updatedValue,
      requestId: params.req?.requestId,
      ipAddress: params.req?.ip,
      userAgent: params.req?.headers['user-agent'],
    });
  } catch (err) {
    console.error('[AUDIT] Failed to record audit log:', err);
  }
}
