const db = require('../config/db');

class OrderRepository {
  static async create({
    userId,
    totalPrice,
    discountAmount,
    paymentMethod,
    orderDate,
    notes,
    status,
    items
  }) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const [orderResult] = await connection.query(
        `INSERT INTO orders (user_id, total_price, discount_amount, payment_method, order_date, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId || null, totalPrice, discountAmount, paymentMethod, orderDate, notes || null, status]
      );

      const orderId = orderResult.insertId;

      for (const item of items) {
        await connection.query(
          `INSERT INTO order_items (order_id, product_id, item_name, quantity, unit_price)
           VALUES (?, ?, ?, ?, ?)`,
          [orderId, item.product_id, item.name, item.quantity, item.unit_price]
        );

        await connection.query(
          `UPDATE products
           SET stock_quantity = GREATEST(0, stock_quantity - ?)
           WHERE id = ? AND stock_quantity > 0`,
          [item.quantity, item.product_id]
        );
      }

      await connection.commit();
      return await this.getById(orderId);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async getAll({
    date = null,
    startDate = null,
    endDate = null,
    status = null,
    paymentMethod = null,
    includeDeleted = false,
    search = null,
    limit = 250
  } = {}) {
    const conditions = [];
    const params = [];

    if (!includeDeleted) {
      conditions.push('o.deleted_at IS NULL');
    }

    if (date) {
      conditions.push('COALESCE(o.order_date, DATE(o.created_at)) = ?');
      params.push(date);
    } else {
      if (startDate) {
        conditions.push('COALESCE(o.order_date, DATE(o.created_at)) >= ?');
        params.push(startDate);
      }
      if (endDate) {
        conditions.push('COALESCE(o.order_date, DATE(o.created_at)) <= ?');
        params.push(endDate);
      }
    }

    if (status) {
      conditions.push('o.status = ?');
      params.push(status);
    }

    if (paymentMethod) {
      conditions.push('o.payment_method = ?');
      params.push(paymentMethod);
    }

    if (search) {
      conditions.push(`(
        CAST(o.id AS CHAR) LIKE ?
        OR LOWER(CONCAT('#ORD-', LPAD(o.id, 3, '0'))) LIKE LOWER(?)
        OR EXISTS (
          SELECT 1 FROM order_items oi2
          LEFT JOIN products p2 ON oi2.product_id = p2.id
          WHERE oi2.order_id = o.id
            AND LOWER(COALESCE(oi2.item_name, p2.name, '')) LIKE LOWER(?)
        )
      )`);
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const safeLimit = Math.min(Math.max(Number(limit) || 250, 1), 1000);

    const [rows] = await db.query(
      `SELECT
         o.id,
         o.user_id,
         o.total_price,
         o.discount_amount,
         o.payment_method,
         DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d') AS order_date,
         o.notes,
         o.status,
         o.deleted_at,
         o.created_at,
         o.updated_at,
         COALESCE(u.full_name, u.username, 'POS Cashier') AS cashier_name,
         COALESCE(agg.item_count, 0) AS item_count,
         COALESCE(agg.units_count, 0) AS units_count
       FROM orders o
       LEFT JOIN users u ON o.user_id = u.id
       LEFT JOIN (
         SELECT order_id, COUNT(*) AS item_count, SUM(quantity) AS units_count
         FROM order_items
         GROUP BY order_id
       ) agg ON agg.order_id = o.id
       ${whereClause}
       ORDER BY COALESCE(o.order_date, DATE(o.created_at)) DESC, o.created_at DESC, o.id DESC
       LIMIT ?`,
      [...params, safeLimit]
    );
    return rows;
  }

  static async getById(id, { includeDeleted = true } = {}) {
    const deletedFilter = includeDeleted ? '' : 'AND o.deleted_at IS NULL';
    const [rows] = await db.query(
      `SELECT
         o.id,
         o.user_id,
         o.total_price,
         o.discount_amount,
         o.payment_method,
         DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d') AS order_date,
         o.notes,
         o.status,
         o.deleted_at,
         o.created_at,
         o.updated_at,
         COALESCE(u.full_name, u.username, 'POS Cashier') AS cashier_name
       FROM orders o
       LEFT JOIN users u ON o.user_id = u.id
       WHERE o.id = ? ${deletedFilter}
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async getItems(orderId) {
    const [rows] = await db.query(
      `SELECT
         oi.id,
         oi.order_id,
         oi.product_id,
         COALESCE(oi.item_name, p.name, 'Archived Item') AS name,
         oi.quantity,
         oi.unit_price
       FROM order_items oi
       LEFT JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = ?
       ORDER BY oi.id ASC`,
      [orderId]
    );
    return rows;
  }

  static async getDetailedOrders({ date = null, startDate = null, endDate = null } = {}) {
    const conditions = ['o.deleted_at IS NULL'];
    const params = [];

    if (date) {
      conditions.push('COALESCE(o.order_date, DATE(o.created_at)) = ?');
      params.push(date);
    } else {
      if (startDate) {
        conditions.push('COALESCE(o.order_date, DATE(o.created_at)) >= ?');
        params.push(startDate);
      }
      if (endDate) {
        conditions.push('COALESCE(o.order_date, DATE(o.created_at)) <= ?');
        params.push(endDate);
      }
    }

    const [rows] = await db.query(
      `SELECT
         o.id,
         o.total_price,
         o.discount_amount,
         o.payment_method,
         DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d') AS order_date,
         o.status,
         o.created_at,
         oi.quantity,
         oi.unit_price,
         COALESCE(oi.item_name, p.name, 'Archived Item') AS product_name
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       LEFT JOIN products p ON oi.product_id = p.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY COALESCE(o.order_date, DATE(o.created_at)) DESC, o.created_at DESC, o.id DESC`,
      params
    );

    const ordersMap = new Map();
    for (const row of rows) {
      if (!ordersMap.has(row.id)) {
        ordersMap.set(row.id, {
          id: row.id,
          total_price: row.total_price,
          discount_amount: row.discount_amount,
          payment_method: row.payment_method,
          order_date: row.order_date,
          status: row.status,
          created_at: row.created_at,
          items: []
        });
      }
      ordersMap.get(row.id).items.push({
        name: row.product_name,
        quantity: row.quantity,
        unit_price: row.unit_price
      });
    }

    return Array.from(ordersMap.values());
  }

  static async getDailyHistory({ startDate = null, endDate = null } = {}) {
    const orderConditions = ['o.deleted_at IS NULL'];
    const purchaseConditions = ['p.deleted_at IS NULL'];
    const expenseConditions = ['e.deleted_at IS NULL'];
    const orderParams = [];
    const purchaseParams = [];
    const expenseParams = [];

    if (startDate) {
      orderConditions.push('COALESCE(o.order_date, DATE(o.created_at)) >= ?');
      orderParams.push(startDate);
      purchaseConditions.push('p.purchase_date >= ?');
      purchaseParams.push(startDate);
      expenseConditions.push('e.expense_date >= ?');
      expenseParams.push(startDate);
    }

    if (endDate) {
      orderConditions.push('COALESCE(o.order_date, DATE(o.created_at)) <= ?');
      orderParams.push(endDate);
      purchaseConditions.push('p.purchase_date <= ?');
      purchaseParams.push(endDate);
      expenseConditions.push('e.expense_date <= ?');
      expenseParams.push(endDate);
    }

    const [[orderRows], [unitRows], [purchaseRows], [expenseRows]] = await Promise.all([
      db.query(
        `SELECT
           DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d') AS date,
           COUNT(*) AS total_orders,
           SUM(CASE WHEN o.status != 'cancelled' THEN 1 ELSE 0 END) AS active_orders,
           SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders,
           COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total_price ELSE 0 END), 0) AS net_sales,
           COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.discount_amount ELSE 0 END), 0) AS discounts,
           COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN (o.total_price + o.discount_amount) ELSE 0 END), 0) AS gross_sales
         FROM orders o
         WHERE ${orderConditions.join(' AND ')}
         GROUP BY DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d')`,
        orderParams
      ),
      db.query(
        `SELECT
           DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d') AS date,
           COALESCE(SUM(oi.quantity), 0) AS units_sold
         FROM orders o
         JOIN order_items oi ON o.id = oi.order_id
         WHERE ${orderConditions.join(' AND ')} AND o.status != 'cancelled'
         GROUP BY DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d')`,
        orderParams
      ),
      db.query(
        `SELECT
           DATE_FORMAT(p.purchase_date, '%Y-%m-%d') AS date,
           COALESCE(SUM(p.total_amount), 0) AS purchase_cost
         FROM purchases p
         WHERE ${purchaseConditions.join(' AND ')}
         GROUP BY DATE_FORMAT(p.purchase_date, '%Y-%m-%d')`,
        purchaseParams
      ),
      db.query(
        `SELECT
           DATE_FORMAT(e.expense_date, '%Y-%m-%d') AS date,
           COALESCE(SUM(e.amount), 0) AS operating_expense
         FROM expenses e
         WHERE ${expenseConditions.join(' AND ')}
         GROUP BY DATE_FORMAT(e.expense_date, '%Y-%m-%d')`,
        expenseParams
      )
    ]);

    const dayMap = new Map();
    const ensureDay = (dt) => {
      if (!dayMap.has(dt)) {
        dayMap.set(dt, {
          date: dt,
          total_orders: 0,
          active_orders: 0,
          cancelled_orders: 0,
          units_sold: 0,
          gross_sales: 0,
          discounts: 0,
          net_sales: 0,
          purchase_cost: 0,
          operating_expense: 0,
          net_cashflow: 0
        });
      }
      return dayMap.get(dt);
    };

    for (const r of orderRows) {
      const d = ensureDay(r.date);
      d.total_orders = Number(r.total_orders) || 0;
      d.active_orders = Number(r.active_orders) || 0;
      d.cancelled_orders = Number(r.cancelled_orders) || 0;
      d.gross_sales = Number(r.gross_sales) || 0;
      d.discounts = Number(r.discounts) || 0;
      d.net_sales = Number(r.net_sales) || 0;
    }

    for (const r of unitRows) {
      const d = ensureDay(r.date);
      d.units_sold = Number(r.units_sold) || 0;
    }

    for (const r of purchaseRows) {
      const d = ensureDay(r.date);
      d.purchase_cost = Number(r.purchase_cost) || 0;
    }

    for (const r of expenseRows) {
      const d = ensureDay(r.date);
      d.operating_expense = Number(r.operating_expense) || 0;
    }

    const result = Array.from(dayMap.values()).map((d) => ({
      ...d,
      net_cashflow: Math.round((d.net_sales - d.purchase_cost - d.operating_expense) * 100) / 100
    }));

    result.sort((a, b) => b.date.localeCompare(a.date));
    return result;
  }

  static async getDailyItemBreakdown(date) {
    const [rows] = await db.query(
      `SELECT
         oi.product_id,
         COALESCE(oi.item_name, p.name, 'Archived Item') AS name,
         COALESCE(c.name, 'Uncategorized') AS category,
         SUM(oi.quantity) AS units_sold,
         SUM(oi.quantity * oi.unit_price) AS gross_revenue
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       LEFT JOIN products p ON oi.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE o.deleted_at IS NULL
         AND o.status != 'cancelled'
         AND COALESCE(o.order_date, DATE(o.created_at)) = ?
       GROUP BY oi.product_id, COALESCE(oi.item_name, p.name, 'Archived Item'), COALESCE(c.name, 'Uncategorized')
       ORDER BY units_sold DESC, gross_revenue DESC`,
      [date]
    );
    return rows;
  }

  static async updateStatus(id, status) {
    await db.query('UPDATE orders SET status = ? WHERE id = ? AND deleted_at IS NULL', [status, id]);
    return this.getById(id, { includeDeleted: false });
  }

  static async softDelete(id) {
    await db.query('UPDATE orders SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    return true;
  }

  static async restore(id) {
    await db.query('UPDATE orders SET deleted_at = NULL WHERE id = ?', [id]);
    return this.getById(id, { includeDeleted: false });
  }
}

module.exports = OrderRepository;
