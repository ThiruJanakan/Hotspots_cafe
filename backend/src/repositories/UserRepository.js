const db = require('../config/db');

class UserRepository {
  static async findByUsername(username) {
    const [rows] = await db.query(
      `SELECT id, username, password_hash, role, full_name, email, is_active, deleted_at, created_at
       FROM users
       WHERE LOWER(username) = LOWER(?)
       LIMIT 1`,
      [username]
    );
    return rows[0] || null;
  }

  static async findByEmail(email) {
    if (!email) return null;
    const [rows] = await db.query(
      `SELECT id, username, role, full_name, email, is_active, deleted_at
       FROM users
       WHERE LOWER(email) = LOWER(?)
       LIMIT 1`,
      [email]
    );
    return rows[0] || null;
  }

  static async findActiveById(id) {
    const [rows] = await db.query(
      `SELECT id, username, role, full_name, email, is_active, created_at
       FROM users
       WHERE id = ? AND deleted_at IS NULL AND is_active = TRUE
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async findByIdWithHash(id) {
    const [rows] = await db.query(
      `SELECT id, username, password_hash, role, full_name, email, is_active, deleted_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async getAll({ includeDeleted = false } = {}) {
    const whereClause = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
    const [rows] = await db.query(
      `SELECT id, username, role, full_name, email, is_active, deleted_at, created_at, updated_at
       FROM users
       ${whereClause}
       ORDER BY created_at DESC`
    );
    return rows;
  }

  static async create({ username, passwordHash, role, fullName, email }) {
    const [result] = await db.query(
      `INSERT INTO users (username, password_hash, role, full_name, email, is_active)
       VALUES (?, ?, ?, ?, ?, TRUE)`,
      [username, passwordHash, role, fullName, email]
    );
    return this.findActiveById(result.insertId);
  }

  static async update(id, { fullName, email, role, isActive, passwordHash }) {
    if (passwordHash) {
      await db.query(
        'UPDATE users SET full_name = ?, email = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?',
        [fullName, email, role, isActive, passwordHash, id]
      );
    } else {
      await db.query(
        'UPDATE users SET full_name = ?, email = ?, role = ?, is_active = ? WHERE id = ?',
        [fullName, email, role, isActive, id]
      );
    }
    return this.findByIdWithHash(id);
  }

  static async countActiveManagers() {
    const [[row]] = await db.query(
      "SELECT COUNT(*) AS cnt FROM users WHERE role = 'manager' AND is_active = TRUE AND deleted_at IS NULL"
    );
    return Number(row.cnt) || 0;
  }

  static async updatePassword(id, newPasswordHash) {
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [newPasswordHash, id]);
    return true;
  }

  static async updateStatus(id, isActive) {
    await db.query('UPDATE users SET is_active = ? WHERE id = ? AND deleted_at IS NULL', [isActive, id]);
    return this.findByIdWithHash(id);
  }

  static async softDelete(id) {
    await db.query('UPDATE users SET deleted_at = CURRENT_TIMESTAMP, is_active = FALSE WHERE id = ?', [id]);
    return true;
  }

  static async restore(id) {
    await db.query('UPDATE users SET deleted_at = NULL, is_active = TRUE WHERE id = ?', [id]);
    return this.findActiveById(id);
  }
}

module.exports = UserRepository;
