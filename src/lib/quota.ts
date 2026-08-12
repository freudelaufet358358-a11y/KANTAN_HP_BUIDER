import 'server-only';

import type { SitePlan } from '@prisma/client';

export interface PlanLimits {
  maxSites: number;
  maxPostsPerSite: number;
  maxStorageBytes: number;
  maxUploadBytes: number;
  customDomains: boolean;
}

export const PLAN_LIMITS: Record<SitePlan, PlanLimits> = {
  FREE: {
    maxSites: 1,
    maxPostsPerSite: 100,
    maxStorageBytes: 500 * 1024 * 1024, // 500MB
    maxUploadBytes: 10 * 1024 * 1024, // 10MB per image
    customDomains: false,
  },
  PRO: {
    maxSites: 10,
    maxPostsPerSite: 10_000,
    maxStorageBytes: 10 * 1024 * 1024 * 1024, // 10GB
    maxUploadBytes: 25 * 1024 * 1024,
    customDomains: true,
  },
};

export function limitsFor(plan: SitePlan): PlanLimits {
  return PLAN_LIMITS[plan];
}

export function formatBytes(bytes: number | bigint): string {
  const value = Number(bytes);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export class QuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuotaError';
  }
}
