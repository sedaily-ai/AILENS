import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';

export function GET() {
  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', background: '#0d2543', color: 'white',
      flexDirection: 'column', justifyContent: 'space-between', padding: 80 }}>
      <div style={{ fontSize: 34, letterSpacing: 6 }}>SEOUL ECONOMIC DAILY</div>
      <div style={{ fontSize: 176, fontWeight: 700, letterSpacing: -9 }}>AI LENS</div>
      <div style={{ fontSize: 44, color: '#83ead4' }}>ailens.sedaily.ai</div>
    </div>, { width: 1200, height: 630 },
  );
}
