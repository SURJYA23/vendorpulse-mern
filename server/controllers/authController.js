const crypto = require('crypto');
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
 * Constant-time string comparison to avoid timing attacks on invite codes.
 */
const isValidInviteCode = (provided, expected) => {
  if (typeof provided !== 'string' || typeof expected !== 'string' || !expected) {
    return false;
  }
  const a = Buffer.from(provided.trim());
  const b = Buffer.from(expected.trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

/**
 * Shared validation + account creation helper.
 * Role is always supplied by the server route handler, never by req.body.
 */
const createAccount = async ({ name, email, password, role }, res, next) => {
  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !name.trim() ||
    !email.trim() ||
    !password
  ) {
    return next(
      createHttpError(400, 'Name, email, and password are required', 'MISSING_FIELDS')
    );
  }

  if (password.length < 6) {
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
    role,
  });

  const token = signToken(user);

  return res.status(201).json({
    token,
    user: sanitizeUser(user),
  });
};

/**
 * POST /api/auth/register
 * Public customer-only registration. Caller-supplied `role` values are ignored
 * to prevent self-assigned privilege escalation (CWE-269).
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    return await createAccount({ name, email, password, role: 'customer' }, res, next);
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/register-vendor
 * Vendor registration. Enforces VENDOR_INVITE_CODE only when REQUIRE_VENDOR_INVITE=true.
 * In local/demo mode (default), new shop owners can register directly as vendors.
 */
const registerVendor = async (req, res, next) => {
  try {
    const requireInvite = process.env.REQUIRE_VENDOR_INVITE === 'true';
    const { name, email, password, inviteCode } = req.body;

    if (requireInvite) {
      const configuredCode = process.env.VENDOR_INVITE_CODE;
      if (!configuredCode) {
        return next(
          createHttpError(
            503,
            'Vendor self-registration is currently disabled.',
            'VENDOR_SIGNUP_DISABLED'
          )
        );
      }

      if (!isValidInviteCode(inviteCode, configuredCode)) {
        return next(
          createHttpError(
            403,
            'Valid vendor invite code is required to register as a vendor.',
            'INVALID_INVITE_CODE'
          )
        );
      }
    }

    return await createAccount({ name, email, password, role: 'vendor' }, res, next);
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
    const { email, password, role } = req.body;

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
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

    // Enforce selected login tab role when provided by the client
    if (role !== undefined && role !== null && role !== '') {
      const requestedRole = String(role).trim().toLowerCase();
      if (['customer', 'vendor'].includes(requestedRole) && user.role !== requestedRole) {
        const expectedTab = user.role === 'vendor' ? 'Vendor Login' : 'Customer Login';
        return next(
          createHttpError(
            403,
            `This account is registered as a ${user.role}. Please switch to the ${expectedTab} tab.`,
            'ROLE_MISMATCH'
          )
        );
      }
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

module.exports = { register, registerVendor, login };
