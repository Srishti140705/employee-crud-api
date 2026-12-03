// OpenAPI 3.0 specification, served by Swagger UI at /api-docs
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ 'application/json': { schema } });

const errorResponse = (description) => ({ description, content: json(ref('Error')) });
const R401 = errorResponse('Missing or invalid credentials');
const R403 = errorResponse('Authenticated, but the token / key lacks the required scope');
const R404 = errorResponse('Employee not found');
const R400 = errorResponse('Validation error / malformed id');

// Any ONE of these is enough (OR). The API key + secret pair must be sent together (AND).
const security = (scope) => [
  { basicAuth: [] },
  { bearerAuth: [] },
  { jwtAuth: [] },
  { oauth2ClientCredentials: [scope] },
  { oauth2Password: [scope] },
  { apiKeyAuth: [], apiSecretAuth: [] },
];

const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  description: 'Employee id (MongoDB ObjectId)',
  schema: { type: 'string', example: '665f1c2e8a1b2c3d4e5f6a7b' },
};

const employeeBody = (required) => ({
  required: true,
  content: json(required ? ref('EmployeeInput') : ref('EmployeePatch')),
});

const employeeResponse = (description) => ({
  description,
  content: json({
    type: 'object',
    properties: { success: { type: 'boolean', example: true }, data: ref('Employee') },
  }),
});

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Employee CRUD API',
    version: '1.0.0',
    description: [
      'Employee management API built with **Express**, **Node.js** and **MongoDB**.',
      '',
      '### Authentication – five methods, use any one',
      '| Method | How to get credentials | How to send |',
      '|---|---|---|',
      '| Basic | `POST /auth/register` | `Authorization: Basic base64(user:pass)` |',
      '| Bearer token | `POST /auth/token` (opaque `tok_…`) | `Authorization: Bearer tok_…` |',
      '| JWT | `POST /auth/login` | `Authorization: Bearer <jwt>` |',
      '| OAuth 2.0 | `POST /oauth/token` (`client_credentials` or `password`) | `Authorization: Bearer oat_…` |',
      '| API key + secret | `POST /auth/api-keys` | `x-api-key` + `x-api-secret` headers |',
      '',
      'Click **Authorize** (top right) to try each method. The OAuth 2.0 `client_id` / `client_secret` are the **API key / secret** from `POST /auth/api-keys`.',
      '',
      'Call `GET /auth/whoami` to see which method authenticated your request.',
    ].join('\n'),
  },
  servers: [{ url: '/', description: 'Current host' }],
  tags: [
    { name: 'Health' },
    { name: 'Auth', description: 'Register users and obtain credentials' },
    { name: 'OAuth 2.0', description: 'Token endpoint' },
    { name: 'Employees', description: 'CRUD – secured by any of the 5 methods' },
  ],
  components: {
    securitySchemes: {
      basicAuth: { type: 'http', scheme: 'basic', description: 'Username + password of a registered user' },
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        description: 'Opaque bearer token (`tok_…`) from `POST /auth/token`',
      },
      jwtAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT from `POST /auth/login`',
      },
      oauth2ClientCredentials: {
        type: 'oauth2',
        description: 'client_id = API key, client_secret = API secret',
        flows: {
          clientCredentials: {
            tokenUrl: '/oauth/token',
            scopes: {
              'employees:read': 'Read employees',
              'employees:write': 'Create, update and delete employees',
            },
          },
        },
      },
      oauth2Password: {
        type: 'oauth2',
        description: 'Resource-owner password grant (username + password of a registered user)',
        flows: {
          password: {
            tokenUrl: '/oauth/token',
            scopes: {
              'employees:read': 'Read employees',
              'employees:write': 'Create, update and delete employees',
            },
          },
        },
      },
      apiKeyAuth: { type: 'apiKey', in: 'header', name: 'x-api-key', description: 'API key (`ak_…`)' },
      apiSecretAuth: { type: 'apiKey', in: 'header', name: 'x-api-secret', description: 'API secret (`sk_…`) – send together with x-api-key' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Employee not found' },
          details: {
            type: 'array',
            items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } },
          },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string', example: 'demo_user' },
          password: { type: 'string', format: 'password', minLength: 6, example: 'Passw0rd!123' },
          email: { type: 'string', format: 'email', example: 'demo@example.com' },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string', example: 'demo_user' },
          password: { type: 'string', format: 'password', example: 'Passw0rd!123' },
        },
      },
      TokenResponse: {
        type: 'object',
        properties: {
          access_token: { type: 'string' },
          token_type: { type: 'string', example: 'Bearer' },
          expires_in: { type: 'integer', example: 3600 },
          scope: { type: 'string', example: 'employees:read employees:write' },
        },
      },
      ApiKeyRequest: {
        type: 'object',
        properties: { name: { type: 'string', example: 'reporting-service' } },
      },
      ApiKeyResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              apiKey: { type: 'string', example: 'ak_1a2b3c…' },
              apiSecret: { type: 'string', example: 'sk_9f8e7d…' },
              scopes: { type: 'array', items: { type: 'string' } },
              note: { type: 'string' },
            },
          },
        },
      },
      EmployeeInput: {
        type: 'object',
        required: ['firstName', 'lastName', 'email', 'department', 'position', 'salary'],
        properties: {
          firstName: { type: 'string', example: 'Asha' },
          lastName: { type: 'string', example: 'Verma' },
          email: { type: 'string', format: 'email', example: 'asha.verma@example.com' },
          phone: { type: 'string', example: '+91-9876543210' },
          department: { type: 'string', example: 'Engineering' },
          position: { type: 'string', example: 'Backend Developer' },
          salary: { type: 'number', minimum: 0, example: 850000 },
          dateOfJoining: { type: 'string', format: 'date', example: '2026-01-15' },
          isActive: { type: 'boolean', default: true },
        },
      },
      EmployeePatch: {
        type: 'object',
        description: 'Any subset of the employee fields',
        properties: {
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string' },
          department: { type: 'string' },
          position: { type: 'string' },
          salary: { type: 'number', minimum: 0 },
          dateOfJoining: { type: 'string', format: 'date' },
          isActive: { type: 'boolean' },
        },
        example: { position: 'Senior Backend Developer', salary: 1100000 },
      },
      Employee: {
        allOf: [
          ref('EmployeeInput'),
          {
            type: 'object',
            properties: {
              id: { type: 'string', example: '665f1c2e8a1b2c3d4e5f6a7b' },
              createdAt: { type: 'string', format: 'date-time' },
              updatedAt: { type: 'string', format: 'date-time' },
            },
          },
        ],
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Liveness check',
        responses: { 200: { description: 'API is up' } },
      },
    },

    /* ---------------------------- Auth ---------------------------- */
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a user (used by Basic, Bearer, JWT and OAuth password grant)',
        requestBody: { required: true, content: json(ref('RegisterRequest')) },
        responses: {
          201: { description: 'User created' },
          400: R400,
          409: errorResponse('Username already taken'),
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in and receive a JWT',
        requestBody: { required: true, content: json(ref('LoginRequest')) },
        responses: {
          200: { description: 'JWT issued', content: json(ref('TokenResponse')) },
          401: R401,
        },
      },
    },
    '/auth/token': {
      post: {
        tags: ['Auth'],
        summary: 'Issue an opaque bearer token (tok_…) stored server-side',
        requestBody: { required: true, content: json(ref('LoginRequest')) },
        responses: {
          200: { description: 'Bearer token issued', content: json(ref('TokenResponse')) },
          401: R401,
        },
      },
    },
    '/auth/api-keys': {
      post: {
        tags: ['Auth'],
        summary: 'Create an API key + secret (secret is shown only once)',
        description: 'Requires any valid authentication, e.g. the JWT from `/auth/login`.',
        security: security('employees:write'),
        requestBody: { required: false, content: json(ref('ApiKeyRequest')) },
        responses: { 201: { description: 'Key pair created', content: json(ref('ApiKeyResponse')) }, 401: R401 },
      },
    },
    '/auth/whoami': {
      get: {
        tags: ['Auth'],
        summary: 'Which authentication method did I use?',
        security: security('employees:read'),
        responses: { 200: { description: 'Caller identity' }, 401: R401 },
      },
    },

    /* ---------------------------- OAuth ---------------------------- */
    '/oauth/token': {
      post: {
        tags: ['OAuth 2.0'],
        summary: 'OAuth 2.0 token endpoint',
        description:
          'Supports `client_credentials` (client_id/secret = API key/secret) and `password` grants. ' +
          'Client credentials may be sent in the body or as an HTTP Basic header.',
        requestBody: {
          required: true,
          content: {
            'application/x-www-form-urlencoded': {
              schema: {
                type: 'object',
                required: ['grant_type'],
                properties: {
                  grant_type: { type: 'string', enum: ['client_credentials', 'password'] },
                  client_id: { type: 'string', description: 'API key' },
                  client_secret: { type: 'string', description: 'API secret' },
                  username: { type: 'string', description: 'password grant only' },
                  password: { type: 'string', description: 'password grant only' },
                  scope: { type: 'string', example: 'employees:read employees:write' },
                },
              },
            },
            'application/json': {
              schema: {
                type: 'object',
                required: ['grant_type'],
                properties: {
                  grant_type: { type: 'string', enum: ['client_credentials', 'password'] },
                  client_id: { type: 'string' },
                  client_secret: { type: 'string' },
                  username: { type: 'string' },
                  password: { type: 'string' },
                  scope: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Access token issued', content: json(ref('TokenResponse')) },
          400: { description: 'invalid_grant / invalid_scope / unsupported_grant_type' },
          401: { description: 'invalid_client' },
        },
      },
    },

    /* --------------------------- Employees -------------------------- */
    '/api/employees': {
      get: {
        tags: ['Employees'],
        summary: 'List employees (pagination, filter, search, sort)',
        security: security('employees:read'),
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } },
          { name: 'department', in: 'query', schema: { type: 'string' }, description: 'Exact match, case-insensitive' },
          { name: 'isActive', in: 'query', schema: { type: 'boolean' } },
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Matches name, email or position' },
          { name: 'sort', in: 'query', schema: { type: 'string', example: '-salary' }, description: 'Field name, prefix with - for descending' },
        ],
        responses: {
          200: {
            description: 'Paginated list',
            content: json({
              type: 'object',
              properties: {
                success: { type: 'boolean' },
                data: { type: 'array', items: ref('Employee') },
                meta: {
                  type: 'object',
                  properties: {
                    page: { type: 'integer' },
                    limit: { type: 'integer' },
                    total: { type: 'integer' },
                    pages: { type: 'integer' },
                  },
                },
              },
            }),
          },
          401: R401,
          403: R403,
        },
      },
      post: {
        tags: ['Employees'],
        summary: 'Create an employee',
        security: security('employees:write'),
        requestBody: employeeBody(true),
        responses: {
          201: employeeResponse('Employee created'),
          400: R400,
          401: R401,
          403: R403,
          409: errorResponse('Email already exists'),
        },
      },
    },
    '/api/employees/{id}': {
      get: {
        tags: ['Employees'],
        summary: 'Get one employee',
        security: security('employees:read'),
        parameters: [idParam],
        responses: { 200: employeeResponse('The employee'), 400: R400, 401: R401, 403: R403, 404: R404 },
      },
      put: {
        tags: ['Employees'],
        summary: 'Replace an employee (all mandatory fields required)',
        security: security('employees:write'),
        parameters: [idParam],
        requestBody: employeeBody(true),
        responses: { 200: employeeResponse('Updated employee'), 400: R400, 401: R401, 403: R403, 404: R404, 409: errorResponse('Email already exists') },
      },
      patch: {
        tags: ['Employees'],
        summary: 'Partially update an employee',
        security: security('employees:write'),
        parameters: [idParam],
        requestBody: employeeBody(false),
        responses: { 200: employeeResponse('Updated employee'), 400: R400, 401: R401, 403: R403, 404: R404, 409: errorResponse('Email already exists') },
      },
      delete: {
        tags: ['Employees'],
        summary: 'Delete an employee',
        security: security('employees:write'),
        parameters: [idParam],
        responses: { 200: employeeResponse('Deleted employee'), 400: R400, 401: R401, 403: R403, 404: R404 },
      },
    },
  },
};
