# Employee CRUD API

REST API (no UI) for managing employees. **Express + Node.js + MongoDB (Mongoose)**, documented with **Swagger / OpenAPI 3**, secured with five interchangeable authentication methods.

## Quick start

```bash
npm install
cp .env.example .env        # set JWT_SECRET and MONGO_URI
npm start                   # or: npm run dev
```

- API: `http://localhost:3000`
- Swagger UI: `http://localhost:3000/api-docs`
- Raw spec: `http://localhost:3000/api-docs.json`

Needs MongoDB running locally, or set `MONGO_URI` to a MongoDB Atlas URI.

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | public | create a user |
| POST | `/auth/login` | public | get a **JWT** |
| POST | `/auth/token` | public | get an opaque **bearer token** |
| POST | `/auth/api-keys` | any | create **API key + secret** |
| GET | `/auth/whoami` | any | shows which auth method was used |
| POST | `/oauth/token` | client creds / user creds | **OAuth 2.0** token endpoint |
| POST | `/api/employees` | any (`employees:write`) | create |
| GET | `/api/employees` | any (`employees:read`) | list: `page, limit, department, isActive, search, sort` |
| GET | `/api/employees/:id` | any (`employees:read`) | read one |
| PUT | `/api/employees/:id` | any (`employees:write`) | replace (all mandatory fields) |
| PATCH | `/api/employees/:id` | any (`employees:write`) | partial update |
| DELETE | `/api/employees/:id` | any (`employees:write`) | delete |

## The five authentication methods

All employee routes accept **any one** of these. The middleware picks the method from the request:

| # | Method | Obtain | Send |
|---|---|---|---|
| 1 | Basic | register a user | `Authorization: Basic base64(username:password)` |
| 2 | Bearer token | `POST /auth/token` → `tok_…` (random, stored hashed in MongoDB, expires) | `Authorization: Bearer tok_…` |
| 3 | JWT | `POST /auth/login` → signed JWT (stateless, `JWT_SECRET`) | `Authorization: Bearer <jwt>` |
| 4 | OAuth 2.0 | `POST /oauth/token` with `client_credentials` or `password` grant → `oat_…` with scopes | `Authorization: Bearer oat_…` |
| 5 | API key + secret | `POST /auth/api-keys` (secret shown once, stored hashed) | `x-api-key` + `x-api-secret` headers |

OAuth `client_id` / `client_secret` are the **API key / secret** from method 5. OAuth tokens honour scopes (`employees:read`, `employees:write`), so a read-only token gets `403` on writes.

## Try it in Swagger

1. Open `/api-docs`, run `POST /auth/register`.
2. Click **Authorize** and fill in whichever scheme you want to test:
   - **basicAuth** → username + password
   - **bearerAuth** → token from `POST /auth/token`
   - **jwtAuth** → `access_token` from `POST /auth/login`
   - **oauth2ClientCredentials** → client_id = API key, client_secret = API secret (create them with `POST /auth/api-keys` first)
   - **oauth2Password** → username + password
   - **apiKeyAuth + apiSecretAuth** → both values
3. Call `GET /auth/whoami` to confirm the method, then use the Employees endpoints.

> Swagger UI sends every authorized scheme. If you want to test one method cleanly, **Logout** the others first.

## Try it in Postman

1. Import `postman/Employee-API.postman_collection.json`.
2. Run folder **0. Setup** (register → JWT → bearer token → API key/secret). Tokens are saved to collection variables automatically.
3. Run folders **1–5**; each has the same full CRUD flow using one auth method. Folder **6** checks that bad credentials return `401`.

Change `baseUrl` in the collection variables if the server isn't on `localhost:3000`. Regenerate the collection with `npm run postman`.

## curl cheat sheet

```bash
# register + JWT
curl -X POST localhost:3000/auth/register -H 'Content-Type: application/json' \
  -d '{"username":"demo_user","password":"Passw0rd!123"}'
JWT=$(curl -s -X POST localhost:3000/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"demo_user","password":"Passw0rd!123"}' | jq -r .access_token)

# 1 Basic
curl -u demo_user:Passw0rd!123 localhost:3000/api/employees
# 3 JWT
curl -H "Authorization: Bearer $JWT" localhost:3000/api/employees
# 5 API key + secret
curl -X POST localhost:3000/auth/api-keys -H "Authorization: Bearer $JWT"   # copy apiKey / apiSecret
curl -H 'x-api-key: ak_…' -H 'x-api-secret: sk_…' localhost:3000/api/employees
# 4 OAuth client credentials
curl -X POST localhost:3000/oauth/token -d grant_type=client_credentials \
  -d client_id=ak_… -d client_secret=sk_… -d 'scope=employees:read'
```

## Project layout

```
server.js                    # connects to MongoDB and starts the server
src/app.js                   # middleware, routes, Swagger UI
src/config/swagger.js        # OpenAPI 3 spec (all 5 security schemes)
src/middleware/auth.js       # authenticate (all 5 methods) + requireScope
src/models/                  # Employee, User, Token, ApiClient
src/controllers/             # employee, auth, oauth
src/routes/                  # /api/employees, /auth, /oauth
postman/                     # importable collection
```

## Security notes

- Passwords hashed with bcrypt; opaque tokens, OAuth tokens and API secrets are stored only as SHA-256 hashes; token documents auto-expire via a MongoDB TTL index.
- API secret comparison uses `crypto.timingSafeEqual`.
- Use a long random `JWT_SECRET` and serve over HTTPS in production. Basic auth and API secrets are only safe over TLS.
- Not included (add for production): rate limiting on `/auth/*` and `/oauth/token`, refresh tokens, token revocation, role-based access.
