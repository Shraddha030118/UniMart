const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const controller = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message: 'Too many authentication attempts. Try again later.' } });
const resetLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message: 'Too many password-reset attempts. Try again later.' } });
router.post('/register', authLimiter, controller.register);
router.post('/login', authLimiter, controller.login);
router.get('/me', protect, controller.me);
router.patch('/me', protect, controller.updateMe);
router.patch('/change-password', protect, authLimiter, controller.changePassword);
router.post('/forgot-password', resetLimiter, controller.forgotPassword);
router.post('/reset-password', resetLimiter, controller.resetPassword);
module.exports = router;
