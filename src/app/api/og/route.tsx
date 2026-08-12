import fs from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

export const runtime = 'nodejs';

/**
 * Generates Open Graph share images.
 *
 * Rendered on demand from query parameters rather than stored, so an image
 * always matches the current title. Responses are immutable-cached, so each
 * distinct title is only rasterised once at the edge.
 */

const WIDTH = 1200;
const HEIGHT = 630;

/**
 * Loaded once per process — reading and parsing the font on every request
 * would dominate the render time.
 *
 * Bundled rather than fetched because Satori cannot use system fonts: it needs
 * the font bytes, and without a Japanese face every CJK glyph renders as tofu.
 */
let fontPromise: Promise<Buffer> | null = null;

function loadFont(): Promise<Buffer> {
  fontPromise ??= fs.readFile(
    path.join(process.cwd(), 'src', 'lib', 'seo', 'fonts', 'NotoSansJP-subset.otf'),
  );
  return fontPromise;
}

/**
 * Breaks a title into display lines.
 *
 * Japanese has no inter-word spaces, so wrapping is done by character width:
 * full-width characters count double, and Latin runs are kept whole so English
 * words are not split mid-word.
 */
function wrapTitle(title: string, maxUnits: number, maxLines: number): string[] {
  const isWide = (char: string) => !/[\x20-\x7E｡-ﾟ]/.test(char);

  const lines: string[] = [];
  let line = '';
  let units = 0;
  let latinRun = '';

  const pushLine = () => {
    if (line) lines.push(line);
    line = '';
    units = 0;
  };

  const flushLatin = () => {
    if (!latinRun) return;
    if (units + latinRun.length > maxUnits && line) pushLine();
    line += latinRun;
    units += latinRun.length;
    latinRun = '';
  };

  for (const char of title) {
    if (/[A-Za-z0-9]/.test(char)) {
      latinRun += char;
      continue;
    }
    flushLatin();

    const width = isWide(char) ? 2 : 1;
    if (units + width > maxUnits) {
      pushLine();
      if (lines.length >= maxLines) break;
    }
    line += char;
    units += width;
  }
  flushLatin();
  pushLine();

  if (lines.length > maxLines) {
    const trimmed = lines.slice(0, maxLines);
    trimmed[maxLines - 1] = `${trimmed[maxLines - 1].slice(0, -1)}…`;
    return trimmed;
  }
  return lines;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const title = (params.get('title') ?? '').slice(0, 120) || '無題';
  const siteName = (params.get('site') ?? '').slice(0, 60);
  const subtitle = (params.get('subtitle') ?? '').slice(0, 80);

  const font = await loadFont();
  const lines = wrapTitle(title, 30, 4);
  const fontSize = lines.length > 3 ? 54 : lines.length > 2 ? 62 : 70;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #ffffff 0%, #eef2ff 100%)',
          padding: '72px 80px',
          fontFamily: 'NotoSansJP',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {lines.map((line, index) => (
            <div
              key={index}
              style={{
                fontSize,
                fontWeight: 700,
                color: '#1e1b3a',
                lineHeight: 1.35,
              }}
            >
              {line}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 8, height: 40, background: '#4f46e5', borderRadius: 4 }} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#312e81' }}>
              {siteName || subtitle}
            </div>
            {siteName && subtitle && subtitle !== siteName && (
              <div style={{ fontSize: 20, color: '#6b7280' }}>{subtitle}</div>
            )}
          </div>
        </div>
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      fonts: [{ name: 'NotoSansJP', data: font, weight: 400, style: 'normal' }],
      headers: {
        'cache-control': 'public, max-age=31536000, immutable',
      },
    },
  );
}
