// Scopes understood by the API. OAuth tokens and API keys carry these;
// Basic / Bearer / JWT callers get all of them.
const SCOPES = ['employees:read', 'employees:write'];

module.exports = { SCOPES };
