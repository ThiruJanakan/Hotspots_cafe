const AuthService = require('../services/AuthService');

class AuthController {
  static async login(req, res, next) {
    try {
      const result = await AuthService.login(req.body || {});
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async me(req, res, next) {
    try {
      const user = await AuthService.getMe(req.user.id);
      res.status(200).json({ user });
    } catch (error) {
      next(error);
    }
  }

  static async logout(req, res) {
    res.status(200).json({ message: 'Signed out successfully.' });
  }

  static async changePassword(req, res, next) {
    try {
      const result = await AuthService.changePassword(req.user.id, req.body || {});
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async listUsers(req, res, next) {
    try {
      const includeDeleted = req.query.includeDeleted === 'true';
      const users = await AuthService.listUsers({ includeDeleted });
      res.status(200).json(users);
    } catch (error) {
      next(error);
    }
  }

  static async createUser(req, res, next) {
    try {
      const user = await AuthService.createUser(req.body || {});
      res.status(201).json({ message: 'User created successfully', user });
    } catch (error) {
      next(error);
    }
  }

  static async updateUser(req, res, next) {
    try {
      const user = await AuthService.updateUser(req.params.id, req.user.id, req.body || {});
      res.status(200).json({ message: 'User updated successfully', user });
    } catch (error) {
      next(error);
    }
  }

  static async updateUserStatus(req, res, next) {
    try {
      const user = await AuthService.setUserStatus(req.params.id, req.user.id, req.body || {});
      res.status(200).json({ message: 'User status updated', user });
    } catch (error) {
      next(error);
    }
  }

  static async deleteUser(req, res, next) {
    try {
      const result = await AuthService.deleteUser(req.params.id, req.user.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async restoreUser(req, res, next) {
    try {
      const user = await AuthService.restoreUser(req.params.id);
      res.status(200).json({ message: 'User restored successfully', user });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = AuthController;
