import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const response = {
    success: false,
    message: status >= 500 && env.NODE_ENV === 'production'
      ? 'Internal server error.'
      : err.message || 'Internal server error.',
  };

  if (env.NODE_ENV === 'development' && status >= 500 && err.stack) {
    response.stack = err.stack;
  }

  res.status(status).json(response);
}
