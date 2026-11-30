/**
 * 모아캡슐 · MoaCapsule — 서버 모드 골격 (Cloudflare Worker + KV)
 * ────────────────────────────────────────────────────────────────
 * 이 파일은 배포하지 않은 '골격'입니다. index.html 상단의 API_PROXY_URL 을
 * 이 Worker 주소로 바꾸면 실시간 다중 참여 모드로 전환됩니다.
 *
 * 라우트
 *   OPTIONS *                                  CORS 프리플라이트
 *   GET     /health                            상태 확인
 *   POST    /capsules                          캡슐 생성 → { id, ownerToken, capsule }
 *   GET     /capsules/:id[?preview=1]          캡슐 읽기 (개봉 전에는 본문 미포함)
 *   POST    /capsules/:id/messages             편지 추가
 *
 * 설계 메모
 *   · 개봉일 전에는 서버가 편지 본문을 아예 내려보내지 않습니다(잠금).
 *   · 작성자 미리보기는 생성 시 받은 ownerToken 을 X-Owner-Token 헤더로 보낼 때만 허용합니다.
 *   · 편지 본문은 그대로 저장하고, 화면 표시는 클라이언트가 textContent 로만 그립니다(XSS 회피).
 *   · 레이트리밋은 KV 증분이라 원자적이지 않습니다. 트래픽이 커지면 Durable Object/Rate Limiting 규칙으로 교체하세요.
 *   · KV TTL 은 개봉일 + 365일(최소 1일)로 잡습니다. 영구 보관이 필요하면 조정하세요.
 */

const ALLOWED_ORIGINS = ['https://monpick.github.io'];
const LIMITS = {
  title: 40,
  recipient: 20,
  name: 20,
  text: 300,
  letters: 300,
  capsuleBodyBytes: 8 * 1024,
  messageBodyBytes: 4 * 1024,
  capsulesPerHour: 5,
  messagesPerMinute: 10,
  messagesPerHour: 60,
  idLength: 10,
  ttlDays: 365
};
const THEMES = ['night', 'warm', 'grad', 'neon'];
const MIN_YEAR = Date.UTC(2000, 0, 1);
const MAX_YEAR = Date.UTC(2200, 0, 1);
const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

function corsHeaders(origin) {
  const h = { 'Vary': 'Origin' };
  if (origin && ALLOWED_ORIGINS.indexOf(origin) >= 0) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type, X-Owner-Token';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}
function baseHeaders(origin) {
  return Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  }, corsHeaders(origin));
}
function reply(status, data, origin, extra) {
  return { status: status, headers: Object.assign(baseHeaders(origin), extra || {}), data: data };
}
function cleanLine(value, max) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c === 9) { out += ' '; continue; }
    if (c === 10 || c === 13) { out += ' '; continue; }
    if (c < 32 || c === 127) continue;
    out += value.charAt(i);
  }
  out = out.replace(/\s+/g, ' ').trim();
  return Array.from(out).slice(0, max).join('');
}
function cleanBlock(value, max) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c === 13) continue;
    if (c < 32 && c !== 9 && c !== 10) continue;
    out += value.charAt(i);
  }
  out = out.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  return Array.from(out).slice(0, max).join('');
}
function byteLength(str) {
  // UTF-8 바이트 길이
  let n = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xD800 && c <= 0xDBFF) { n += 4; i++; }
    else n += 3;
  }
  return n;
}
function randomId(len) {
  const bytes = new Uint8Array(len);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 256);
  let out = '';
  for (let i = 0; i < len; i++) out += ID_ALPHABET.charAt(bytes[i] % ID_ALPHABET.length);
  return out;
}
function randomToken() {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 18; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
}
function hashIp(ip) {
  // KV 키에 IP 원문을 남기지 않기 위한 간단한 해시(보안용 아님).
  let h = 2166136261;
  const s = String(ip || 'unknown');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h.toString(36);
}
function validId(id) { return typeof id === 'string' && /^[a-z0-9]{6,32}$/.test(id); }
function nowMs(ctx) { return typeof ctx.now === 'number' ? ctx.now : Date.now(); }

/* ── 레이트리밋 (KV 증분, 원자적이지 않음) ─────────────────────────────── */
async function bump(ctx, key, ttlSeconds) {
  const kv = ctx.kv;
  const raw = await kv.get(key);
  const n = (Number(raw) || 0) + 1;
  await kv.put(key, String(n), { expirationTtl: Math.max(60, ttlSeconds) });
  return n;
}
function minuteWindow(now) { return Math.floor(now / 60000); }
function hourWindow(now) { return Math.floor(now / 3600000); }

