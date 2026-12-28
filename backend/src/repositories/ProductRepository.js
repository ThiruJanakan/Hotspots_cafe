const db = require('../config/db');

class ProductRepository {
  async getAll({
    type = null,
    availableOnly = false,
    includeDeleted = false,
    categoryId = null,
    search = null
  } = {}) {
    const conditions = [];
    const params = [];

    if (!includeDeleted) {
      conditions.push('p.deleted_at IS NULL');
    }

    if (availableOnly) {
      conditions.push('p.is_available = TRUE');
    }

    if (type === 'sellable') {
      conditions.push("p.item_type IN ('sale', 'both')");
    } else if (type === 'purchasable') {
      conditions.push("p.item_type IN ('purchase', 'both')");
    } else if (type && ['sale', 'purchase', 'both'].includes(type)) {
      conditions.push('p.item_type = ?');
      params.push(type);
    }

    if (categoryId) {
      conditions.push('p.category_id = ?');
      params.push(categoryId);
    }

    if (search) {
      conditions.push('(LOWER(p.name) LIKE LOWER(?) OR LOWER(COALESCE(p.sku, "")) LIKE LOWER(?) OR LOWER(COALESCE(c.name, "")) LIKE LOWER(?))');
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT p.*, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       ${whereClause}
       ORDER BY p.deleted_at IS NOT NULL ASC, p.id DESC`,
      params
    );
    return rows;
  }

  async getById(id, { includeDeleted = true } = {}) {
    const deletedFilter = includeDeleted ? '' : 'AND p.deleted_at IS NULL';
    const [rows] = await db.query(
      `SELECT p.*, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.id = ? ${deletedFilter}
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  async findActiveByName(name, excludeId = null) {
    const params = [name];
    let excludeClause = '';
    if (excludeId) {
      excludeClause = 'AND id != ?';
      params.push(excludeId);
    }
    const [rows] = await db.query(
      `SELECT * FROM products WHERE LOWER(name) = LOWER(?) AND deleted_at IS NULL ${excludeClause} LIMIT 1`,
      params
    );
    return rows[0] || null;
  }

  async getManyActiveByIds(ids, connection = db) {
    if (!ids || ids.length === 0) return [];
    const placeholders = ids.map(() => '?').join(',');
    const [rows] = await connection.query(
      `SELECT * FROM products WHERE id IN (${placeholders}) AND deleted_at IS NULL`,
      ids
    );
    return rows;
  }

  async create(productData) {
    const {
      name,
      item_type,
      price,
      cost_price,
      unit,
      stock_quantity,
      min_stock_level,
      sku,
      category_id,
      image_url,
      description,
      is_available
    } = productData;

    const [result] = await db.query(
      `INSERT INTO products (
        name, item_type, price, cost_price, unit, stock_quantity, min_stock_level, sku,
        category_id, image_url, description, is_available
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        item_type,
        price,
        cost_price,
        unit,
        stock_quantity,
        min_stock_level,
        sku,
        category_id,
        image_url,
        description,
        is_available
      ]
    );
    return result.insertId;
  }

  async update(id, productData) {
    const {
      name,
      item_type,
      price,
      cost_price,
      unit,
      stock_quantity,
      min_stock_level,
      sku,
      category_id,
      image_url,
      description,
      is_available
    } = productData;

    await db.query(
      `UPDATE products
       SET name = ?, item_type = ?, price = ?, cost_price = ?, unit = ?,
           stock_quantity = ?, min_stock_level = ?, sku = ?, category_id = ?,
           image_url = ?, description = ?, is_available = ?
       WHERE id = ?`,
      [
        name,
        item_type,
        price,
        cost_price,
        unit,
        stock_quantity,
        min_stock_level,
        sku,
        category_id,
        image_url,
        description,
        is_available,
        id
      ]
    );
    return this.getById(id, { includeDeleted: false });
  }

  async logPriceChange({ productId, oldPrice, newPrice, oldCostPrice, newCostPrice, changedBy, reason }) {
    await db.query(
      `INSERT INTO price_history (product_id, old_price, new_price, old_cost_price, new_cost_price, changed_by, reason)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [productId, oldPrice, newPrice, oldCostPrice, newCostPrice, changedBy || null, reason || null]
    );
  }

  async getPriceHistory(productId) {
    const [rows] = await db.query(
      `SELECT ph.*, COALESCE(u.full_name, u.username, 'System') AS changed_by_name
       FROM price_history ph
       LEFT JOIN users u ON ph.changed_by = u.id
       WHERE ph.product_id = ?
       ORDER BY ph.created_at DESC, ph.id DESC
       LIMIT 50`,
      [productId]
    );
    return rows;
  }

  async softDelete(id) {
    await db.query(
      'UPDATE products SET deleted_at = CURRENT_TIMESTAMP, is_available = FALSE WHERE id = ?',
      [id]
    );
    return true;
  }

  async restore(id) {
    await db.query(
      'UPDATE products SET deleted_at = NULL, is_available = TRUE WHERE id = ?',
      [id]
    );
    return this.getById(id, { includeDeleted: false });
  }
}

module.exports = new ProductRepository();
