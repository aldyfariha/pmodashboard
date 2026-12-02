const SUPABASE_API_URL = process.env.PMO_API_URL || "https://bucpzuxitkjjbgfbxuya.supabase.co/functions/v1/pmo-api";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "";
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const fn = String(body?.fn || "").trim();
    const args = Array.isArray(body?.args) ? body.args : [];

    if (!fn) {
      return jsonResponse({ ok: false, message: "Missing RPC function name." }, 400);
    }

    if (fn === "getBootInfo") {
      return jsonResponse({
        ok: true,
        dbReady: true,
        appName: "BAJAU PROJECTS DASHBOARD",
        googleClientId: GOOGLE_CLIENT_ID,
      });
    }

    if (fn === "loginWithGoogle") {
      if (!GOOGLE_CLIENT_ID) {
        return jsonResponse({
          ok: false,
          code: "GOOGLE_NOT_CONFIGURED",
          message: "Google SSO is ready to activate: set GOOGLE_CLIENT_ID in Vercel Environment Variables. Meanwhile, sign in using your registered Email & Password or Admin Login.",
        });
      }
      const idToken = String(args[0]?.idToken || "").trim();
      if (!idToken) return jsonResponse({ ok: false, message: "Missing Google credential token." }, 400);

      // Verify audience matches this project's GOOGLE_CLIENT_ID before forwarding
      const verifyResp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
      if (!verifyResp.ok) return jsonResponse({ ok: false, message: "Google token verification failed." }, 401);
      const tokenInfo = await verifyResp.json();
      if (tokenInfo.aud !== GOOGLE_CLIENT_ID) {
        return jsonResponse({ ok: false, message: "Google token audience mismatch." }, 401);
      }
    }

    const upstream = await fetch(SUPABASE_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(SUPABASE_KEY ? { apikey: SUPABASE_KEY } : {}),
      },
      body: JSON.stringify({ fn, args }),
    });

    const text = await upstream.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      console.error("[rpc] Non-JSON upstream response:", upstream.status, text.slice(0, 300));
      return jsonResponse({ ok: false, message: "Upstream database service returned an invalid response." }, 502);
    }

    if (!upstream.ok && !parsed.error && !parsed.message) {
      parsed.message = `Database service error (${upstream.status})`;
    }
    return jsonResponse(parsed, upstream.status);
  } catch (err) {
    console.error("[rpc] Error:", err);
    return jsonResponse({ ok: false, message: err?.message || "Internal server error" }, 500);
  }
}
