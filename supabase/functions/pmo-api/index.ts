import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.49.1";

const APP_NAME = "BAJAU PROJECTS DASHBOARD";
const HEALTH_TOLERANCE_PCT = 5;
const SESSION_TTL_MS = 15 * 60 * 1000; // 15 minutes idle timeout

const ROLES = {
  ADMIN: "Admin",
  PROJECT_ADMIN: "Project Admin",
  PROJECT_MANAGER: "Project Manager",
  GUEST: "Guest",
} as const;

const WRITE_ROLES = [ROLES.ADMIN, ROLES.PROJECT_ADMIN, ROLES.PROJECT_MANAGER];
const ALL_ROLES = [ROLES.ADMIN, ROLES.PROJECT_ADMIN, ROLES.PROJECT_MANAGER, ROLES.GUEST];
const ASSIGNABLE_ROLES = [ROLES.PROJECT_ADMIN];
const UNIDENTIFIED_STATUSES = new Set(["Pending", "Freeze"]);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
};

function getDb(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

// ==================== DATE, STRING & PASSWORD HELPERS ====================
function todayWib(): string {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

function nowWibDisplay(iso?: string | null): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (isNaN(ms)) return String(iso);
  const d = new Date(ms + 7 * 3600 * 1000);
  return d.toISOString().replace("T", " ").slice(0, 19);
}

function cleanText(v: unknown): string {
  return String(v === undefined || v === null ? "" : v).trim();
}

function normalizeEmail(v: unknown): string {
  return cleanText(v).toLowerCase();
}

function cleanDate(v: unknown): string {
  if (!v) return "";
  const s = String(v).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "";
}

function nullableDate(v: unknown): string | null {
  const d = cleanDate(v);
  return d || null;
}

function yearOf(d: string): number | null {
  return d && /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : null;
}

function quarterOf(d: string): string {
  if (!d || d.length < 7) return "Q1";
  const m = Number(d.slice(5, 7));
  return m <= 3 ? "Q1" : m <= 6 ? "Q2" : m <= 9 ? "Q3" : "Q4";
}

function daysDiffInclusive(s: string, e: string): number | null {
  if (!s || !e) return null;
  const ms = Date.parse(e + "T00:00:00Z") - Date.parse(s + "T00:00:00Z");
  if (isNaN(ms)) return null;
  return Math.floor(ms / 86400000) + 1;
}

function shiftDateDays(dateStr: string, deltaDays: number): string {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function isBaRejected(status: unknown): boolean {
  return /^ba\s*reject/i.test(cleanText(status));
}

function hexFromBytes(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesFromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function hashPassword(plain: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = 100000;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(plain), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return `pbkdf2$${iterations}$${hexFromBytes(salt)}$${hexFromBytes(new Uint8Array(bits))}`;
}

async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  if (!stored || !stored.startsWith("pbkdf2$")) return false;
  const parts = stored.split("$");
  if (parts.length !== 4) return false;
  const iterations = Number(parts[1]);
  const salt = bytesFromHex(parts[2]);
  const expectedHex = parts[3];
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(plain), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  const actualHex = hexFromBytes(new Uint8Array(bits));
  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i++) diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  return diff === 0;
}

function displayName(u: any): string {
  return `${cleanText(u.first_name)} ${cleanText(u.last_name)}`.trim() || u.username || u.email;
}

function sanitizeUser(u: any) {
  return {
    userId: u.user_id,
    email: u.email,
    username: u.username,
    firstName: u.first_name,
    lastName: u.last_name || "",
    fullName: displayName(u),
    role: u.role,
    status: u.status,
    avatarColor: u.avatar_color || "#075e53",
    createdAt: nowWibDisplay(u.created_at),
    lastLoginAt: nowWibDisplay(u.last_login_at),
  };
}

function formatProject(p: any) {
  return {
    id: p.project_id,
    name: p.project_name,
    client: p.client_name,
    category: p.category,
    service: p.service_type,
    template: p.template_type,
    pmoId: p.pmo_user_id || "",
    horizonStart: cleanDate(p.horizon_start),
    horizonEnd: cleanDate(p.horizon_end),
    status: p.status || "Open",
    notes: p.notes || "",
  };
}

function formatHistory(h: any) {
  return {
    id: h.history_id,
    projectId: h.project_id,
    pmoId: h.pmo_user_id,
    effectiveFrom: cleanDate(h.effective_from),
    effectiveTo: cleanDate(h.effective_to),
    note: h.handover_note || "",
    createdBy: h.created_by || "",
    createdAt: nowWibDisplay(h.created_at),
  };
}

function formatRequest(r: any) {
  return {
    id: r.request_id,
    projectId: r.project_id,
    title: r.title,
    planStart: cleanDate(r.plan_start),
    planEnd: cleanDate(r.plan_end),
    actualStart: cleanDate(r.actual_start),
    actualEnd: cleanDate(r.actual_end),
    progress: isBaRejected(r.test_status) ? 100 : Number(r.progress_pct || 0),
    testStatus: r.test_status || "Not Started Yet",
    nodin: r.nodin_number || "",
    nodinDate: cleanDate(r.nodin_date),
    promisedDate: cleanDate(r.promised_date),
    features: Number(r.features_count || 0),
    testCases: Number(r.test_cases_count || 0),
    platform: r.platform || "",
    testType: r.test_type || "",
    rfcNodin: r.rfc_itr_nodin || "",
    rfcDate: cleanDate(r.rfc_itr_date),
    classification: r.classification || "",
    milestoneLink: r.milestone_link || "",
    remarks: r.remarks_issues || "",
    sourceSheetRef: r.source_sheet_ref || "",
  };
}

function computeRequestMetrics(req: any, parentProject: any) {
  const today = todayWib();
  const planStart = cleanDate(req.plan_start);
  const planEnd = cleanDate(req.plan_end);
  const actualStart = cleanDate(req.actual_start);
  const actualEnd = cleanDate(req.actual_end);
  const promised = cleanDate(req.promised_date);
  const nodinDate = cleanDate(req.nodin_date);

  const baseStart = planStart || actualStart || nodinDate || today;
  const originYear = yearOf(baseStart) || yearOf(today) || 2026;
  const quarter = quarterOf(baseStart);
  const batchMonth = baseStart.slice(0, 7);

  const planDur = daysDiffInclusive(planStart, planEnd);
  const actDur = daysDiffInclusive(actualStart, actualEnd);

  let expectedPct: number | null = null;
  if (planStart && planEnd && planDur && planDur > 0) {
    if (today > planEnd) expectedPct = 100;
    else if (today < planStart) expectedPct = 0;
    else {
      const elapsed = daysDiffInclusive(planStart, today) || 0;
      expectedPct = Math.round(Math.max(0, Math.min(100, (elapsed / planDur) * 100)));
    }
  }

  const testStatus = cleanText(req.test_status) || "Not Started Yet";
  const progress = isBaRejected(testStatus) ? 100 : Math.max(0, Math.min(100, Math.round(Number(req.progress_pct || 0))));

  let projStatus = "NOT STARTED";
  if (progress >= 100) projStatus = "COMPLETED";
  else if (UNIDENTIFIED_STATUSES.has(testStatus)) projStatus = "UNIDENTIFIED";
  else if (testStatus === "Not Started Yet") projStatus = "NOT STARTED";
  else if (actualStart || progress > 0 || testStatus === "ON Progress") projStatus = "ON PROGRESS";

  let health = "UNASSESSED";
  if (projStatus === "COMPLETED") {
    health = planDur !== null && actDur !== null && actDur > planDur ? "OVERDUE" : "ON TRACK";
  } else if (projStatus === "ON PROGRESS") {
    if (planEnd && today > planEnd) health = "OVERDUE";
    else if (expectedPct !== null) health = progress >= expectedPct - HEALTH_TOLERANCE_PCT ? "ON TRACK" : "AT RISK";
  }

  let delivery = "Undefined";
  const target = promised || planEnd;
  if (target && actualEnd) delivery = actualEnd <= target ? "On Time" : "Delayed";
  else if (target && projStatus === "ON PROGRESS" && today > target) delivery = "Delayed";

  const years: number[] = [];
  for (const d of [planStart, planEnd, actualStart, actualEnd]) {
    const y = yearOf(d);
    if (y) years.push(y);
  }
  if (projStatus === "ON PROGRESS" && years.length) {
    const ty = yearOf(today);
    if (ty) years.push(ty);
  }
  const minY = years.length ? Math.min(...years) : originYear;
  const maxY = years.length ? Math.max(...years) : originYear;
  const activeYearsList: number[] = [];
  for (let y = minY; y <= maxY; y++) activeYearsList.push(y);

  let outOfHorizon = false;
  if (parentProject) {
    const hs = cleanDate(parentProject.horizon_start);
    const he = cleanDate(parentProject.horizon_end);
    if (hs && planStart && planStart < hs) outOfHorizon = true;
    if (he && planEnd && planEnd > he) outOfHorizon = true;
  }

  return {
    progress_pct: progress,
    origin_year: originYear,
    active_years: activeYearsList.join(","),
    quarter,
    batch_month: batchMonth,
    is_carryover: activeYearsList.length > 1,
    out_of_horizon: outOfHorizon,
    plan_duration_days: planDur,
    actual_duration_days: actDur,
    expected_progress_pct: expectedPct,
    project_status_auto: projStatus,
    project_health_auto: health,
    delivery_time_status: delivery,
  };
}

function nextSeqId(existingIds: string[], prefix: string, pad: number): string {
  let max = 0;
  for (const id of existingIds) {
    if (String(id).startsWith(prefix)) {
      const m = String(id).match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    }
  }
  return prefix + String(max + 1).padStart(pad, "0");
}

async function appendLog(db: SupabaseClient, email: string, name: string, entityType: string, entityId: string, action: string, summary: string) {
  await db.from("activity_logs").insert({
    actor_email: email || "",
    actor_name: name || "",
    entity_type: entityType,
    entity_id: entityId,
    action,
    summary,
  });
}

async function getPmoDirectory(db: SupabaseClient, usersOpt?: any[], projectsOpt?: any[], histOpt?: any[]) {
  const users = usersOpt ?? (await db.from("app_users").select("*").order("user_id")).data ?? [];
  const projects = projectsOpt ?? (await db.from("projects").select("pmo_user_id")).data ?? [];
  const hist = histOpt ?? (await db.from("project_pmo_history").select("pmo_user_id")).data ?? [];
  const ownedIds = new Set<string>();
  for (const p of projects) if (p.pmo_user_id) ownedIds.add(p.pmo_user_id);
  for (const h of hist) if (h.pmo_user_id) ownedIds.add(h.pmo_user_id);
  return users
    .filter((u: any) => (u.status === "Active" && ASSIGNABLE_ROLES.includes(u.role)) || ownedIds.has(u.user_id))
    .map(sanitizeUser);
}

async function buildAppDataPayload(db: SupabaseClient, actor: any) {
  const [usrRes, prjRes, histRes, reqRes] = await Promise.all([
    db.from("app_users").select("*").order("user_id"),
    db.from("projects").select("*").order("project_id"),
    db.from("project_pmo_history").select("*").order("effective_from"),
    db.from("requests").select("*").order("request_id"),
  ]);
  if (usrRes.error) throw new Error(usrRes.error.message);
  if (prjRes.error) throw new Error(prjRes.error.message);
  if (histRes.error) throw new Error(histRes.error.message);
  if (reqRes.error) throw new Error(reqRes.error.message);

  const users = usrRes.data ?? [];
  const projects = prjRes.data ?? [];
  const pmoHistory = histRes.data ?? [];
  const requests = reqRes.data ?? [];

  const payload: any = {
    today: todayWib(),
    appName: APP_NAME,
    pmos: await getPmoDirectory(db, users, projects, pmoHistory),
    pmoHistory: pmoHistory.map(formatHistory),
    projects: projects.map(formatProject),
    requests: requests.map(formatRequest),
  };

  if (actor.role === ROLES.ADMIN) {
    payload.allUsers = users.map(sanitizeUser);
    const logRes = await db.from("activity_logs").select("*").order("log_id", { ascending: false }).limit(80);
    payload.logs = (logRes.data ?? []).map((l: any) => ({
      log_id: l.log_id,
      timestamp_wib: nowWibDisplay(l.timestamp_wib),
      actor_email: l.actor_email,
      actor_name: l.actor_name,
      entity_type: l.entity_type,
      entity_id: l.entity_id,
      action: l.action,
      summary: l.summary,
    }));
  }
  return payload;
}

async function createSession(db: SupabaseClient, user: any, actionName: string) {
  const token = `${crypto.randomUUID()}-${Date.now()}`;
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const nowIso = new Date().toISOString();

  await db.from("app_sessions").delete().lt("expires_at", nowIso);
  const { error } = await db.from("app_sessions").insert({ token, user_id: user.user_id, expires_at: expiresAt });
  if (error) throw new Error(error.message);

  await db.from("app_users").update({ last_login_at: nowIso }).eq("user_id", user.user_id);
  user.last_login_at = nowIso;
  await appendLog(db, user.email, displayName(user), "AUTH", user.user_id, actionName, `Signed in (${user.role})`);

  return {
    ok: true,
    token,
    user: sanitizeUser(user),
    appData: await buildAppDataPayload(db, user),
  };
}

async function assertSession(db: SupabaseClient, token: string, allowedRoles: readonly string[]) {
  if (!token) throw new Error("SESSION_EXPIRED: Please sign in again.");
  const { data: sess } = await db
    .from("app_sessions")
    .select("token, expires_at, user_id, app_users(*)")
    .eq("token", token)
    .maybeSingle();
  if (!sess || Date.parse(sess.expires_at) < Date.now()) {
    if (sess) await db.from("app_sessions").delete().eq("token", token);
    throw new Error("SESSION_EXPIRED: Your session expired after 15 minutes of inactivity.");
  }
  const user: any = Array.isArray((sess as any).app_users) ? (sess as any).app_users[0] : (sess as any).app_users;
  if (!user) throw new Error("User account not found.");
  if (user.status !== "Active") throw new Error("Account is disabled.");
  if (!allowedRoles.includes(user.role)) {
    throw new Error(`Permission denied. Required role: ${allowedRoles.join(" or ")}.`);
  }
  // Only extend DB session row if more than 2 minutes have elapsed (saves 1 DB round-trip on rapid writes)
  const remainingMs = Date.parse(sess.expires_at) - Date.now();
  if (remainingMs < SESSION_TTL_MS - 120000) {
    const nextExp = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await db.from("app_sessions").update({ expires_at: nextExp }).eq("token", token);
  }
  return user;
}

async function normalizeProjectHistory(db: SupabaseClient, projectId: string) {
  const { data: mineRaw, error } = await db
    .from("project_pmo_history")
    .select("*")
    .eq("project_id", projectId)
    .order("effective_from", { ascending: true });
  if (error) throw new Error(error.message);
  const mine = mineRaw ?? [];

  const updatePromises: Promise<any>[] = [];
  for (let i = 0; i < mine.length; i++) {
    const nextTo = i < mine.length - 1 ? shiftDateDays(cleanDate(mine[i + 1].effective_from), -1) : null;
    if (cleanDate(mine[i].effective_to) !== (nextTo || "")) {
      mine[i].effective_to = nextTo;
      updatePromises.push(db.from("project_pmo_history").update({ effective_to: nextTo }).eq("history_id", mine[i].history_id));
    }
  }
  const latestPmoId = mine.length ? mine[mine.length - 1].pmo_user_id : null;
  updatePromises.push(
    db.from("projects").update({ pmo_user_id: latestPmoId, updated_at: new Date().toISOString() }).eq("project_id", projectId)
  );
  await Promise.all(updatePromises);
  return latestPmoId || "";
}

// ==================== RPC DISPATCHER ====================
async function handleRpc(fn: string, args: any[]): Promise<any> {
  const db = getDb();

  if (fn === "health") {
    const { count, error } = await db.from("projects").select("project_id", { count: "exact", head: true });
    if (error) throw new Error(error.message);
    return { ok: true, status: "healthy", projectsCount: count ?? 0, todayWib: todayWib() };
  }

  if (fn === "loginAdmin") {
    const payload = args[0] || {};
    const identifier = normalizeEmail(payload.username);
    const password = String(payload.password || "");
    if (!identifier || !password) return { ok: false, message: "Enter Admin username and password." };

    const { data: users } = await db.from("app_users").select("*");
    const user = (users ?? []).find(
      (u: any) => normalizeEmail(u.username) === identifier || normalizeEmail(u.email) === identifier
    );
    if (!user) return { ok: false, message: "Invalid Admin username or password." };
    if (user.role !== ROLES.ADMIN) return { ok: false, message: "This account is not an Admin. Please use User Login." };
    if (user.status !== "Active") return { ok: false, message: "Admin account is disabled." };
    if (!(await verifyPassword(password, user.password_hash))) {
      return { ok: false, message: "Invalid Admin username or password." };
    }
    return await createSession(db, user, "ADMIN_LOGIN");
  }

  if (fn === "loginWithPassword") {
    const payload = args[0] || {};
    const identifier = normalizeEmail(payload.identifier);
    const password = String(payload.password || "");
    if (!identifier || !password) return { ok: false, message: "Enter your registered Email/Username and Password." };

    const { data: users } = await db.from("app_users").select("*");
    const user = (users ?? []).find(
      (u: any) => normalizeEmail(u.email) === identifier || normalizeEmail(u.username) === identifier
    );
    if (!user) return { ok: false, message: "Account not found. Please ask the Admin to register you first." };
    if (user.status !== "Active") return { ok: false, message: "Your account is currently disabled." };
    if (!user.password_hash) {
      return { ok: false, message: "No password is set for this account yet. Ask Admin to set a password or sign in with Google SSO." };
    }
    if (!(await verifyPassword(password, user.password_hash))) {
      return { ok: false, message: "Invalid email/username or password." };
    }
    return await createSession(db, user, "PASSWORD_LOGIN");
  }

  if (fn === "loginWithGoogle") {
    const payload = args[0] || {};
    const idToken = cleanText(payload.idToken);
    if (!idToken) return { ok: false, message: "Missing Google ID token." };

    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!resp.ok) return { ok: false, message: "Google token verification failed. Please try signing in again." };
    const info = await resp.json();
    if (info.email_verified !== "true" && info.email_verified !== true) {
      return { ok: false, message: "Google account email is not verified." };
    }
    const email = normalizeEmail(info.email);
    const { data: user } = await db.from("app_users").select("*").ilike("email", email).maybeSingle();
    if (!user) {
      return { ok: false, message: `Access denied: "${email}" is not registered in the database. Ask the Admin to register your email first.` };
    }
    if (user.status !== "Active") {
      return { ok: false, message: `Your account (${email}) is currently disabled.` };
    }
    return await createSession(db, user, "GOOGLE_SSO_LOGIN");
  }

  if (fn === "resumeSession") {
    const token = cleanText(args[0]);
    if (!token) return { ok: false };
    try {
      const user = await assertSession(db, token, ALL_ROLES);
      return { ok: true, token, user: sanitizeUser(user), appData: await buildAppDataPayload(db, user) };
    } catch {
      return { ok: false, expired: true };
    }
  }

  if (fn === "touchSession") {
    const token = cleanText(args[0]);
    if (!token) return { ok: false };
    try {
      await assertSession(db, token, ALL_ROLES);
      return { ok: true };
    } catch {
      return { ok: false, expired: true };
    }
  }

  if (fn === "logoutSession") {
    const token = cleanText(args[0]);
    if (token) await db.from("app_sessions").delete().eq("token", token);
    return { ok: true };
  }

  if (fn === "getAppData") {
    const actor = await assertSession(db, args[0], ALL_ROLES);
    return { ok: true, user: sanitizeUser(actor), appData: await buildAppDataPayload(db, actor) };
  }

  if (fn === "updateOwnProfile") {
    const actor = await assertSession(db, args[0], ALL_ROLES);
    const payload = args[1] || {};
    const firstName = cleanText(payload.firstName);
    const lastName = cleanText(payload.lastName);
    const username = cleanText(payload.username).replace(/\s+/g, "");
    const color = cleanText(payload.avatarColor) || actor.avatar_color || "#075e53";
    const newPassword = String(payload.newPassword || "");

    if (!firstName) throw new Error("First name is required.");
    if (!username || username.length < 2) throw new Error("Username must be at least 2 characters.");

    const { data: clash } = await db
      .from("app_users")
      .select("user_id")
      .ilike("username", username)
      .neq("user_id", actor.user_id)
      .maybeSingle();
    if (clash) throw new Error(`Username "@${username}" is already taken.`);

    const updates: any = { first_name: firstName, last_name: lastName, username, avatar_color: color };
    if (newPassword) {
      if (newPassword.length < 6) throw new Error("New password must be at least 6 characters.");
      updates.password_hash = await hashPassword(newPassword);
    }

    const { data: updated, error } = await db
      .from("app_users")
      .update(updates)
      .eq("user_id", actor.user_id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await appendLog(db, actor.email, displayName(updated), "USER", actor.user_id, "UPDATE_PROFILE", `Updated profile (@${username})`);
    return { ok: true, user: sanitizeUser(updated), pmos: await getPmoDirectory(db) };
  }

  if (fn === "adminSaveUser") {
    const actor = await assertSession(db, args[0], [ROLES.ADMIN]);
    const payload = args[1] || {};
    const email = normalizeEmail(payload.email);
    const firstName = cleanText(payload.firstName);
    const lastName = cleanText(payload.lastName);
    const username = (cleanText(payload.username) || (email.split("@")[0] || "")).replace(/\s+/g, "");
    const password = String(payload.password || "");
    const role = cleanText(payload.role);
    const status = cleanText(payload.status) || "Active";
    const color = cleanText(payload.avatarColor) || "#0b7d5e";

    if (!email || !email.includes("@")) throw new Error("Valid Google Email is required.");
    if (!username || username.length < 2) throw new Error("Username must be at least 2 characters.");
    if (!firstName) throw new Error("First name is required.");
    if (!ALL_ROLES.includes(role as any)) throw new Error(`Invalid role: ${role}`);
    if (!["Active", "Disabled"].includes(status)) throw new Error("Invalid status.");
    if (password && password.length < 6) throw new Error("Password must be at least 6 characters.");

    const { data: allUsersRaw } = await db.from("app_users").select("*").order("user_id");
    const users = allUsersRaw ?? [];

    if (payload.userId) {
      const existing = users.find((u: any) => u.user_id === payload.userId);
      if (!existing) throw new Error("User not found.");
      if (existing.user_id === actor.user_id && (role !== ROLES.ADMIN || status !== "Active")) {
        throw new Error("You cannot remove your own Admin role or disable your own account.");
      }
      if (users.some((u: any) => u.user_id !== payload.userId && normalizeEmail(u.email) === email)) {
        throw new Error(`Another user already has email ${email}`);
      }
      if (users.some((u: any) => u.user_id !== payload.userId && normalizeEmail(u.username) === username.toLowerCase())) {
        throw new Error(`Another user already uses username @${username}`);
      }
      const updates: any = { email, username, first_name: firstName, last_name: lastName, role, status, avatar_color: color };
      if (password) updates.password_hash = await hashPassword(password);
      const { error } = await db.from("app_users").update(updates).eq("user_id", payload.userId);
      if (error) throw new Error(error.message);
      await appendLog(db, actor.email, displayName(actor), "USER", payload.userId, "ADMIN_UPDATE_USER", `Updated ${email} (@${username}) -> ${role}, ${status}`);
    } else {
      if (role === ROLES.ADMIN && password.length < 6) {
        throw new Error("Admin accounts require a password (min 6 characters).");
      }
      if (users.some((u: any) => normalizeEmail(u.email) === email)) throw new Error(`Email ${email} is already registered.`);
      if (users.some((u: any) => normalizeEmail(u.username) === username.toLowerCase())) throw new Error(`Username @${username} is already registered.`);

      const newId = nextSeqId(users.map((u: any) => u.user_id), "USR-", 3);
      const pwHash = password ? await hashPassword(password) : "";
      const { error } = await db.from("app_users").insert({
        user_id: newId, email, username, password_hash: pwHash,
        first_name: firstName, last_name: lastName, role, status, avatar_color: color,
      });
      if (error) throw new Error(error.message);
      await appendLog(db, actor.email, displayName(actor), "USER", newId, "ADMIN_CREATE_USER", `Registered user ${email} (@${username} · ${role})`);
    }

    const { data: refreshed } = await db.from("app_users").select("*").order("user_id");
    const freshList = refreshed ?? [];
    const freshActor = freshList.find((u: any) => u.user_id === actor.user_id) || actor;
    return { ok: true, user: sanitizeUser(freshActor), allUsers: freshList.map(sanitizeUser), pmos: await getPmoDirectory(db, freshList) };
  }

  if (fn === "adminDeleteUser") {
    const actor = await assertSession(db, args[0], [ROLES.ADMIN]);
    const userId = cleanText(args[1]);
    if (userId === actor.user_id) throw new Error("You cannot delete your own account.");
    const { data: target } = await db.from("app_users").select("*").eq("user_id", userId).maybeSingle();
    if (!target) throw new Error("User not found.");

    const { error } = await db.from("app_users").delete().eq("user_id", userId);
    if (error) throw new Error(error.message);
    await appendLog(db, actor.email, displayName(actor), "USER", userId, "ADMIN_DELETE_USER", `Removed user ${target.email}`);

    const { data: refreshed } = await db.from("app_users").select("*").order("user_id");
    const freshList = refreshed ?? [];
    return { ok: true, allUsers: freshList.map(sanitizeUser), pmos: await getPmoDirectory(db, freshList) };
  }

  if (fn === "saveProject") {
    const actor = await assertSession(db, args[0], WRITE_ROLES);
    const payload = args[1] || {};
    const name = cleanText(payload.name);
    const client = cleanText(payload.client);
    const category = cleanText(payload.category) || "External Project";
    const service = cleanText(payload.service) || "Implementation";
    const template = cleanText(payload.template) || "IMPLEMENTATION";
    const pmoId = cleanText(payload.pmoId) || null;
    const horizonStart = cleanDate(payload.horizonStart);
    const horizonEnd = cleanDate(payload.horizonEnd);
    const status = cleanText(payload.status) || "Open";
    const notes = cleanText(payload.notes);

    if (!name || name.length < 2) throw new Error("Project name must be at least 2 characters.");
    if (!client) throw new Error("Client name is required.");
    if (!horizonStart || !horizonEnd) throw new Error("Time Horizon Start and End are required.");
    if (horizonEnd < horizonStart) throw new Error("Time Horizon End must be on or after Start.");
    if (!["QA_DELIVERY", "IMPLEMENTATION", "INTERNAL_PRODUCT"].includes(template)) throw new Error("Invalid Project Template.");

    const [prjRes, histAllRes] = await Promise.all([
      db.from("projects").select("project_id, project_name, pmo_user_id, horizon_start, horizon_end"),
      db.from("project_pmo_history").select("history_id, project_id, pmo_user_id"),
    ]);
    const projects = prjRes.data ?? [];
    const allHist = histAllRes.data ?? [];
    const existing = payload.id ? projects.find((p: any) => p.project_id === payload.id) : null;

    if (pmoId) {
      const isChanging = !existing || (existing.pmo_user_id || "") !== pmoId;
      if (isChanging) {
        const { data: chosen } = await db.from("app_users").select("role").eq("user_id", pmoId).maybeSingle();
        if (chosen && !ASSIGNABLE_ROLES.includes(chosen.role)) {
          throw new Error("Only Project Admin users can be assigned to a project.");
        }
      }
    }

    let savedId = "";
    const nowIso = new Date().toISOString();

    if (payload.id) {
      if (!existing) throw new Error("Project not found.");
      if (projects.some((p: any) => p.project_id !== payload.id && String(p.project_name).toLowerCase() === name.toLowerCase())) {
        throw new Error(`Another project already uses the name "${name}".`);
      }
      savedId = payload.id;
      const horizonChanged = cleanDate(existing.horizon_start) !== horizonStart || cleanDate(existing.horizon_end) !== horizonEnd;
      const pmoChanged = (existing.pmo_user_id || "") !== (pmoId || "");

      const { error } = await db.from("projects").update({
        project_name: name, client_name: client, category, service_type: service, template_type: template,
        pmo_user_id: pmoId, horizon_start: horizonStart, horizon_end: horizonEnd, status, notes, updated_at: nowIso,
      }).eq("project_id", savedId);
      if (error) throw new Error(error.message);

      const postTasks: Promise<any>[] = [
        appendLog(db, actor.email, displayName(actor), "PROJECT", savedId, "UPDATE", `Updated project ${name}`),
      ];
      if (horizonChanged) {
        postTasks.push((async () => {
          const { data: reqs } = await db.from("requests").select("*").eq("project_id", savedId);
          const upserts = (reqs ?? []).map((r: any) => ({
            ...r,
            ...computeRequestMetrics(r, { horizon_start: horizonStart, horizon_end: horizonEnd }),
            updated_at: nowIso,
          }));
          if (upserts.length) await db.from("requests").upsert(upserts, { onConflict: "request_id" });
        })());
      }
      if (pmoChanged) {
        const mine = allHist.filter((h: any) => h.project_id === savedId);
        if (mine.length === 0 && pmoId) {
          const hid = nextSeqId(allHist.map((h: any) => h.history_id), "PMH-", 4);
          postTasks.push(db.from("project_pmo_history").insert({
            history_id: hid, project_id: savedId, pmo_user_id: pmoId,
            effective_from: horizonStart || todayWib(), effective_to: null,
            handover_note: "Initial PMO assignment", created_by: actor.email,
          }) as any);
        } else if (mine.length === 1) {
          if (pmoId) postTasks.push(db.from("project_pmo_history").update({ pmo_user_id: pmoId }).eq("history_id", mine[0].history_id) as any);
          else postTasks.push(db.from("project_pmo_history").delete().eq("history_id", mine[0].history_id) as any);
        }
      }
      await Promise.all(postTasks);
    } else {
      if (projects.some((p: any) => String(p.project_name).toLowerCase() === name.toLowerCase())) {
        throw new Error(`Project name "${name}" already exists.`);
      }
      savedId = nextSeqId(projects.map((p: any) => p.project_id), "PRJ-", 3);
      const { error } = await db.from("projects").insert({
        project_id: savedId, project_name: name, client_name: client, category, service_type: service,
        template_type: template, pmo_user_id: pmoId, horizon_start: horizonStart, horizon_end: horizonEnd,
        status, notes,
      });
      if (error) throw new Error(error.message);
      const createTasks: Promise<any>[] = [
        appendLog(db, actor.email, displayName(actor), "PROJECT", savedId, "CREATE", `Created project ${name} (${template})`),
      ];
      if (pmoId) {
        const hid = nextSeqId(allHist.map((h: any) => h.history_id), "PMH-", 4);
        createTasks.push(db.from("project_pmo_history").insert({
          history_id: hid, project_id: savedId, pmo_user_id: pmoId,
          effective_from: horizonStart || todayWib(), effective_to: null,
          handover_note: "Initial PMO assignment", created_by: actor.email,
        }) as any);
      }
      await Promise.all(createTasks);
    }

    const { data: histAll } = await db.from("project_pmo_history").select("*").order("effective_from");
    return {
      ok: true,
      projectId: savedId,
      project: { id: savedId, name, client, category, service, template, pmoId: pmoId || "", horizonStart, horizonEnd, status, notes },
      pmoHistory: (histAll ?? []).map(formatHistory),
    };
  }

  if (fn === "saveProjectPmoHandover") {
    const actor = await assertSession(db, args[0], WRITE_ROLES);
    const payload = args[1] || {};
    const projectId = cleanText(payload.projectId);
    const pmoId = cleanText(payload.pmoId);
    const effectiveFrom = cleanDate(payload.effectiveFrom);
    const note = cleanText(payload.note);
    const historyId = cleanText(payload.historyId);

    if (!projectId) throw new Error("Project ID is required.");
    if (!pmoId) throw new Error("Responsible PMO is required.");
    if (!effectiveFrom) throw new Error("Effective From date is required.");

    const [targetPmoRes, prjRes, allHistRes] = await Promise.all([
      db.from("app_users").select("role").eq("user_id", pmoId).maybeSingle(),
      db.from("projects").select("*").eq("project_id", projectId).maybeSingle(),
      db.from("project_pmo_history").select("*"),
    ]);
    const targetPmo = targetPmoRes.data;
    if (!targetPmo || !ASSIGNABLE_ROLES.includes(targetPmo.role)) {
      throw new Error("Only Project Admin users can be assigned to a project.");
    }
    const prj = prjRes.data;
    if (!prj) throw new Error("Project not found.");
    const histList = allHistRes.data ?? [];
    const dateDup = histList.find(
      (h: any) => h.project_id === projectId && h.history_id !== historyId && cleanDate(h.effective_from) === effectiveFrom
    );
    if (dateDup) throw new Error(`A PMO assignment already starts on ${effectiveFrom}. Edit that entry or pick a different date.`);

    if (historyId) {
      const { error } = await db.from("project_pmo_history").update({
        pmo_user_id: pmoId, effective_from: effectiveFrom, handover_note: note,
      }).eq("history_id", historyId);
      if (error) throw new Error(error.message);
    } else {
      const existingForPrj = histList.filter((h: any) => h.project_id === projectId);
      const prevPmoId = cleanText(prj.pmo_user_id);
      const prjHorizonStart = cleanDate(prj.horizon_start);
      const usedIds = histList.map((h: any) => h.history_id);
      const rowsToInsert: any[] = [];

      if (existingForPrj.length === 0 && prevPmoId && prevPmoId !== pmoId && prjHorizonStart && effectiveFrom > prjHorizonStart) {
        const seedId = nextSeqId(usedIds, "PMH-", 4);
        usedIds.push(seedId);
        rowsToInsert.push({
          history_id: seedId, project_id: projectId, pmo_user_id: prevPmoId,
          effective_from: prjHorizonStart, effective_to: null,
          handover_note: "Previous PMO before handover", created_by: actor.email,
        });
      }
      const newId = nextSeqId(usedIds, "PMH-", 4);
      rowsToInsert.push({
        history_id: newId, project_id: projectId, pmo_user_id: pmoId,
        effective_from: effectiveFrom, effective_to: null,
        handover_note: note, created_by: actor.email,
      });
      const { error } = await db.from("project_pmo_history").insert(rowsToInsert);
      if (error) throw new Error(error.message);
    }

    const latestPmoId = await normalizeProjectHistory(db, projectId);
    const [, refreshedRes] = await Promise.all([
      appendLog(db, actor.email, displayName(actor), "PMO_HANDOVER", projectId, historyId ? "UPDATE" : "HANDOVER", `${prj.project_name} -> ${pmoId} from ${effectiveFrom}`),
      db.from("project_pmo_history").select("*").order("effective_from"),
    ]);
    return { ok: true, projectId, latestPmoId, pmoHistory: (refreshedRes.data ?? []).map(formatHistory) };
  }

  if (fn === "deleteProjectPmoHandover") {
    const actor = await assertSession(db, args[0], WRITE_ROLES);
    const historyId = cleanText(args[1]);
    const { data: target } = await db.from("project_pmo_history").select("*").eq("history_id", historyId).maybeSingle();
    if (!target) throw new Error("History entry not found.");

    await db.from("project_pmo_history").delete().eq("history_id", historyId);
    const latestPmoId = await normalizeProjectHistory(db, target.project_id);
    await appendLog(db, actor.email, displayName(actor), "PMO_HANDOVER", target.project_id, "DELETE", `Removed PMO history entry ${historyId}`);
    const { data: refreshed } = await db.from("project_pmo_history").select("*").order("effective_from");
    return { ok: true, projectId: target.project_id, latestPmoId, pmoHistory: (refreshed ?? []).map(formatHistory) };
  }

  if (fn === "toggleArchiveProject") {
    const actor = await assertSession(db, args[0], WRITE_ROLES);
    const projectId = cleanText(args[1]);
    const { data: prj } = await db.from("projects").select("*").eq("project_id", projectId).maybeSingle();
    if (!prj) throw new Error("Project not found.");
    const nextStatus = prj.status === "Archived" ? "Open" : "Archived";
    const { error } = await db.from("projects").update({ status: nextStatus, updated_at: new Date().toISOString() }).eq("project_id", projectId);
    if (error) throw new Error(error.message);
    await appendLog(db, actor.email, displayName(actor), "PROJECT", projectId, nextStatus === "Archived" ? "ARCHIVE" : "REOPEN", `${prj.project_name} -> ${nextStatus}`);
    return { ok: true, projectId, status: nextStatus };
  }

  if (fn === "deleteProject") {
    const actor = await assertSession(db, args[0], WRITE_ROLES);
    const projectId = cleanText(args[1]);
    const { data: prj } = await db.from("projects").select("*").eq("project_id", projectId).maybeSingle();
    if (!prj) throw new Error("Project not found.");
    const { error } = await db.from("projects").delete().eq("project_id", projectId);
    if (error) throw new Error(error.message);
    await appendLog(db, actor.email, displayName(actor), "PROJECT", projectId, "DELETE", `Deleted project ${prj.project_name}`);
    return { ok: true, deletedProjectId: projectId };
  }

  if (fn === "saveRequest") {
    const actor = await assertSession(db, args[0], WRITE_ROLES);
    const payload = args[1] || {};
    const { data: parent } = await db.from("projects").select("*").eq("project_id", cleanText(payload.projectId)).maybeSingle();
    if (!parent) throw new Error("Parent project not found.");

    const title = cleanText(payload.title);
    const planStart = cleanDate(payload.planStart);
    const planEnd = cleanDate(payload.planEnd);
    const actualStart = cleanDate(payload.actualStart);
    const actualEnd = cleanDate(payload.actualEnd);
    const testStatus = cleanText(payload.testStatus) || "Not Started Yet";
    const progress = isBaRejected(testStatus) ? 100 : Math.max(0, Math.min(100, Math.round(Number(payload.progress || 0))));

    if (!title || title.length < 2) throw new Error("Request title must be at least 2 characters.");
    if (!planStart || !planEnd) throw new Error("Planned Start and Planned Finish are required.");
    if (planEnd < planStart) throw new Error("Planned Finish must be on or after Planned Start.");
    if (actualStart && actualEnd && actualEnd < actualStart) throw new Error("Actual Finish cannot be earlier than Actual Start.");

    const nowIso = new Date().toISOString();
    let extendedBounds: any = null;
    if (payload.autoExtendHorizon) {
      let extended = false;
      let hs = cleanDate(parent.horizon_start);
      let he = cleanDate(parent.horizon_end);
      if (hs && planStart < hs) { hs = planStart; extended = true; }
      if (he && planEnd > he) { he = planEnd; extended = true; }
      if (extended) {
        parent.horizon_start = hs;
        parent.horizon_end = he;
        await db.from("projects").update({ horizon_start: hs, horizon_end: he, updated_at: nowIso }).eq("project_id", parent.project_id);
        extendedBounds = { projectId: parent.project_id, horizonStart: hs, horizonEnd: he };
      }
    }

    const baseObj = {
      project_id: parent.project_id,
      title,
      plan_start: planStart,
      plan_end: planEnd,
      actual_start: nullableDate(actualStart),
      actual_end: nullableDate(actualEnd),
      progress_pct: progress,
      test_status: testStatus,
      nodin_number: cleanText(payload.nodin),
      nodin_date: nullableDate(payload.nodinDate),
      promised_date: nullableDate(payload.promisedDate),
      features_count: Math.max(0, Math.round(Number(payload.features || 0))),
      test_cases_count: Math.max(0, Math.round(Number(payload.testCases || 0))),
      platform: cleanText(payload.platform),
      test_type: cleanText(payload.testType),
      rfc_itr_nodin: cleanText(payload.rfcNodin),
      rfc_itr_date: nullableDate(payload.rfcDate),
      classification: cleanText(payload.classification),
      milestone_link: cleanText(payload.milestoneLink),
      remarks_issues: cleanText(payload.remarks),
      source_sheet_ref: cleanText(payload.sourceSheetRef),
    };

    const computed = computeRequestMetrics(baseObj, parent);
    let savedId = "";
    let finalRow: any = null;

    if (payload.id) {
      savedId = cleanText(payload.id);
      const { data: existing } = await db.from("requests").select("source_sheet_ref").eq("request_id", savedId).maybeSingle();
      if (!existing) throw new Error("Request not found.");
      const rowData = {
        ...baseObj,
        ...computed,
        source_sheet_ref: baseObj.source_sheet_ref || existing.source_sheet_ref || "",
        updated_at: nowIso,
      };
      const { data, error } = await db.from("requests").update(rowData).eq("request_id", savedId).select("*").single();
      if (error) throw new Error(error.message);
      finalRow = data;
      await appendLog(db, actor.email, displayName(actor), "REQUEST", savedId, "UPDATE", `Updated "${title}" (${computed.progress_pct}% · ${computed.project_health_auto})`);
    } else {
      const prefix = `REQ-${computed.origin_year}-`;
      const { data: yrIds } = await db.from("requests").select("request_id").like("request_id", `${prefix}%`);
      savedId = nextSeqId((yrIds ?? []).map((r: any) => r.request_id), prefix, 4);
      const rowData = { request_id: savedId, ...baseObj, ...computed, updated_at: nowIso };
      const { data, error } = await db.from("requests").insert(rowData).select("*").single();
      if (error) throw new Error(error.message);
      finalRow = data;
      await appendLog(db, actor.email, displayName(actor), "REQUEST", savedId, "CREATE", `Created "${title}" in ${parent.project_name}`);
    }

    return { ok: true, requestId: savedId, request: formatRequest(finalRow), extendedBounds };
  }

  if (fn === "deleteRequest") {
    const actor = await assertSession(db, args[0], WRITE_ROLES);
    const requestId = cleanText(args[1]);
    const { data: target } = await db.from("requests").select("title").eq("request_id", requestId).maybeSingle();
    if (!target) throw new Error("Request not found.");
    const { error } = await db.from("requests").delete().eq("request_id", requestId);
    if (error) throw new Error(error.message);
    await appendLog(db, actor.email, displayName(actor), "REQUEST", requestId, "DELETE", `Deleted request "${target.title}"`);
    return { ok: true, deletedRequestId: requestId };
  }

  if (fn === "adminImportMigration") {
    const actor = await assertSession(db, args[0], [ROLES.ADMIN]);
    const migrationData = args[1];
    const importMode = args[2] === "APPEND" ? "APPEND" : "REPLACE";
    if (!migrationData || !Array.isArray(migrationData.projects) || !Array.isArray(migrationData.requests)) {
      throw new Error("Invalid migration JSON format. Expected { projects: [], requests: [] }.");
    }

    if (importMode === "REPLACE") {
      await db.from("requests").delete().neq("request_id", "");
      await db.from("project_pmo_history").delete().neq("history_id", "");
      await db.from("projects").delete().neq("project_id", "");
    }

    const { data: existingPrjsRaw } = await db.from("projects").select("*");
    const existingPrjs = existingPrjsRaw ?? [];
    const prjByName = new Map<string, any>();
    for (const p of existingPrjs) prjByName.set(String(p.project_name).toLowerCase(), p);
    const usedPrjIds = existingPrjs.map((p: any) => p.project_id);

    const idRemap: Record<string, string> = {};
    const prjsToUpsert: any[] = [];
    let newPrjCount = 0;

    for (const mp of migrationData.projects) {
      const key = cleanText(mp.name).toLowerCase();
      if (!key) continue;
      if (prjByName.has(key)) {
        const cur = prjByName.get(key);
        idRemap[mp.id] = cur.project_id;
        let changed = false;
        if (mp.horizonStart && (!cur.horizon_start || mp.horizonStart < cleanDate(cur.horizon_start))) { cur.horizon_start = mp.horizonStart; changed = true; }
        if (mp.horizonEnd && (!cur.horizon_end || mp.horizonEnd > cleanDate(cur.horizon_end))) { cur.horizon_end = mp.horizonEnd; changed = true; }
        if (changed) prjsToUpsert.push(cur);
      } else {
        const newId = importMode === "REPLACE" && mp.id ? cleanText(mp.id) : nextSeqId(usedPrjIds, "PRJ-", 3);
        usedPrjIds.push(newId);
        idRemap[mp.id] = newId;
        const pObj = {
          project_id: newId,
          project_name: cleanText(mp.name),
          client_name: cleanText(mp.client) || "External",
          category: cleanText(mp.category) || "External Project",
          service_type: cleanText(mp.service) || "Implementation",
          template_type: cleanText(mp.template) || "IMPLEMENTATION",
          pmo_user_id: null,
          horizon_start: cleanDate(mp.horizonStart) || "2025-01-01",
          horizon_end: cleanDate(mp.horizonEnd) || "2026-12-31",
          status: cleanText(mp.status) || "Open",
          notes: cleanText(mp.notes),
        };
        prjsToUpsert.push(pObj);
        prjByName.set(key, pObj);
        newPrjCount++;
      }
    }

    if (prjsToUpsert.length) {
      const { error } = await db.from("projects").upsert(prjsToUpsert, { onConflict: "project_id" });
      if (error) throw new Error(error.message);
    }

    const { data: allPrjsNow } = await db.from("projects").select("*");
    const prjById = new Map<string, any>();
    for (const p of allPrjsNow ?? []) prjById.set(p.project_id, p);

    const { data: existingReqsRaw } = await db.from("requests").select("request_id");
    const existingReqIds = new Set<string>((existingReqsRaw ?? []).map((r: any) => r.request_id));
    const reqsToInsert: any[] = [];

    for (const mr of migrationData.requests) {
      const mappedPrjId = idRemap[mr.projectId] || mr.projectId;
      const parent = prjById.get(mappedPrjId);
      if (!parent) continue;

      const ps = cleanDate(mr.planStart) || "2025-01-01";
      let pe = cleanDate(mr.planEnd) || ps;
      if (pe < ps) pe = ps;
      const ts = cleanText(mr.testStatus) || "Not Started Yet";

      const baseObj = {
        project_id: mappedPrjId,
        title: cleanText(mr.title) || "Untitled Request",
        plan_start: ps,
        plan_end: pe,
        actual_start: nullableDate(mr.actualStart),
        actual_end: nullableDate(mr.actualEnd),
        progress_pct: isBaRejected(ts) ? 100 : Math.max(0, Math.min(100, Math.round(Number(mr.progress || 0)))),
        test_status: ts,
        nodin_number: cleanText(mr.nodin),
        nodin_date: nullableDate(mr.nodinDate),
        promised_date: nullableDate(mr.promisedDate),
        features_count: Math.max(0, Math.round(Number(mr.features || 0))),
        test_cases_count: Math.max(0, Math.round(Number(mr.testCases || 0))),
        platform: cleanText(mr.platform),
        test_type: cleanText(mr.testType),
        rfc_itr_nodin: cleanText(mr.rfcNodin),
        rfc_itr_date: nullableDate(mr.rfcDate),
        classification: cleanText(mr.classification),
        milestone_link: cleanText(mr.milestoneLink),
        remarks_issues: cleanText(mr.remarks),
        source_sheet_ref: cleanText(mr.sourceSheetRef),
      };

      const computed = computeRequestMetrics(baseObj, parent);
      let rid = cleanText(mr.id);
      if (!rid || existingReqIds.has(rid)) {
        rid = nextSeqId(Array.from(existingReqIds), `REQ-${computed.origin_year}-`, 4);
      }
      existingReqIds.add(rid);
      reqsToInsert.push({ request_id: rid, ...baseObj, ...computed });
    }

    for (let i = 0; i < reqsToInsert.length; i += 100) {
      const chunk = reqsToInsert.slice(i, i + 100);
      const { error } = await db.from("requests").upsert(chunk, { onConflict: "request_id" });
      if (error) throw new Error(error.message);
    }

    await appendLog(db, actor.email, displayName(actor), "MIGRATION", importMode, "IMPORT", `Imported ${newPrjCount} projects and ${reqsToInsert.length} requests (${importMode} mode).`);
    return { ok: true, importedProjects: newPrjCount, importedRequests: reqsToInsert.length, appData: await buildAppDataPayload(db, actor) };
  }

  if (fn === "adminRecalculateAll") {
    const actor = await assertSession(db, args[0], [ROLES.ADMIN]);
    const [prjRes, reqRes] = await Promise.all([
      db.from("projects").select("*"),
      db.from("requests").select("*"),
    ]);
    const prjMap = new Map<string, any>();
    for (const p of prjRes.data ?? []) prjMap.set(p.project_id, p);
    const updates = (reqRes.data ?? []).map((r: any) => ({
      ...r,
      ...computeRequestMetrics(r, prjMap.get(r.project_id) || null),
      updated_at: new Date().toISOString(),
    }));
    for (let i = 0; i < updates.length; i += 100) {
      const { error } = await db.from("requests").upsert(updates.slice(i, i + 100), { onConflict: "request_id" });
      if (error) throw new Error(error.message);
    }
    await appendLog(db, actor.email, displayName(actor), "SYSTEM", "ALL", "RECALCULATE", `Recalculated Health, Delivery & Years for ${updates.length} requests.`);
    return { ok: true, updatedCount: updates.length, appData: await buildAppDataPayload(db, actor) };
  }

  throw new Error(`Unknown RPC action: ${fn}`);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  try {
    if (req.method === "GET") {
      const res = await handleRpc("health", []);
      return new Response(JSON.stringify(res), { status: 200, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
    }
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, message: "Method not allowed" }), { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
    }
    const body = await req.json();
    const fn = cleanText(body?.fn);
    const args = Array.isArray(body?.args) ? body.args : [];
    const result = await handleRpc(fn, args);
    return new Response(JSON.stringify(result), { status: 200, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
  } catch (err: any) {
    const msg = err?.message || String(err);
    const status = msg.includes("SESSION_EXPIRED") ? 401 : 400;
    return new Response(JSON.stringify({ ok: false, error: msg, message: msg }), {
      status,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
});
