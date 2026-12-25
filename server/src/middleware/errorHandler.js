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
    message: err.type === 'entity.parse.failed' ? 'Invalid JSON body.' :
      status >= 500 && err.code !== 'DEMO_STORE_UNAVAILABLE'
        ? 'Internal server error.'
        : err.message || 'Internal server error.',
  };

  if (status >= 500) console.error('API failure:', req.method, status, err.code || err.name);
  res.status(status).json(response);
}
