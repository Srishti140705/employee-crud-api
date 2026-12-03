// Generates postman/Employee-API.postman_collection.json
// Run:  npm run postman
const fs = require('fs');
const path = require('path');

const jsonBody = (obj) => ({ mode: 'raw', raw: JSON.stringify(obj, null, 2), options: { raw: { language: 'json' } } });
const formBody = (pairs) => ({ mode: 'urlencoded', urlencoded: pairs.map(([key, value]) => ({ key, value })) });
const script = (lines) => [{ listen: 'test', script: { type: 'text/javascript', exec: lines } }];

const NOAUTH = { type: 'noauth' };

const item = (name, method, url, o = {}) => ({
  name,
  event: o.test ? script(o.test) : undefined,
  request: {
    method,
    auth: o.auth,
    header: [...(o.headers || []), ...(o.body && o.body.mode === 'raw' ? [{ key: 'Content-Type', value: 'application/json' }] : [])],
    body: o.body,
    url,
  },
});

const employee = (suffix = '') => ({
  firstName: 'Asha',
  lastName: 'Verma',
  email: `asha.${suffix}{{$timestamp}}@example.com`,
  phone: '+91-9876543210',
  department: 'Engineering',
  position: 'Backend Developer',
  salary: 850000,
  dateOfJoining: '2026-01-15',
});

const expectStatus = (code) => `pm.test('Status is ${code}', () => pm.response.to.have.status(${code}));`;

// CRUD requests (inherit auth from their folder)
const crud = (extraHeaders = []) => [
  item('Who am I', 'GET', '{{baseUrl}}/auth/whoami', {
    headers: extraHeaders,
    test: [expectStatus(200), "pm.test('Shows auth method', () => pm.expect(pm.response.json().data.method).to.be.a('string'));"],
  }),
  item('Create employee', 'POST', '{{baseUrl}}/api/employees', {
    headers: extraHeaders,
    body: jsonBody(employee()),
    test: [expectStatus(201), "pm.collectionVariables.set('employeeId', pm.response.json().data.id);"],
  }),
  item('List employees', 'GET', '{{baseUrl}}/api/employees?page=1&limit=10&sort=-createdAt', {
    headers: extraHeaders,
    test: [expectStatus(200)],
  }),
  item('Get employee by id', 'GET', '{{baseUrl}}/api/employees/{{employeeId}}', { headers: extraHeaders, test: [expectStatus(200)] }),
  item('Replace employee (PUT)', 'PUT', '{{baseUrl}}/api/employees/{{employeeId}}', {
    headers: extraHeaders,
    body: jsonBody({ ...employee('put.'), position: 'Senior Backend Developer', salary: 1100000 }),
    test: [expectStatus(200)],
  }),
  item('Update employee (PATCH)', 'PATCH', '{{baseUrl}}/api/employees/{{employeeId}}', {
    headers: extraHeaders,
    body: jsonBody({ department: 'Platform', isActive: true }),
    test: [expectStatus(200)],
  }),
  item('Delete employee', 'DELETE', '{{baseUrl}}/api/employees/{{employeeId}}', { headers: extraHeaders, test: [expectStatus(200)] }),
];

const setup = {
  name: '0. Setup – run these first',
  description: 'Register a user, then get a JWT, an opaque bearer token and an API key/secret. Each request saves its result into a collection variable.',
  auth: NOAUTH,
  item: [
    item('Register user', 'POST', '{{baseUrl}}/auth/register', {
      auth: NOAUTH,
      body: jsonBody({ username: '{{username}}', password: '{{password}}', email: 'demo@example.com' }),
      test: ["pm.test('Created (or already registered)', () => pm.expect(pm.response.code).to.be.oneOf([201, 409]));"],
    }),
    item('Login → JWT', 'POST', '{{baseUrl}}/auth/login', {
      auth: NOAUTH,
      body: jsonBody({ username: '{{username}}', password: '{{password}}' }),
      test: [expectStatus(200), "pm.collectionVariables.set('jwtToken', pm.response.json().access_token);"],
    }),
    item('Issue opaque bearer token', 'POST', '{{baseUrl}}/auth/token', {
      auth: NOAUTH,
      body: jsonBody({ username: '{{username}}', password: '{{password}}' }),
      test: [expectStatus(200), "pm.collectionVariables.set('bearerToken', pm.response.json().access_token);"],
    }),
    item('Create API key + secret', 'POST', '{{baseUrl}}/auth/api-keys', {
      auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{jwtToken}}', type: 'string' }] },
      body: jsonBody({ name: 'postman-client' }),
      test: [
        expectStatus(201),
        'const d = pm.response.json().data;',
        "pm.collectionVariables.set('apiKey', d.apiKey);",
        "pm.collectionVariables.set('apiSecret', d.apiSecret);",
      ],
    }),
  ],
};

const basic = {
  name: '1. Basic Authentication',
  description: 'Authorization: Basic base64(username:password)',
  auth: {
    type: 'basic',
    basic: [
      { key: 'username', value: '{{username}}', type: 'string' },
      { key: 'password', value: '{{password}}', type: 'string' },
    ],
  },
  item: crud(),
};

