import { ImageResponse } from 'next/og';

export const alt = 'Lima Limpia: mira en vivo cuándo pasa el camión de basura';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        background: '#1B6B3A',
        color: 'white',
      }}
    >
      <div style={{ fontSize: 36, opacity: 0.85 }}>Lima Limpia</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>¿Cuándo pasa el camión?</div>
        <div style={{ fontSize: 40, opacity: 0.9 }}>Míralo en vivo y marca tu calle en el mapa.</div>
      </div>
    </div>,
    size,
  );
}
