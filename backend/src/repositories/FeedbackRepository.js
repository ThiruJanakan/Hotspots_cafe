const db = require('../config/db');

class FeedbackRepository {
  static async create({ customerName, email, rating, qualityRating, serviceRating, cleanlinessRating, comment }) {
    const [result] = await db.query(
      `INSERT INTO feedback (customer_name, email, rating, quality_rating, service_rating, cleanliness_rating, comment)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [customerName, email, rating, qualityRating, serviceRating, cleanlinessRating, comment]
    );
    const [rows] = await db.query('SELECT * FROM feedback WHERE id = ?', [result.insertId]);
    return rows[0];
  }

  static async getAll({ includeDeleted = false } = {}) {
    const whereClause = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
    const [rows] = await db.query(
      `SELECT * FROM feedback ${whereClause} ORDER BY created_at DESC LIMIT 100`
    );
    return rows;
  }

  static async getById(id) {
    const [rows] = await db.query('SELECT * FROM feedback WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  }

  static async softDelete(id) {
    await db.query('UPDATE feedback SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    return true;
  }

  static async restore(id) {
    await db.query('UPDATE feedback SET deleted_at = NULL WHERE id = ?', [id]);
    return this.getById(id);
  }
}

module.exports = FeedbackRepository;
