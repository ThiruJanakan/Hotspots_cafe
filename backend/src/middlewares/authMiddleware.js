const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/auth');
const UserRepository = require('../repositories/UserRepository');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required. Please sign in.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Authentication token is missing.');
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      throw new AppError(401, err.message === 'Token expired' ? 'Session expired. Please sign in again.' : 'Invalid authentication token.');
    }

    const user = await UserRepository.findActiveById(decoded.id);
    if (!user) {
      throw new AppError(401, 'User account is inactive or no longer exists.');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'You do not have permission to perform this action.'));
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorizeRoles
};