/* ── 검증 ─────────────────────────────────────────────────────────────── */
function validateCapsuleBody(body) {
  const errors = {};
  const title = cleanLine(body && body.title, LIMITS.title);
  const recipient = cleanLine(body && body.recipient, LIMITS.recipient);
  const openAt = Number(body && body.openAt);
  const mode = body && body.mode === 'rolling' ? 'rolling' : 'capsule';
  const theme = THEMES.indexOf(body && body.theme) >= 0 ? body.theme : 'night';

  if (!title) errors.title = 'title_required';
  if (!recipient) errors.recipient = 'recipient_required';
  if (!isFinite(openAt) || isNaN(openAt)) errors.openAt = 'date_required';
  else if (openAt < MIN_YEAR) errors.openAt = 'date_min';
  else if (openAt > MAX_YEAR) errors.openAt = 'date_max';

  return { errors: errors, value: { title: title, recipient: recipient, openAt: openAt, mode: mode, theme: theme } };
}
function validateMessageBody(body) {
  const errors = {};
  const name = cleanLine(body && body.name, LIMITS.name);
  const text = cleanBlock(body && body.text, LIMITS.text);
  let sticker = Math.floor(Number(body && body.sticker));
  if (!isFinite(sticker) || sticker < 0 || sticker > 7) sticker = 0;
  if (!name) errors.name = 'name_required';
  if (!text) errors.text = 'text_required';
  return { errors: errors, value: { name: name, text: text, sticker: sticker } };
}

/* ── 공개 형태 ─────────────────────────────────────────────────────────── */
function publicCapsule(capsule, unlocked) {
  const letters = (capsule.letters || []).map(function (l) {
    const base = { id: l.id, name: l.name, sticker: l.sticker, createdAt: l.createdAt };
    if (unlocked) base.text = l.text;
    return base;
  });
  return {
    id: capsule.id,
    title: capsule.title,
    recipient: capsule.recipient,
    openAt: capsule.openAt,
    mode: capsule.mode,
    theme: capsule.theme,
    createdAt: capsule.createdAt,
    letters: letters,
    locked: !unlocked
  };
}
function isUnlocked(capsule, now, ownerToken, preview) {
  if (capsule.mode === 'rolling') return true;
  if (Number(capsule.openAt) <= now) return true;
  if (preview && ownerToken && ownerToken === capsule.ownerToken) return true;
  return false;
}

