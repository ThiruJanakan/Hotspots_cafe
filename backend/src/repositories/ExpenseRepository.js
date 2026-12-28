const db = require('../config/db');

class ExpenseRepository {
  static async getAll({
    startDate = null,
    endDate = null,
    category = null,
    search = null,
    includeDeleted = false
  } = {}) {
    const conditions = [];
    const params = [];

    if (!includeDeleted) {
      conditions.push('e.deleted_at IS NULL');
    }
    if (startDate) {
      conditions.push('e.expense_date >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('e.expense_date <= ?');
      params.push(endDate);
    }
    if (category) {
      conditions.push('LOWER(e.category) = LOWER(?)');
      params.push(category);
    }
    if (search) {
      conditions.push("(LOWER(e.title) LIKE LOWER(?) OR LOWER(COALESCE(e.vendor, '')) LIKE LOWER(?) OR LOWER(e.category) LIKE LOWER(?))");
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT
         e.id,
         e.title,
         e.category,
         e.amount,
         DATE_FORMAT(e.expense_date, '%Y-%m-%d') AS expense_date,
         e.vendor,
         e.payment_method,
         e.notes,
         e.created_by,
         e.deleted_at,
         e.created_at,
         e.updated_at,
         COALESCE(u.full_name, u.username, 'Manager') AS created_by_name
       FROM expenses e
       LEFT JOIN users u ON e.created_by = u.id
       ${whereClause}
       ORDER BY e.expense_date DESC, e.id DESC`,
      params
    );
    return rows;
  }

  static async getById(id, { includeDeleted = true } = {}) {
    const deletedFilter = includeDeleted ? '' : 'AND e.deleted_at IS NULL';
    const [rows] = await db.query(
      `SELECT
         e.id,
         e.title,
         e.category,
         e.amount,
         DATE_FORMAT(e.expense_date, '%Y-%m-%d') AS expense_date,
         e.vendor,
         e.payment_method,
         e.notes,
         e.created_by,
         e.deleted_at,
         e.created_at,
         e.updated_at
       FROM expenses e
       WHERE e.id = ? ${deletedFilter}
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async create(data) {
    const [result] = await db.query(
      `INSERT INTO expenses (title, category, amount, expense_date, vendor, payment_method, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.title,
        data.category,
        data.amount,
        data.expense_date,
        data.vendor,
        data.payment_method,
        data.notes,
        data.created_by
      ]
    );
    return this.getById(result.insertId);
  }

  static async update(id, data) {
    await db.query(
      `UPDATE expenses
       SET title = ?, category = ?, amount = ?, expense_date = ?, vendor = ?, payment_method = ?, notes = ?
       WHERE id = ?`,
      [
        data.title,
        data.category,
        data.amount,
        data.expense_date,
        data.vendor,
        data.payment_method,
        data.notes,
        id
      ]
    );
    return this.getById(id, { includeDeleted: false });
  }

  static async softDelete(id) {
    await db.query('UPDATE expenses SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    return true;
  }

  static async restore(id) {
    await db.query('UPDATE expenses SET deleted_at = NULL WHERE id = ?', [id]);
    return this.getById(id, { includeDeleted: false });
  }
}

module.exports = ExpenseRepository;
