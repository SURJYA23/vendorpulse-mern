const express = require('express');
const { register, registerVendor, login } = require('../controllers/authController');

const router = express.Router();

// POST /api/auth/register (public customer-only provisioning)
router.post('/register', register);

// POST /api/auth/register-vendor (gated by server-side VENDOR_INVITE_CODE)
router.post('/register-vendor', registerVendor);

// POST /api/auth/login
router.post('/login', login);

module.exports = router;
