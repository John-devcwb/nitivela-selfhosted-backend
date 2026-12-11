// Credentials and tokens must never reach the logs.
export const LOGGER_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.localPasswordHash',
  '*.token',
  '*.authorization',
  '*.codeHash',
];
