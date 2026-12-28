const db = require('../config/db');

class PurchaseRepository {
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
      conditions.push('p.deleted_at IS NULL');
    }
    if (startDate) {
      conditions.push('p.purchase_date >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('p.purchase_date <= ?');
      params.push(endDate);
    }
    if (category) {
      conditions.push('LOWER(p.category) = LOWER(?)');
      params.push(category);
    }
    if (search) {
      conditions.push('(LOWER(p.item_name) LIKE LOWER(?) OR LOWER(COALESCE(p.supplier_name, "")) LIKE LOWER(?) OR LOWER(p.category) LIKE LOWER(?))');
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT
         p.id,
         p.product_id,
         p.item_name,
         p.category,
         p.supplier_name,
         p.quantity,
         p.unit,
         p.unit_price,
         p.total_amount,
         DATE_FORMAT(p.purchase_date, '%Y-%m-%d') AS purchase_date,
         p.payment_method,
         p.notes,
         p.created_by,
         p.deleted_at,
         p.created_at,
         p.updated_at,
         pr.name AS linked_product_name,
         COALESCE(u.full_name, u.username, 'Manager') AS created_by_name
       FROM purchases p
       LEFT JOIN products pr ON p.product_id = pr.id
       LEFT JOIN users u ON p.created_by = u.id
       ${whereClause}
       ORDER BY p.purchase_date DESC, p.id DESC`,
      params
    );
    return rows;
  }

  static async getById(id, { includeDeleted = true } = {}) {
    const deletedFilter = includeDeleted ? '' : 'AND p.deleted_at IS NULL';
    const [rows] = await db.query(
      `SELECT
         p.id,
         p.product_id,
         p.item_name,
         p.category,
         p.supplier_name,
         p.quantity,
         p.unit,
         p.unit_price,
         p.total_amount,
         DATE_FORMAT(p.purchase_date, '%Y-%m-%d') AS purchase_date,
         p.payment_method,
         p.notes,
         p.created_by,
         p.deleted_at,
         p.created_at,
         p.updated_at
       FROM purchases p
       WHERE p.id = ? ${deletedFilter}
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async createWithCatalogSync(data) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      let resolvedProductId = data.product_id || null;

      if (!resolvedProductId && data.save_to_catalog) {
        const [existingByName] = await connection.query(
          'SELECT id, cost_price, price, item_type FROM products WHERE LOWER(name) = LOWER(?) AND deleted_at IS NULL LIMIT 1',
          [data.item_name]
        );
        if (existingByName.length > 0) {
          resolvedProductId = existingByName[0].id;
        } else {
          const [prodRes] = await connection.query(
            `INSERT INTO products (name, item_type, price, cost_price, unit, stock_quantity, is_available, description)
             VALUES (?, 'purchase', ?, ?, ?, ?, TRUE, ?)`,
            [
              data.item_name,
              data.selling_price || 0,
              data.unit_price,
              data.unit,
              data.quantity,
              data.notes || `Purchased item (${data.category})`
            ]
          );
          resolvedProductId = prodRes.insertId;
        }
      } else if (resolvedProductId) {
        const [prodRows] = await connection.query(
          'SELECT id, cost_price, price FROM products WHERE id = ? AND deleted_at IS NULL LIMIT 1',
          [resolvedProductId]
        );
        if (prodRows.length > 0) {
          const prod = prodRows[0];
          const oldCost = Number(prod.cost_price);
          await connection.query(
            'UPDATE products SET stock_quantity = stock_quantity + ?, cost_price = ? WHERE id = ?',
            [data.quantity, data.unit_price, resolvedProductId]
          );
          if (oldCost !== data.unit_price) {
            await connection.query(
              `INSERT INTO price_history (product_id, old_price, new_price, old_cost_price, new_cost_price, changed_by, reason)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                resolvedProductId,
                Number(prod.price),
                Number(prod.price),
                oldCost,
                data.unit_price,
                data.created_by || null,
                'Purchase restock cost update'
              ]
            );
          }
        }
      }

      const [result] = await connection.query(
        `INSERT INTO purchases (
          product_id, item_name, category, supplier_name, quantity, unit,
          unit_price, total_amount, purchase_date, payment_method, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          resolvedProductId,
          data.item_name,
          data.category,
          data.supplier_name,
          data.quantity,
          data.unit,
          data.unit_price,
          data.total_amount,
          data.purchase_date,
          data.payment_method,
          data.notes,
          data.created_by
        ]
      );

      await connection.commit();
      return await this.getById(result.insertId);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async update(id, data) {
    await db.query(
      `UPDATE purchases
       SET product_id = ?, item_name = ?, category = ?, supplier_name = ?,
           quantity = ?, unit = ?, unit_price = ?, total_amount = ?,
           purchase_date = ?, payment_method = ?, notes = ?
       WHERE id = ?`,
      [
        data.product_id,
        data.item_name,
        data.category,
        data.supplier_name,
        data.quantity,
        data.unit,
        data.unit_price,
        data.total_amount,
        data.purchase_date,
        data.payment_method,
        data.notes,
        id
      ]
    );
    return this.getById(id, { includeDeleted: false });
  }

  static async softDelete(id, existing) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query('UPDATE purchases SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
      if (existing.product_id) {
        await connection.query(
          'UPDATE products SET stock_quantity = GREATEST(0, stock_quantity - ?) WHERE id = ?',
          [existing.quantity, existing.product_id]
        );
      }
      await connection.commit();
      return true;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async restore(id, existing) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query('UPDATE purchases SET deleted_at = NULL WHERE id = ?', [id]);
      if (existing.product_id) {
        await connection.query(
          'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
          [existing.quantity, existing.product_id]
        );
      }
      await connection.commit();
      return await this.getById(id, { includeDeleted: false });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}

module.exports = PurchaseRepository;