const bearer = {
  name: '2. Bearer Token (opaque)',
  description: 'Authorization: Bearer tok_… (issued by POST /auth/token, stored hashed in MongoDB)',
  auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{bearerToken}}', type: 'string' }] },
  item: crud(),
};

const jwt = {
  name: '3. JWT',
  description: 'Authorization: Bearer <jwt> (signed with JWT_SECRET, issued by POST /auth/login)',
  auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{jwtToken}}', type: 'string' }] },
  item: crud(),
};

const oauth = {
  name: '4. OAuth 2.0',
  description: 'Get an access token from /oauth/token, then it is sent as Authorization: Bearer oat_…. client_id / client_secret = API key / secret from the Setup folder.',
  auth: {
    type: 'oauth2',
    oauth2: [
      { key: 'accessToken', value: '{{oauthToken}}', type: 'string' },
      { key: 'tokenType', value: 'Bearer', type: 'string' },
      { key: 'addTokenTo', value: 'header', type: 'string' },
    ],
  },
  item: [
    item('Get token – client_credentials', 'POST', '{{baseUrl}}/oauth/token', {
      auth: NOAUTH,
      body: formBody([
        ['grant_type', 'client_credentials'],
        ['client_id', '{{apiKey}}'],
        ['client_secret', '{{apiSecret}}'],
        ['scope', 'employees:read employees:write'],
      ]),
      test: [expectStatus(200), "pm.collectionVariables.set('oauthToken', pm.response.json().access_token);"],
    }),
    item('Get token – password grant', 'POST', '{{baseUrl}}/oauth/token', {
      auth: NOAUTH,
      body: formBody([
        ['grant_type', 'password'],
        ['username', '{{username}}'],
        ['password', '{{password}}'],
        ['scope', 'employees:read employees:write'],
      ]),
      test: [expectStatus(200), "pm.collectionVariables.set('oauthToken', pm.response.json().access_token);"],
    }),
    item('Get read-only token (scope demo)', 'POST', '{{baseUrl}}/oauth/token', {
      auth: NOAUTH,
      body: formBody([
        ['grant_type', 'client_credentials'],
        ['client_id', '{{apiKey}}'],
        ['client_secret', '{{apiSecret}}'],
        ['scope', 'employees:read'],
      ]),
      test: [expectStatus(200), "pm.collectionVariables.set('oauthReadOnlyToken', pm.response.json().access_token);"],
    }),
    ...crud(),
    item('Create employee with READ-ONLY token → 403', 'POST', '{{baseUrl}}/api/employees', {
      auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{oauthReadOnlyToken}}', type: 'string' }] },
      body: jsonBody(employee('ro.')),
      test: [expectStatus(403)],
    }),
  ],
};

const apiKeyHeaders = [
  { key: 'x-api-key', value: '{{apiKey}}' },
  { key: 'x-api-secret', value: '{{apiSecret}}' },
];
const apikey = {
  name: '5. API Key + Secret',
  description: 'Headers: x-api-key and x-api-secret',
  auth: NOAUTH,
  item: crud(apiKeyHeaders),
};

const negative = {
  name: '6. Negative tests',
  auth: NOAUTH,
  item: [
    item('No credentials → 401', 'GET', '{{baseUrl}}/api/employees', { auth: NOAUTH, test: [expectStatus(401)] }),
    item('Wrong password (Basic) → 401', 'GET', '{{baseUrl}}/api/employees', {
      auth: { type: 'basic', basic: [{ key: 'username', value: '{{username}}', type: 'string' }, { key: 'password', value: 'wrong', type: 'string' }] },
      test: [expectStatus(401)],
    }),
    item('Tampered JWT → 401', 'GET', '{{baseUrl}}/api/employees', {
      auth: { type: 'bearer', bearer: [{ key: 'token', value: 'eyJhbGciOiJIUzI1NiJ9.e30.invalid', type: 'string' }] },
      test: [expectStatus(401)],
    }),
    item('Wrong API secret → 401', 'GET', '{{baseUrl}}/api/employees', {
      auth: NOAUTH,
      headers: [{ key: 'x-api-key', value: '{{apiKey}}' }, { key: 'x-api-secret', value: 'sk_wrong' }],
      test: [expectStatus(401)],
    }),
  ],
};

const collection = {
  info: {
    name: 'Employee CRUD API',
    description: 'Employee CRUD with Basic, Bearer, JWT, OAuth 2.0 and API key/secret authentication.\n\nRun folder "0. Setup" first, then any of folders 1–5.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000' },
    { key: 'username', value: 'demo_user' },
    { key: 'password', value: 'Passw0rd!123' },
    { key: 'jwtToken', value: '' },
    { key: 'bearerToken', value: '' },
    { key: 'oauthToken', value: '' },
    { key: 'oauthReadOnlyToken', value: '' },
    { key: 'apiKey', value: '' },
    { key: 'apiSecret', value: '' },
    { key: 'employeeId', value: '' },
  ],
  item: [setup, basic, bearer, jwt, oauth, apikey, negative],
};

const out = path.join(__dirname, '..', 'postman', 'Employee-API.postman_collection.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(collection, null, 2));
console.log('Wrote', out);
