/**
 * Checks all five authentication methods against a running server.
 * Usage:  node verify-auth.js            (defaults to http://localhost:3000)
 *         node verify-auth.js http://localhost:4000
 */
const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const stamp = Date.now();
const U = { username: `verify_${stamp}`, password: 'Passw0rd!123' };

let pass = 0, fail = 0;
const line = (s) => console.log(s);
const ok = (name, cond, detail = '') => {
  cond ? (pass++, line(`  [PASS] ${name}`)) : (fail++, line(`  [FAIL] ${name}  ${detail}`));
};

async function call(method, path, { body, form, headers = {} } = {}) {
  const init = { method, headers: { ...headers } };
  if (body) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
  if (form) { init.headers['Content-Type'] = 'application/x-www-form-urlencoded'; init.body = new URLSearchParams(form).toString(); }
  const res = await fetch(BASE + path, init);
  let json = null; try { json = await res.json(); } catch {}
  return { status: res.status, body: json };
}

const employee = () => ({
  firstName: 'Asha', lastName: 'Verma',
  email: `asha.${stamp}.${Math.floor(Math.random() * 1e6)}@example.com`,
  department: 'Engineering', position: 'Backend Developer', salary: 850000,
});

(async () => {
  line(`\nVerifying ${BASE}\n`);

  let r = await call('GET', '/health');
  if (r.status !== 200) { line('Server not reachable. Is start-demo.cmd still running?\n'); process.exit(2); }

  line('Setup');
  ok('server is up', true);
  ok('OpenAPI spec served at /api-docs.json', (await call('GET', '/api-docs.json')).status === 200);
  r = await call('POST', '/auth/register', { body: { ...U, email: `${U.username}@example.com` } });
  ok('register a user', r.status === 201, JSON.stringify(r.body));

  /* ---- 1. BASIC ---- */
  line('\n1. Basic authentication');
  const basic = 'Basic ' + Buffer.from(`${U.username}:${U.password}`).toString('base64');
  r = await call('GET', '/auth/whoami', { headers: { Authorization: basic } });
  ok('whoami reports method "basic"', r.body?.data?.method === 'basic', JSON.stringify(r.body));
  r = await call('POST', '/api/employees', { headers: { Authorization: basic }, body: employee() });
  ok('create employee', r.status === 201, JSON.stringify(r.body));
  const id = r.body?.data?.id;
  ok('read it back', (await call('GET', '/api/employees/' + id, { headers: { Authorization: basic } })).status === 200);

  /* ---- 2. BEARER (opaque) ---- */
  line('\n2. Bearer token (opaque, stored server-side)');
  r = await call('POST', '/auth/token', { body: U });
  const bearer = r.body?.access_token;
  ok('token issued, prefixed tok_', /^tok_/.test(bearer || ''), JSON.stringify(r.body));
  r = await call('GET', '/auth/whoami', { headers: { Authorization: 'Bearer ' + bearer } });
  ok('whoami reports method "bearer"', r.body?.data?.method === 'bearer', JSON.stringify(r.body));
  r = await call('PATCH', '/api/employees/' + id, { headers: { Authorization: 'Bearer ' + bearer }, body: { salary: 999999 } });
  ok('PATCH employee salary', r.status === 200 && r.body?.data?.salary === 999999, JSON.stringify(r.body));

  /* ---- 3. JWT ---- */
  line('\n3. JWT');
  r = await call('POST', '/auth/login', { body: U });
  const jwt = r.body?.access_token;
  ok('JWT issued (3 dot-separated parts)', (jwt || '').split('.').length === 3, JSON.stringify(r.body));
  r = await call('GET', '/auth/whoami', { headers: { Authorization: 'Bearer ' + jwt } });
  ok('whoami reports method "jwt"', r.body?.data?.method === 'jwt', JSON.stringify(r.body));
  r = await call('GET', '/api/employees?limit=5', { headers: { Authorization: 'Bearer ' + jwt } });
  ok('list employees', r.status === 200 && Array.isArray(r.body?.data));

  /* ---- 4. API KEY + SECRET ---- */
  line('\n4. API key + secret');
  r = await call('POST', '/auth/api-keys', { headers: { Authorization: 'Bearer ' + jwt }, body: { name: 'demo-key' } });
  const { apiKey, apiSecret } = r.body?.data || {};
  ok('key pair created (ak_ / sk_)', /^ak_/.test(apiKey || '') && /^sk_/.test(apiSecret || ''), JSON.stringify(r.body));
  const keyHeaders = { 'x-api-key': apiKey, 'x-api-secret': apiSecret };
  r = await call('GET', '/auth/whoami', { headers: keyHeaders });
  ok('whoami reports method "api-key"', r.body?.data?.method === 'api-key', JSON.stringify(r.body));
  r = await call('POST', '/api/employees', { headers: keyHeaders, body: employee() });
  ok('create employee', r.status === 201, JSON.stringify(r.body));
  const keyEmpId = r.body?.data?.id;
  ok('wrong secret is rejected (401)', (await call('GET', '/api/employees', { headers: { 'x-api-key': apiKey, 'x-api-secret': 'sk_wrong' } })).status === 401);

  /* ---- 5. OAUTH 2.0 ---- */
  line('\n5. OAuth 2.0');
  r = await call('POST', '/oauth/token', { form: { grant_type: 'client_credentials', client_id: apiKey, client_secret: apiSecret, scope: 'employees:read employees:write' } });
  const oat = r.body?.access_token;
  ok('client_credentials grant (oat_)', /^oat_/.test(oat || ''), JSON.stringify(r.body));
  r = await call('GET', '/auth/whoami', { headers: { Authorization: 'Bearer ' + oat } });
  ok('whoami reports method "oauth2"', r.body?.data?.method === 'oauth2', JSON.stringify(r.body));
  r = await call('POST', '/oauth/token', { form: { grant_type: 'password', ...U, scope: 'employees:read employees:write' } });
  const oatPw = r.body?.access_token;
  ok('password grant', /^oat_/.test(oatPw || ''), JSON.stringify(r.body));
  r = await call('POST', '/oauth/token', { form: { grant_type: 'client_credentials', client_id: apiKey, client_secret: apiSecret, scope: 'employees:read' } });
  const oatRead = r.body?.access_token;
  ok('read-only token issued', /^oat_/.test(oatRead || ''));
  ok('read-only token CAN read (200)', (await call('GET', '/api/employees', { headers: { Authorization: 'Bearer ' + oatRead } })).status === 200);
  r = await call('POST', '/api/employees', { headers: { Authorization: 'Bearer ' + oatRead }, body: employee() });
  ok('read-only token CANNOT write (403)', r.status === 403, JSON.stringify(r.body));
  ok('bad client secret rejected (401 invalid_client)',
    (await call('POST', '/oauth/token', { form: { grant_type: 'client_credentials', client_id: apiKey, client_secret: 'sk_wrong' } })).status === 401);

  /* ---- rejections ---- */
  line('\n6. Requests that must be refused');
  ok('no credentials -> 401', (await call('GET', '/api/employees')).status === 401);
  ok('wrong password -> 401', (await call('GET', '/api/employees', { headers: { Authorization: 'Basic ' + Buffer.from(`${U.username}:wrong`).toString('base64') } })).status === 401);
  ok('tampered JWT -> 401', (await call('GET', '/api/employees', { headers: { Authorization: 'Bearer ' + jwt + 'x' } })).status === 401);
  r = await call('POST', '/api/employees', { headers: { Authorization: basic }, body: { firstName: 'X' } });
  ok('missing required fields -> 400', r.status === 400);

  /* ---- cleanup ---- */
  line('\n7. Cleanup');
  ok('DELETE employee (JWT)', (await call('DELETE', '/api/employees/' + id, { headers: { Authorization: 'Bearer ' + jwt } })).status === 200);
  ok('DELETE employee (OAuth)', (await call('DELETE', '/api/employees/' + keyEmpId, { headers: { Authorization: 'Bearer ' + oat } })).status === 200);

  line(`\n${'='.repeat(46)}`);
  line(fail === 0 ? `ALL ${pass} CHECKS PASSED` : `${pass} passed, ${fail} FAILED`);
  line('='.repeat(46) + '\n');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('\nverify-auth crashed:', e.message, '\n'); process.exit(2); });
