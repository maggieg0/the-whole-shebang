import { ImageResponse } from "next/og";

// App icon, drawn in code so there are no image files to manage.
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const n = Math.min(Math.max(parseInt((await params).size, 10) || 192, 16), 1024);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #c026d3 0%, #7c3aed 100%)",
          color: "white",
          fontSize: n * 0.52,
          fontWeight: 800,
          letterSpacing: -n * 0.02,
        }}
      >
        WS
      </div>
    ),
    { width: n, height: n, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
