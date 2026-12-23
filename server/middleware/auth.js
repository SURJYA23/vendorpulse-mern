const jwt = require('jsonwebtoken');

/**
 * Verifies the Bearer JWT from the Authorization header
 * and attaches the decoded user payload to req.user.
 */
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authentication required. Provide a Bearer token.',
      error: 'MISSING_TOKEN',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Stateless auth: downstream handlers read req.user.id and req.user.role
    req.user = {
      id: decoded.id,
      role: decoded.role,
      name: decoded.name,
      email: decoded.email,
    };
    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Restricts route access to users with one of the specified roles.
 * Must be placed after `protect` in the middleware chain.
 */
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      message: 'Authentication required.',
      error: 'UNAUTHORIZED',
    });
  }

  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      message: `Access denied. Required role: ${roles.join(' or ')}.`,
      error: 'FORBIDDEN',
    });
  }

  return next();
};

module.exports = { protect, requireRole };
