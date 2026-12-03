require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');

const swaggerSpec = require('./config/swagger');
const { notFound, errorHandler } = require('./middleware/errorHandler');

if (!process.env.JWT_SECRET) {
  console.warn('WARNING: JWT_SECRET is not set – using an insecure development default.');
  process.env.JWT_SECRET = 'dev-only-insecure-secret';
}

const app = express();

// On Vercel the Swagger UI assets come from a CDN, so they must be allowed by the CSP.
const ON_VERCEL = Boolean(process.env.VERCEL);
const CDN = 'https://unpkg.com';

app.use(
  helmet({
    // Safari refuses http://localhost assets when "upgrade-insecure-requests" is on
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'upgrade-insecure-requests': null,
        ...(ON_VERCEL
          ? {
              'script-src': ["'self'", "'unsafe-inline'", CDN],
              'style-src': ["'self'", "'unsafe-inline'", CDN],
              'img-src': ["'self'", 'data:', CDN],
              'worker-src': ["'self'", 'blob:'],
            }
          : {}),
      },
    },
  })
);
app.use(cors());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false })); // needed for /oauth/token form posts

app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// Raw OpenAPI document
app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));

// Swagger UI.
// Locally, swagger-ui-express serves the assets itself.
// On Vercel it cannot (serverless functions do not serve its static files), so
// the page is rendered from the CDN build of Swagger UI against /api-docs.json.
if (ON_VERCEL) {
  const docsPage = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Employee API Docs</title>
    <link rel="stylesheet" href="${CDN}/swagger-ui-dist@5.17.14/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="${CDN}/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script>
    <script src="${CDN}/swagger-ui-dist@5.17.14/swagger-ui-standalone-preset.js"></script>
    <script>
      window.ui = SwaggerUIBundle({
        url: '/api-docs.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: 'StandaloneLayout',
      });
    </script>
  </body>
</html>`;
  app.get(['/api-docs', '/api-docs/'], (_req, res) => res.type('html').send(docsPage));
} else {
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: 'Employee API Docs',
      swaggerOptions: { persistAuthorization: true },
    })
  );
}

app.use('/auth', require('./routes/auth'));
app.use('/oauth', require('./routes/oauth'));
app.use('/api/employees', require('./routes/employees'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
