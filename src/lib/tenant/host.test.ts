import { describe, expect, it } from 'vitest';

import { parseHost } from './host';

const ROOT = 'example.com';
const APP = 'app.example.com';

const parse = (host: string | null | undefined) => parseHost(host, ROOT, APP);

describe('parseHost', () => {
  it('routes the apex and www to the marketing site', () => {
    expect(parse('example.com')).toEqual({ kind: 'marketing' });
    expect(parse('www.example.com')).toEqual({ kind: 'marketing' });
  });

  it('routes the app host to the dashboard', () => {
    expect(parse('app.example.com')).toEqual({ kind: 'dashboard' });
  });

  it('extracts the tenant slug from a subdomain', () => {
    expect(parse('neko.example.com')).toEqual({ kind: 'site', slug: 'neko' });
    expect(parse('neko-to-kurasu-hibi.example.com')).toEqual({
      kind: 'site',
      slug: 'neko-to-kurasu-hibi',
    });
  });

  // The dashboard host must win over the generic subdomain rule.
  it('prefers the dashboard over treating "app" as a tenant', () => {
    expect(parse('app.example.com').kind).toBe('dashboard');
  });

  it('is case-insensitive and tolerates whitespace', () => {
    expect(parse('  NEKO.Example.COM  ')).toEqual({ kind: 'site', slug: 'neko' });
  });

  it('treats an unrelated domain as a custom domain', () => {
    expect(parse('myblog.jp')).toEqual({ kind: 'custom', hostname: 'myblog.jp' });
    expect(parse('www.myblog.jp')).toEqual({ kind: 'custom', hostname: 'www.myblog.jp' });
  });

  // A nested label falls outside the wildcard certificate, so it can never
  // have arrived over valid TLS.
  it('rejects nested subdomains', () => {
    expect(parse('a.b.example.com')).toEqual({
      kind: 'invalid',
      reason: 'nested_subdomain',
    });
  });

  it('rejects a missing or malformed host', () => {
    expect(parse(null).kind).toBe('invalid');
    expect(parse(undefined).kind).toBe('invalid');
    expect(parse('').kind).toBe('invalid');
    expect(parse('localhost').kind).toBe('invalid');
  });

  describe('development, where the root domain carries a port', () => {
    const devParse = (host: string) => parseHost(host, 'localhost:3000', 'app.localhost:3000');

    it('matches the marketing, dashboard and tenant hosts', () => {
      expect(devParse('localhost:3000')).toEqual({ kind: 'marketing' });
      expect(devParse('app.localhost:3000')).toEqual({ kind: 'dashboard' });
      expect(devParse('neko.localhost:3000')).toEqual({ kind: 'site', slug: 'neko' });
    });
  });

  it('strips the port from a custom domain', () => {
    expect(parseHost('myblog.jp:3000', 'localhost:3000', 'app.localhost:3000')).toEqual({
      kind: 'custom',
      hostname: 'myblog.jp',
    });
  });
});
