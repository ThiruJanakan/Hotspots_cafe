const db = require('../config/db');

class CategoryRepository {
  static async getAll({ includeDeleted = false } = {}) {
    const whereClause = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
    const [rows] = await db.query(`SELECT * FROM categories ${whereClause} ORDER BY name ASC`);
    return rows;
  }

  static async getById(id, { includeDeleted = true } = {}) {
    const whereClause = includeDeleted ? 'id = ?' : 'id = ? AND deleted_at IS NULL';
    const [rows] = await db.query(`SELECT * FROM categories WHERE ${whereClause} LIMIT 1`, [id]);
    return rows[0] || null;
  }

  static async findByName(name) {
    const [rows] = await db.query(
      'SELECT * FROM categories WHERE LOWER(name) = LOWER(?) LIMIT 1',
      [name]
    );
    return rows[0] || null;
  }

  static async create({ name, description }) {
    const [result] = await db.query(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [name, description]
    );
    return this.getById(result.insertId);
  }

  static async update(id, { name, description }) {
    await db.query(
      'UPDATE categories SET name = ?, description = ? WHERE id = ?',
      [name, description, id]
    );
    return this.getById(id);
  }

  static async softDelete(id) {
    await db.query('UPDATE categories SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    return true;
  }

  static async restore(id) {
    await db.query('UPDATE categories SET deleted_at = NULL WHERE id = ?', [id]);
    return this.getById(id);
  }
}

module.exports = CategoryRepository;
