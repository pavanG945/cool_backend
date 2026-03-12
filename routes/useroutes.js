const express = require('express');
const router = express.Router();
const { 
  loginUser, 
  adminLogin,
  getAllUsers,
  toggleAdminStatus,
  registerUser,
  requestPasswordReset,
  resetPasswordWithCode,
  getMe
} = require('../controllers/usercontroller');
const { authMiddleware, adminMiddleware } = require('../middleware/authMiddleware');

// GET /api/users (Returns all users, Admin Only)
router.get('/', authMiddleware, adminMiddleware, getAllUsers);

// GET /api/users/me (Returns current user from token)
router.get('/me', authMiddleware, getMe);

// PUT /api/users/:id/admin (Toggles Admin boolean, Admin Only)
router.put('/:id/admin', authMiddleware, adminMiddleware, toggleAdminStatus);

// POST /api/users/login
router.post('/login', loginUser);

// POST /api/users/admin-login
router.post('/admin-login', adminLogin);

// POST /api/users/register
router.post('/register', registerUser);

// POST /api/users/forgot-password
router.post('/forgot-password', requestPasswordReset);

// POST /api/users/reset-password
router.post('/reset-password', resetPasswordWithCode);

module.exports = router;
