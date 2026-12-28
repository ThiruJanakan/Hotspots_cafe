const AppError = require('../utils/AppError');
const { hashPassword, verifyPassword, signToken } = require('../utils/auth');
const {
  requireNonEmptyString,
  optionalString,
  requireEnum,
  requireBoolean,
  requirePositiveInt,
  requireEmail
} = require('../utils/validators');
const UserRepository = require('../repositories/UserRepository');

class AuthService {
  static sanitizeUser(user) {
    return {
      id: user.id,
      username: user.username,
      role: user.role,
      full_name: user.full_name || user.username,
      email: user.email || null,
      is_active: Boolean(user.is_active),
      created_at: user.created_at
    };
  }

  static async login(body) {
    const username = requireNonEmptyString(body.username, 'Username', { min: 2, max: 50 });
    const password = requireNonEmptyString(body.password, 'Password', { min: 1, max: 128 });

    const user = await UserRepository.findByUsername(username);
    if (!user || user.deleted_at) {
      throw new AppError(401, 'Invalid username or password.');
    }

    if (!user.is_active) {
      throw new AppError(403, 'This account has been deactivated. Contact a manager.');
    }

    const isValid = verifyPassword(password, user.password_hash);
    if (!isValid) {
      throw new AppError(401, 'Invalid username or password.');
    }

    const sanitized = this.sanitizeUser(user);
    const token = signToken({
      id: sanitized.id,
      username: sanitized.username,
      role: sanitized.role
    });

    return { token, user: sanitized };
  }

  static async getMe(userId) {
    const user = await UserRepository.findActiveById(userId);
    if (!user) {
      throw new AppError(401, 'Session no longer valid.');
    }
    return this.sanitizeUser(user);
  }

  static async changePassword(userId, body) {
    const currentPassword = requireNonEmptyString(body.currentPassword, 'Current password', { min: 1, max: 128 });
    const newPassword = requireNonEmptyString(body.newPassword, 'New password', { min: 6, max: 128 });

    if (currentPassword === newPassword) {
      throw new AppError(400, 'New password must be different from your current password.');
    }

    const user = await UserRepository.findByIdWithHash(userId);
    if (!user || user.deleted_at || !user.is_active) {
      throw new AppError(401, 'Account not found or inactive.');
    }

    if (!verifyPassword(currentPassword, user.password_hash)) {
      throw new AppError(400, 'Current password is incorrect.');
    }

    const newHash = hashPassword(newPassword);
    await UserRepository.updatePassword(userId, newHash);
    return { message: 'Password updated successfully.' };
  }

  static async listUsers({ includeDeleted = false } = {}) {
    return await UserRepository.getAll({ includeDeleted });
  }

  static async createUser(body) {
    const username = requireNonEmptyString(body.username, 'Username', { min: 3, max: 50 });
    if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
      throw new AppError(400, 'Username may only contain letters, numbers, dots, underscores, or hyphens.');
    }
    const password = requireNonEmptyString(body.password, 'Password', { min: 6, max: 128 });
    const role = requireEnum(body.role, 'Role', ['manager', 'staff'], 'staff');
    const fullName = optionalString(body.full_name, 'Full name', { max: 100, defaultValue: username });
    const email = body.email ? requireEmail(body.email, 'Email') : null;

    const existingUsername = await UserRepository.findByUsername(username);
    if (existingUsername) {
      throw new AppError(409, 'Username is already taken.');
    }
    if (email) {
      const existingEmail = await UserRepository.findByEmail(email);
      if (existingEmail) {
        throw new AppError(409, 'Email is already associated with another user.');
      }
    }

    const passwordHash = hashPassword(password);
    const created = await UserRepository.create({ username, passwordHash, role, fullName, email });
    return this.sanitizeUser(created);
  }

  static async updateUser(targetId, currentUserId, body) {
    const id = requirePositiveInt(targetId, 'User ID');
    const existing = await UserRepository.findByIdWithHash(id);
    if (!existing || existing.deleted_at) {
      throw new AppError(404, 'User not found or archived.');
    }

    const fullName = body.full_name !== undefined
      ? optionalString(body.full_name, 'Full name', { max: 100, defaultValue: existing.username })
      : existing.full_name;
    const email = body.email !== undefined
      ? (body.email === null || String(body.email).trim() === '' ? null : requireEmail(body.email, 'Email'))
      : existing.email;
    const role = body.role !== undefined
      ? requireEnum(body.role, 'Role', ['manager', 'staff'])
      : existing.role;
    const isActive = body.is_active !== undefined
      ? requireBoolean(body.is_active, 'is_active')
      : Boolean(existing.is_active);

    if (id === currentUserId && !isActive) {
      throw new AppError(400, 'You cannot deactivate your own active account.');
    }
    if (id === currentUserId && role !== existing.role) {
      throw new AppError(400, 'You cannot change your own role while logged in.');
    }

    if (existing.role === 'manager' && (role !== 'manager' || !isActive)) {
      const activeManagers = await UserRepository.countActiveManagers();
      if (activeManagers <= 1) {
        throw new AppError(400, 'Cannot demote or deactivate the last active manager.');
      }
    }

    if (email && email !== existing.email) {
      const dupEmail = await UserRepository.findByEmail(email);
      if (dupEmail && dupEmail.id !== id) {
        throw new AppError(409, 'Email is already associated with another user.');
      }
    }

    let passwordHash = null;
    if (body.password !== undefined && body.password !== null && String(body.password) !== '') {
      const newPw = requireNonEmptyString(body.password, 'Password', { min: 6, max: 128 });
      passwordHash = hashPassword(newPw);
    }

    const updated = await UserRepository.update(id, {
      fullName,
      email,
      role,
      isActive,
      passwordHash
    });
    return this.sanitizeUser(updated);
  }

  static async setUserStatus(targetId, currentUserId, body) {
    const id = requirePositiveInt(targetId, 'User ID');
    const isActive = requireBoolean(body.is_active, 'is_active');
    if (id === currentUserId && !isActive) {
      throw new AppError(400, 'You cannot deactivate your own active account.');
    }
    const existing = await UserRepository.findByIdWithHash(id);
    if (!existing || existing.deleted_at) {
      throw new AppError(404, 'User not found.');
    }
    if (existing.role === 'manager' && !isActive) {
      const activeManagers = await UserRepository.countActiveManagers();
      if (activeManagers <= 1) {
        throw new AppError(400, 'Cannot deactivate the last active manager.');
      }
    }
    const updated = await UserRepository.updateStatus(id, isActive);
    return this.sanitizeUser(updated);
  }

  static async deleteUser(targetId, currentUserId) {
    const id = requirePositiveInt(targetId, 'User ID');
    if (id === currentUserId) {
      throw new AppError(400, 'You cannot delete your own active account.');
    }
    const existing = await UserRepository.findByIdWithHash(id);
    if (!existing || existing.deleted_at) {
      throw new AppError(404, 'User not found.');
    }
    if (existing.role === 'manager' && existing.is_active) {
      const activeManagers = await UserRepository.countActiveManagers();
      if (activeManagers <= 1) {
        throw new AppError(400, 'Cannot archive the last active manager.');
      }
    }
    await UserRepository.softDelete(id);
    return { message: 'User soft-deleted successfully.' };
  }

  static async restoreUser(targetId) {
    const id = requirePositiveInt(targetId, 'User ID');
    const existing = await UserRepository.findByIdWithHash(id);
    if (!existing) {
      throw new AppError(404, 'User not found.');
    }
    const restored = await UserRepository.restore(id);
    return this.sanitizeUser(restored);
  }
}

module.exports = AuthService;
