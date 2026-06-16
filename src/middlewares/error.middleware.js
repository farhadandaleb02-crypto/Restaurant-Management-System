function notFoundHandler(req, res, next) {
  res.status(404);

  if (req.originalUrl.startsWith('/api')) {
    return res.json({ message: 'Not found' });
  }

  return res.render('error', { title: 'Not Found', message: 'Page not found.' });
}

function errorHandler(error, req, res, next) {
  const statusCode = error.statusCode || 500;

  if (req.originalUrl.startsWith('/api')) {
    return res.status(statusCode).json({ message: error.message || 'Server error' });
  }

  return res.status(statusCode).render('error', {
    title: 'Error',
    message: error.message || 'Something went wrong.',
  });
}

module.exports = { errorHandler, notFoundHandler };
