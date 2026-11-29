import "server-only";

const N8N_RUN_URL = "https://bizj1n3d.rcld.app/webhook/truetel-call-ai-run";

export async function POST() {
  const token = process.env.TRUETEL_AI_RUN_TOKEN;
  if (!token) {
    return Response.json({ error: "TRUETEL_AI_RUN_TOKEN is not set" }, { status: 500 });
  }

  try {
    const res = await fetch(N8N_RUN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-run-token": token },
      body: JSON.stringify({ limit: 10 }),
      cache: "no-store",
    });
    if (!res.ok) {
      return Response.json({ error: `n8n responded with status ${res.status}` }, { status: 502 });
    }
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Failed to trigger the AI run" }, { status: 500 });
  }
}
