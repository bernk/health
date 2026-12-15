// Single Vercel Function serving the whole JSON API. vercel.json rewrites
// /api/<route> here as /api?route=<route>.
//
// Env: DATABASE_URL (Neon, set by the Vercel ↔ Neon integration), APP_PASSWORD.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import pg from 'pg';

type Req = IncomingMessage & { body?: unknown };
type Res = ServerResponse;

const COOKIE = 'labs_session';
const SESSION_DAYS = 180;

const SCHEMA = `
create table if not exists draws (
  id uuid primary key default gen_random_uuid(),
  collected_on date not null,
  collected_time time,
  lab text,
  lab_no text unique,
  fasting_hours numeric,
  source text,
  created_at timestamptz not null default now()
);
create table if not exists results (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references draws (id) on delete cascade,
  analyte text not null,
  label text,
  value numeric,
  value_text text not null,
  flag text,
  ref_low numeric,
  ref_high numeric,
  ref_text text,
  unit text,
  unique (draw_id, analyte)
);
create index if not exists results_analyte on results (analyte);
create table if not exists goals (
  analyte text primary key,
  target numeric not null,
  updated_at timestamptz not null default now()
);`;

// numeric → JS number instead of string
pg.types.setTypeParser(1700, (v) => (v == null ? null : Number(v)));
// date → 'YYYY-MM-DD' string, untouched by time zones
pg.types.setTypeParser(1082, (v) => v);

let pool: pg.Pool | null = null;
let schemaReady: Promise<unknown> | null = null;

function db(): pg.Pool {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!url) throw new HttpError(500, 'DATABASE_URL is not set');
  if (!pool) {
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    pool = new pg.Pool({ connectionString: url, max: 3, ssl: local ? false : { rejectUnauthorized: true } });
  }
  schemaReady ??= pool.query(SCHEMA).catch((e) => { schemaReady = null; throw e; });
  return pool;
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

// ---------- auth ----------
function secret(): string {
  const pw = process.env.APP_PASSWORD;
  if (!pw) throw new HttpError(500, 'APP_PASSWORD is not set');
  return createHash('sha256').update(`labs:${pw}:${process.env.DATABASE_URL ?? ''}`).digest('hex');
}

function sign(exp: number): string {
  return `${exp}.${createHmac('sha256', secret()).update(String(exp)).digest('base64url')}`;
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

function authed(req: Req): boolean {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(req.headers.cookie ?? '');
  if (!m) return false;
  const [expStr] = m[1].split('.');
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now() / 1000) return false;
  return safeEqual(m[1], sign(exp));
}

function cookie(value: string, maxAge: number, req: Req): string {
  const secure = (req.headers['x-forwarded-proto'] ?? 'https') === 'https' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

// ---------- helpers ----------
async function readBody(req: Req): Promise<any> {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body || 'null') : req.body;
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : null;
}

function send(res: Res, status: number, data: unknown, headers: Record<string, string> = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

const str = (v: unknown, max = 200) => (v == null || v === '' ? null : String(v).slice(0, max));
const num = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

// ---------- routes ----------
export default async function handler(req: Req, res: Res) {
  const url = new URL(req.url ?? '/', 'http://x');
  const route = (url.searchParams.get('route') ?? url.pathname.replace(/^\/api\/?/, '')).replace(/\/$/, '');
  const method = req.method ?? 'GET';

  try {
    if (route === 'login' && method === 'POST') {
      const body = await readBody(req);
      const expected = process.env.APP_PASSWORD;
      if (!expected) throw new HttpError(500, 'APP_PASSWORD is not set');
      if (!safeEqual(String(body?.password ?? ''), expected)) {
        await new Promise((r) => setTimeout(r, 800));
        throw new HttpError(401, 'Wrong password');
      }
      const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;
      return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(sign(exp), SESSION_DAYS * 86400, req) });
    }
    if (route === 'logout' && method === 'POST') {
      return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0, req) });
    }
    if (route === 'session') return send(res, 200, { authenticated: authed(req) });

    if (!authed(req)) throw new HttpError(401, 'Not signed in');
    const p = db();
    await schemaReady;

    if (route === 'data' && method === 'GET') {
      const [draws, results, goals] = await Promise.all([
        p.query(`select id, collected_on, to_char(collected_time, 'HH24:MI') as collected_time, lab, lab_no, fasting_hours, source
                 from draws order by collected_on desc`),
        p.query(`select id, draw_id, analyte, label, value, value_text, flag, ref_low, ref_high, ref_text, unit from results`),
        p.query(`select analyte, target from goals`),
      ]);
      return send(res, 200, { draws: draws.rows, results: results.rows, goals: goals.rows });
    }

    if (route === 'draws' && method === 'POST') {
      const d = await readBody(req);
      if (!d?.collected_on || !/^\d{4}-\d{2}-\d{2}$/.test(d.collected_on)) throw new HttpError(400, 'collected_on is required');
      const results: any[] = Array.isArray(d.results) ? d.results.slice(0, 500) : [];
      const client = await p.connect();
      try {
        await client.query('begin');
        const labNo = str(d.lab_no) ?? `${d.collected_on}-${str(d.source) ?? 'manual'}`;
        const { rows } = await client.query(
          `insert into draws (collected_on, collected_time, lab, lab_no, fasting_hours, source)
           values ($1, $2, $3, $4, $5, $6)
           on conflict (lab_no) do update set collected_on = excluded.collected_on, collected_time = excluded.collected_time,
             lab = excluded.lab, fasting_hours = excluded.fasting_hours, source = excluded.source
           returning id`,
          [d.collected_on, str(d.collected_time, 8), str(d.lab), labNo, num(d.fasting_hours), str(d.source)],
        );
        const drawId = rows[0].id;
        await client.query('delete from results where draw_id = $1', [drawId]);
        for (const r of results) {
          if (!r?.analyte || r.value_text == null) continue;
          await client.query(
            `insert into results (draw_id, analyte, label, value, value_text, flag, ref_low, ref_high, ref_text, unit)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict (draw_id, analyte) do nothing`,
            [drawId, str(r.analyte, 80), str(r.label), num(r.value), String(r.value_text).slice(0, 80), str(r.flag, 4),
              num(r.ref_low), num(r.ref_high), str(r.ref_text, 80), str(r.unit, 40)],
          );
        }
        await client.query('commit');
        return send(res, 200, { id: drawId });
      } catch (e) {
        await client.query('rollback').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    }

    if (route === 'draws' && method === 'DELETE') {
      const id = url.searchParams.get('id');
      if (!id) throw new HttpError(400, 'id is required');
      await p.query('delete from draws where id = $1', [id]);
      return send(res, 200, { ok: true });
    }

    if (route === 'goals' && method === 'PUT') {
      const b = await readBody(req);
      const analyte = str(b?.analyte, 80);
      if (!analyte) throw new HttpError(400, 'analyte is required');
      const target = num(b?.target);
      if (target == null) await p.query('delete from goals where analyte = $1', [analyte]);
      else await p.query(
        `insert into goals (analyte, target) values ($1, $2)
         on conflict (analyte) do update set target = excluded.target, updated_at = now()`, [analyte, target]);
      return send(res, 200, { ok: true });
    }

    throw new HttpError(404, 'Not found');
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    return send(res, status, { error: e instanceof HttpError ? e.message : 'Server error' });
  }
}
