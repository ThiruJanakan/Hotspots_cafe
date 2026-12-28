const AppError = require('../utils/AppError');

function notFoundHandler(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload in request body' });
  }

  if (err.isOperational) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
      ...(err.code ? { code: err.code } : {})
    });
  }

  // Handle common MySQL constraint errors gracefully (soft handling)
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      error: 'A record with this unique identifier already exists.'
    });
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
    return res.status(400).json({
      error: 'Referenced record does not exist.'
    });
  }

  console.error('Unhandled Server Error:', err);
  return res.status(500).json({
    error: 'An unexpected server error occurred. Please try again.'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
