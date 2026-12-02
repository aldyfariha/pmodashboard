const SUPABASE_API_URL = process.env.PMO_API_URL || "https://bucpzuxitkjjbgfbxuya.supabase.co/functions/v1/pmo-api";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "";

export async function GET() {
  try {
    const resp = await fetch(SUPABASE_API_URL, {
      method: "GET",
      headers: SUPABASE_KEY ? { apikey: SUPABASE_KEY } : {},
    });
    const data = await resp.json();
    return new Response(
      JSON.stringify({
        ok: resp.ok && Boolean(data.ok),
        service: "BAJAU PROJECTS DASHBOARD",
        version: "4.0.0",
        database: data,
        googleSsoConfigured: Boolean(process.env.GOOGLE_CLIENT_ID),
      }),
      {
        status: resp.ok ? 200 : 503,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("[health] Error:", err);
    return new Response(JSON.stringify({ ok: false, message: err?.message || "Health check failed" }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
}
