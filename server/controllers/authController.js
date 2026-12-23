const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { createHttpError } = require('../middleware/errorHandler');

// Shape user objects returned to clients so password hashes are never exposed
const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

const signToken = (user) =>
  jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      name: user.name,
      email: user.email,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

/**
 * POST /api/auth/register
 * Creates a new customer or vendor account and returns a signed JWT.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return next(
        createHttpError(400, 'Name, email, and password are required', 'MISSING_FIELDS')
      );
    }

    if (typeof password !== 'string' || password.length < 6) {
      return next(
        createHttpError(400, 'Password must be at least 6 characters', 'WEAK_PASSWORD')
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return next(
        createHttpError(409, 'An account with this email already exists', 'EMAIL_EXISTS')
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: role || 'customer',
    });

    const token = signToken(user);

    return res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/login
 * Authenticates credentials and returns a signed JWT + user profile.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return next(
        createHttpError(400, 'Email and password are required', 'MISSING_FIELDS')
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Use the same error message for unknown email and wrong password
    if (!user) {
      return next(createHttpError(401, 'Invalid email or password', 'INVALID_CREDENTIALS'));
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return next(createHttpError(401, 'Invalid email or password', 'INVALID_CREDENTIALS'));
    }

    const token = signToken(user);

    return res.status(200).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = { register, login };
