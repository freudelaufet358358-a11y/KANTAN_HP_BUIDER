import 'server-only';

/**
 * Custom-domain provisioning, behind an interface.
 *
 * Cloudflare for SaaS includes 100 custom hostnames at no cost and bills
 * per hostname beyond that, so a deployment may eventually want a different
 * approach (terminating TLS at the origin with on-demand certificates, for
 * instance). Keeping provisioning behind this interface means that swap does
 * not reach into the routing or the dashboard.
 */

export type DomainSslStatus = 'PENDING' | 'ACTIVE' | 'FAILED';

export interface DomainRegistration {
  /** Provider-side identifier, stored so the hostname can be removed later. */
  externalId: string | null;
  status: DomainSslStatus;
  error?: string;
}

export interface DomainProvider {
  readonly enabled: boolean;
  /** Human-readable name shown in the dashboard. */
  readonly name: string;
  register(hostname: string): Promise<DomainRegistration>;
  check(externalId: string): Promise<DomainRegistration>;
  remove(externalId: string): Promise<void>;
}

/** Used when custom domains are switched off; the UI hides the feature. */
export const disabledProvider: DomainProvider = {
  enabled: false,
  name: 'disabled',
  async register() {
    return { externalId: null, status: 'FAILED', error: '独自ドメインは現在利用できません' };
  },
  async check() {
    return { externalId: null, status: 'FAILED' };
  },
  async remove() {
    // Nothing to clean up.
  },
};
