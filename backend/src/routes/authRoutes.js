const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/AuthController');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');

router.post('/login', AuthController.login);
router.post('/logout', authenticate, AuthController.logout);
router.get('/me', authenticate, AuthController.me);
router.post('/change-password', authenticate, AuthController.changePassword);

// Staff & Manager user administration (Manager only)
router.get('/users', authenticate, authorizeRoles('manager'), AuthController.listUsers);
router.post('/users', authenticate, authorizeRoles('manager'), AuthController.createUser);
router.put('/users/:id', authenticate, authorizeRoles('manager'), AuthController.updateUser);
router.patch('/users/:id/status', authenticate, authorizeRoles('manager'), AuthController.updateUserStatus);
router.delete('/users/:id', authenticate, authorizeRoles('manager'), AuthController.deleteUser);
router.patch('/users/:id/restore', authenticate, authorizeRoles('manager'), AuthController.restoreUser);

module.exports = router;