/* ── 요청 처리 (테스트 가능한 순수 코어) ─────────────────────────────── */
async function handleRequest(ctx) {
  const method = (ctx.method || 'GET').toUpperCase();
  const origin = ctx.origin || '';
  const path = ctx.path || '/';
  const query = ctx.query || {};
  const now = nowMs(ctx);
  const kv = ctx.kv;
  const ip = hashIp(ctx.ip);

  if (method === 'OPTIONS') {
    return { status: 204, headers: Object.assign(baseHeaders(origin), { 'Content-Type': 'text/plain' }), data: null };
  }
  if (origin && ALLOWED_ORIGINS.indexOf(origin) < 0) {
    return reply(403, { error: 'origin_not_allowed' }, origin);
  }

  const rawBody = ctx.rawBody;
  if (rawBody && byteLength(rawBody) > LIMITS.capsuleBodyBytes + 2048) {
    return reply(413, { error: 'payload_too_large' }, origin);
  }

  if (path === '/health' && method === 'GET') {
    return reply(200, { ok: true, service: 'moacapsule', time: now }, origin);
  }

  if (path === '/capsules' && method === 'POST') {
    if (rawBody && byteLength(rawBody) > LIMITS.capsuleBodyBytes) {
      return reply(413, { error: 'payload_too_large' }, origin);
    }
    const limited = await bump(ctx, 'rl:c:' + ip + ':' + hourWindow(now), 3700);
    if (limited > LIMITS.capsulesPerHour) return reply(429, { error: 'rate_limited' }, origin);

    const check = validateCapsuleBody(ctx.body || {});
    if (Object.keys(check.errors).length) {
      return reply(400, { error: 'invalid_input', fields: check.errors }, origin);
    }
    const id = randomId(LIMITS.idLength);
    const capsule = {
      id: id,
      title: check.value.title,
      recipient: check.value.recipient,
      openAt: check.value.mode === 'rolling' ? Math.min(check.value.openAt, now) : check.value.openAt,
      mode: check.value.mode,
      theme: check.value.theme,
      createdAt: now,
      ownerToken: randomToken(),
      letters: []
    };
    const ttl = Math.max(86400, Math.round((capsule.openAt - now) / 1000) + LIMITS.ttlDays * 86400);
    await kv.put('capsule:' + id, JSON.stringify(capsule), { expirationTtl: ttl });
    return reply(201, { ok: true, id: id, ownerToken: capsule.ownerToken, capsule: publicCapsule(capsule, capsule.mode === 'rolling' || capsule.openAt <= now) }, origin);
  }

  const m = path.match(/^\/capsules\/([A-Za-z0-9]{6,32})(\/messages)?$/);
  if (m) {
    const id = m[1];
    if (!validId(id)) return reply(404, { error: 'not_found' }, origin);
    const raw = await kv.get('capsule:' + id);
    if (!raw) return reply(404, { error: 'not_found' }, origin);
    let capsule;
    try { capsule = JSON.parse(raw); } catch (e) { return reply(500, { error: 'corrupt_record' }, origin); }
    const ownerToken = ctx.ownerToken || '';
    const preview = String(query.preview || '') === '1';
    const unlocked = isUnlocked(capsule, now, ownerToken, preview);

    if (!m[2] && method === 'GET') {
      return reply(200, { ok: true, capsule: publicCapsule(capsule, unlocked) }, origin);
    }

    if (m[2] && method === 'POST') {
      if (rawBody && byteLength(rawBody) > LIMITS.messageBodyBytes) {
        return reply(413, { error: 'payload_too_large' }, origin);
      }
      const perMinute = await bump(ctx, 'rl:m:' + ip + ':' + minuteWindow(now), 120);
      if (perMinute > LIMITS.messagesPerMinute) return reply(429, { error: 'rate_limited' }, origin);
      const perHour = await bump(ctx, 'rl:mh:' + ip + ':' + hourWindow(now), 3700);
      if (perHour > LIMITS.messagesPerHour) return reply(429, { error: 'rate_limited' }, origin);
      if ((capsule.letters || []).length >= LIMITS.letters) return reply(409, { error: 'capsule_full' }, origin);

      const check = validateMessageBody(ctx.body || {});
      if (Object.keys(check.errors).length) {
        return reply(400, { error: 'invalid_input', fields: check.errors }, origin);
      }
      const letter = {
        id: randomId(10),
        name: check.value.name,
        text: check.value.text,
        sticker: check.value.sticker,
        createdAt: now
      };
      capsule.letters.push(letter);
      const ttl = Math.max(86400, Math.round((capsule.openAt - now) / 1000) + LIMITS.ttlDays * 86400);
      await kv.put('capsule:' + id, JSON.stringify(capsule), { expirationTtl: ttl });
      return reply(201, {
        ok: true,
        count: capsule.letters.length,
        capsule: publicCapsule(capsule, isUnlocked(capsule, now, ownerToken, false))
      }, origin);
    }
  }

  if (method !== 'GET' && method !== 'POST') return reply(405, { error: 'method_not_allowed' }, origin);
  return reply(404, { error: 'not_found' }, origin);
}

/* ── Cloudflare 진입점 ────────────────────────────────────────────────── */
const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    let body = null, rawBody = '';
    if (request.method === 'POST' || request.method === 'PUT') {
      rawBody = await request.text().catch(function () { return ''; });
      try { body = JSON.parse(rawBody); } catch (e) { body = null; }
      if (rawBody && !body) {
        return new Response(JSON.stringify({ error: 'invalid_json' }), {
          status: 400,
          headers: baseHeaders(origin)
        });
      }
    }
    const query = {};
    url.searchParams.forEach(function (v, k) { query[k] = v; });
    const result = await handleRequest({
      method: request.method,
      path: url.pathname,
      query: query,
      origin: origin,
      body: body,
      rawBody: rawBody,
      ip: request.headers.get('CF-Connecting-IP') || 'unknown',
      ownerToken: request.headers.get('X-Owner-Token') || '',
      now: Date.now(),
      kv: env.MOA_KV
    });
    return new Response(result.status === 204 ? null : JSON.stringify(result.data), {
      status: result.status,
      headers: result.headers
    });
  }
};

export default worker;
