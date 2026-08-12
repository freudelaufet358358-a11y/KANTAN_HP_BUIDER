import 'server-only';

import { CUSTOM_DOMAINS_ENABLED, serverEnv } from '@/lib/env';

import { disabledProvider, type DomainProvider, type DomainRegistration } from './provider';

/**
 * Cloudflare for SaaS custom hostnames.
 *
 * The visitor's DNS points at our zone with a CNAME; Cloudflare issues and
 * renews the certificate for their domain and forwards the request into the
 * same tunnel that serves every other site.
 */

const API = 'https://api.cloudflare.com/client/v4';

interface CloudflareResponse<T> {
  success: boolean;
  errors: Array<{ code: number; message: string }>;
  result: T;
}

interface CustomHostname {
  id: string;
  hostname: string;
  status: string;
  ssl?: { status?: string; validation_errors?: Array<{ message: string }> };
}

/** Cloudflare reports several intermediate states; only "active" is done. */
function toStatus(hostname: CustomHostname): DomainRegistration {
  const ssl = hostname.ssl?.status;

  if (hostname.status === 'active' && ssl === 'active') {
    return { externalId: hostname.id, status: 'ACTIVE' };
  }

  const failed = ['deleted', 'deactivated'].includes(hostname.status) || ssl === 'validation_timed_out';

  return {
    externalId: hostname.id,
    status: failed ? 'FAILED' : 'PENDING',
    error: hostname.ssl?.validation_errors?.[0]?.message,
  };
}

async function call<T>(
  path: string,
  init: RequestInit = {},
): Promise<CloudflareResponse<T>> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${serverEnv.cloudflareApiToken}`,
      'content-type': 'application/json',
      ...init.headers,
    },
  });

  return (await response.json()) as CloudflareResponse<T>;
}

const cloudflareProvider: DomainProvider = {
  enabled: true,
  name: 'Cloudflare for SaaS',

  async register(hostname) {
    const result = await call<CustomHostname>(
      `/zones/${serverEnv.cloudflareZoneId}/custom_hostnames`,
      {
        method: 'POST',
        body: JSON.stringify({
          hostname,
          // http validation needs no extra DNS record from the visitor beyond
          // the CNAME they have already been asked to create.
          ssl: { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } },
        }),
      },
    );

    if (!result.success) {
      return {
        externalId: null,
        status: 'FAILED',
        error: result.errors?.[0]?.message ?? 'Cloudflare への登録に失敗しました',
      };
    }

    return toStatus(result.result);
  },

  async check(externalId) {
    const result = await call<CustomHostname>(
      `/zones/${serverEnv.cloudflareZoneId}/custom_hostnames/${externalId}`,
    );

    if (!result.success) {
      return { externalId, status: 'PENDING', error: result.errors?.[0]?.message };
    }

    return toStatus(result.result);
  },

  async remove(externalId) {
    await call(`/zones/${serverEnv.cloudflareZoneId}/custom_hostnames/${externalId}`, {
      method: 'DELETE',
    });
  },
};

export function getDomainProvider(): DomainProvider {
  const configured =
    CUSTOM_DOMAINS_ENABLED && serverEnv.cloudflareApiToken && serverEnv.cloudflareZoneId;

  return configured ? cloudflareProvider : disabledProvider;
}
