const db = require('../config/db');

class AnalyticsRepository {
  static async getSummary(todayStr, currentMonthPrefix) {
    const [[allOrders]] = await db.query(`
      SELECT
        COALESCE(SUM(total_price), 0) AS totalRevenue,
        COUNT(*) AS totalOrders
      FROM orders
      WHERE deleted_at IS NULL AND status != 'cancelled'
    `);

    const [[todayOrders]] = await db.query(
      `SELECT
         COALESCE(SUM(total_price), 0) AS todayRevenue,
         COUNT(*) AS todayOrders
       FROM orders
       WHERE deleted_at IS NULL
         AND status != 'cancelled'
         AND COALESCE(order_date, DATE(created_at)) = ?`,
      [todayStr]
    );

    const [[monthOrders]] = await db.query(
      `SELECT
         COALESCE(SUM(total_price), 0) AS monthRevenue,
         COUNT(*) AS monthOrders
       FROM orders
       WHERE deleted_at IS NULL
         AND status != 'cancelled'
         AND DATE_FORMAT(COALESCE(order_date, DATE(created_at)), '%Y-%m') = ?`,
      [currentMonthPrefix]
    );

    const [[allPurchases]] = await db.query(`
      SELECT COALESCE(SUM(total_amount), 0) AS totalPurchases
      FROM purchases
      WHERE deleted_at IS NULL
    `);

    const [[allExpenses]] = await db.query(`
      SELECT COALESCE(SUM(amount), 0) AS totalOperatingExpenses
      FROM expenses
      WHERE deleted_at IS NULL
    `);

    const [[monthPurchases]] = await db.query(
      `SELECT COALESCE(SUM(total_amount), 0) AS monthPurchases
       FROM purchases
       WHERE deleted_at IS NULL AND DATE_FORMAT(purchase_date, '%Y-%m') = ?`,
      [currentMonthPrefix]
    );

    const [[monthExpenses]] = await db.query(
      `SELECT COALESCE(SUM(amount), 0) AS monthExpenses
       FROM expenses
       WHERE deleted_at IS NULL AND DATE_FORMAT(expense_date, '%Y-%m') = ?`,
      [currentMonthPrefix]
    );

    const [[lowStock]] = await db.query(
      `SELECT COUNT(*) AS lowStockCount
       FROM products
       WHERE deleted_at IS NULL AND min_stock_level > 0 AND stock_quantity <= min_stock_level`
    );

    const [lowStockItems] = await db.query(
      `SELECT id, name, stock_quantity, min_stock_level, unit
       FROM products
       WHERE deleted_at IS NULL AND min_stock_level > 0 AND stock_quantity <= min_stock_level
       ORDER BY (stock_quantity - min_stock_level) ASC
       LIMIT 10`
    );

    const totalRevenue = Number(allOrders.totalRevenue) || 0;
    const totalPurchases = Number(allPurchases.totalPurchases) || 0;
    const totalOperatingExpenses = Number(allExpenses.totalOperatingExpenses) || 0;
    const totalExpenses = Math.round((totalPurchases + totalOperatingExpenses) * 100) / 100;

    const monthRevenue = Number(monthOrders.monthRevenue) || 0;
    const thisMonthExpenses = Math.round(((Number(monthPurchases.monthPurchases) || 0) + (Number(monthExpenses.monthExpenses) || 0)) * 100) / 100;

    return {
      totalRevenue,
      totalOrders: Number(allOrders.totalOrders) || 0,
      todayRevenue: Number(todayOrders.todayRevenue) || 0,
      todayOrders: Number(todayOrders.todayOrders) || 0,
      totalPurchases,
      totalOperatingExpenses,
      totalExpenses,
      netProfit: Math.round((totalRevenue - totalExpenses) * 100) / 100,
      thisMonthRevenue: monthRevenue,
      thisMonthOrders: Number(monthOrders.monthOrders) || 0,
      thisMonthExpenses,
      thisMonthProfit: Math.round((monthRevenue - thisMonthExpenses) * 100) / 100,
      lowStockCount: Number(lowStock.lowStockCount) || 0,
      lowStockItems
    };
  }

  static async getSelectionVelocity() {
    const [rows] = await db.query(`
      SELECT
        c.id,
        c.name AS category,
        COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity ELSE 0 END), 0) AS count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id AND p.deleted_at IS NULL
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.deleted_at IS NULL AND o.status != 'cancelled'
      WHERE c.deleted_at IS NULL
      GROUP BY c.id, c.name
      ORDER BY count DESC, c.name ASC
    `);
    return rows.map((r) => ({ ...r, count: Number(r.count) || 0 }));
  }

  static async getSocialIntel() {
    const [rows] = await db.query(
      'SELECT * FROM feedback WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 10'
    );
    return rows;
  }

  static async getProductVelocity() {
    const [rows] = await db.query(`
      SELECT
        p.id,
        p.name,
        p.item_type,
        p.price,
        p.cost_price,
        COALESCE(c.name, 'Uncategorized') AS category,
        COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity ELSE 0 END), 0) AS units_sold,
        COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity * oi.unit_price ELSE 0 END), 0) AS revenue
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.deleted_at IS NULL AND o.status != 'cancelled'
      WHERE p.deleted_at IS NULL AND p.item_type IN ('sale', 'both')
      GROUP BY p.id, p.name, p.item_type, p.price, p.cost_price, c.name
      ORDER BY units_sold DESC, revenue DESC
    `);
    return rows.map((r) => ({
      ...r,
      units_sold: Number(r.units_sold) || 0,
      revenue: Number(r.revenue) || 0
    }));
  }

  static async getAvailableMonths() {
    const [rows] = await db.query(`
      SELECT DISTINCT ym FROM (
        SELECT DATE_FORMAT(COALESCE(order_date, DATE(created_at)), '%Y-%m') AS ym
        FROM orders
        WHERE deleted_at IS NULL AND status != 'cancelled'
        UNION
        SELECT DATE_FORMAT(purchase_date, '%Y-%m') AS ym
        FROM purchases
        WHERE deleted_at IS NULL
        UNION
        SELECT DATE_FORMAT(expense_date, '%Y-%m') AS ym
        FROM expenses
        WHERE deleted_at IS NULL
      ) months
      WHERE ym IS NOT NULL
      ORDER BY ym DESC
    `);
    return rows.map((r) => r.ym);
  }

  static async getAvailableDates() {
    const [rows] = await db.query(`
      SELECT DISTINCT dt FROM (
        SELECT DATE_FORMAT(COALESCE(order_date, DATE(created_at)), '%Y-%m-%d') AS dt
        FROM orders
        WHERE deleted_at IS NULL AND status != 'cancelled'
        UNION
        SELECT DATE_FORMAT(purchase_date, '%Y-%m-%d') AS dt
        FROM purchases
        WHERE deleted_at IS NULL
        UNION
        SELECT DATE_FORMAT(expense_date, '%Y-%m-%d') AS dt
        FROM expenses
        WHERE deleted_at IS NULL
      ) dates
      WHERE dt IS NOT NULL
      ORDER BY dt DESC
    `);
    return rows.map((r) => r.dt);
  }

  static async getRangeReportData(startDate, endDate, trendStartDate, trendEndDate) {
    const [[orderAgg]] = await db.query(
      `SELECT
         COUNT(*) AS totalOrders,
         COALESCE(SUM(total_price), 0) AS totalRevenue,
         COALESCE(SUM(discount_amount), 0) AS totalDiscounts,
         COALESCE(SUM(total_price + discount_amount), 0) AS grossSales
       FROM orders
       WHERE deleted_at IS NULL
         AND status != 'cancelled'
         AND COALESCE(order_date, DATE(created_at)) BETWEEN ? AND ?`,
      [startDate, endDate]
    );

    const [[unitAgg]] = await db.query(
      `SELECT COALESCE(SUM(oi.quantity), 0) AS unitsSold
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       WHERE o.deleted_at IS NULL
         AND o.status != 'cancelled'
         AND COALESCE(o.order_date, DATE(o.created_at)) BETWEEN ? AND ?`,
      [startDate, endDate]
    );

    const [purchaseByCat] = await db.query(
      `SELECT category, COALESCE(SUM(total_amount), 0) AS total, COUNT(*) AS entries
       FROM purchases
       WHERE deleted_at IS NULL AND purchase_date BETWEEN ? AND ?
       GROUP BY category
       ORDER BY total DESC`,
      [startDate, endDate]
    );

    const [expenseByCat] = await db.query(
      `SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS entries
       FROM expenses
       WHERE deleted_at IS NULL AND expense_date BETWEEN ? AND ?
       GROUP BY category
       ORDER BY total DESC`,
      [startDate, endDate]
    );

    const [dailyOrders] = await db.query(
      `SELECT
         DATE_FORMAT(COALESCE(order_date, DATE(created_at)), '%Y-%m-%d') AS date,
         COUNT(*) AS orders,
         COALESCE(SUM(total_price), 0) AS revenue
       FROM orders
       WHERE deleted_at IS NULL
         AND status != 'cancelled'
         AND COALESCE(order_date, DATE(created_at)) BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(COALESCE(order_date, DATE(created_at)), '%Y-%m-%d')`,
      [trendStartDate, trendEndDate]
    );

    const [dailyUnits] = await db.query(
      `SELECT
         DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d') AS date,
         COALESCE(SUM(oi.quantity), 0) AS unitsSold
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       WHERE o.deleted_at IS NULL
         AND o.status != 'cancelled'
         AND COALESCE(o.order_date, DATE(o.created_at)) BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d')`,
      [startDate, endDate]
    );

    const [dailyPurchases] = await db.query(
      `SELECT
         DATE_FORMAT(purchase_date, '%Y-%m-%d') AS date,
         COALESCE(SUM(total_amount), 0) AS purchases
       FROM purchases
       WHERE deleted_at IS NULL AND purchase_date BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(purchase_date, '%Y-%m-%d')`,
      [trendStartDate, trendEndDate]
    );

    const [dailyExpenses] = await db.query(
      `SELECT
         DATE_FORMAT(expense_date, '%Y-%m-%d') AS date,
         COALESCE(SUM(amount), 0) AS expenses
       FROM expenses
       WHERE deleted_at IS NULL AND expense_date BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(expense_date, '%Y-%m-%d')`,
      [trendStartDate, trendEndDate]
    );

    const [topProducts] = await db.query(
      `SELECT
         COALESCE(oi.item_name, p.name, 'Archived Item') AS name,
         COALESCE(c.name, 'Uncategorized') AS category,
         SUM(oi.quantity) AS units_sold,
         SUM(oi.quantity * oi.unit_price) AS revenue
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       LEFT JOIN products p ON oi.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE o.deleted_at IS NULL
         AND o.status != 'cancelled'
         AND COALESCE(o.order_date, DATE(o.created_at)) BETWEEN ? AND ?
       GROUP BY COALESCE(oi.item_name, p.name, 'Archived Item'), COALESCE(c.name, 'Uncategorized')
       ORDER BY revenue DESC, units_sold DESC
       LIMIT 10`,
      [startDate, endDate]
    );

    return {
      orderAgg,
      unitAgg,
      purchaseByCat,
      expenseByCat,
      dailyOrders,
      dailyUnits,
      dailyPurchases,
      dailyExpenses,
      topProducts
    };
  }

  static async getMonthlyReport(year, month) {
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startDate = `${monthStr}-01`;
    const endDate = `${monthStr}-${String(lastDay).padStart(2, '0')}`;

    const [[orderAgg]] = await db.query(
      `SELECT
         COUNT(*) AS totalOrders,
         COALESCE(SUM(total_price), 0) AS totalRevenue,
         COALESCE(SUM(discount_amount), 0) AS totalDiscounts,
         COALESCE(SUM(total_price + discount_amount), 0) AS grossSales
       FROM orders
       WHERE deleted_at IS NULL
         AND status != 'cancelled'
         AND COALESCE(order_date, DATE(created_at)) BETWEEN ? AND ?`,
      [startDate, endDate]
    );

    const [[unitAgg]] = await db.query(
      `SELECT COALESCE(SUM(oi.quantity), 0) AS unitsSold
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       WHERE o.deleted_at IS NULL
         AND o.status != 'cancelled'
         AND COALESCE(o.order_date, DATE(o.created_at)) BETWEEN ? AND ?`,
      [startDate, endDate]
    );

    const [purchaseByCat] = await db.query(
      `SELECT category, COALESCE(SUM(total_amount), 0) AS total, COUNT(*) AS entries
       FROM purchases
       WHERE deleted_at IS NULL AND purchase_date BETWEEN ? AND ?
       GROUP BY category
       ORDER BY total DESC`,
      [startDate, endDate]
    );

    const [expenseByCat] = await db.query(
      `SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS entries
       FROM expenses
       WHERE deleted_at IS NULL AND expense_date BETWEEN ? AND ?
       GROUP BY category
       ORDER BY total DESC`,
      [startDate, endDate]
    );

    const [yearOrders] = await db.query(
      `SELECT
         MONTH(COALESCE(order_date, DATE(created_at))) AS m,
         COALESCE(SUM(total_price), 0) AS revenue,
         COUNT(*) AS orders
       FROM orders
       WHERE deleted_at IS NULL
         AND status != 'cancelled'
         AND YEAR(COALESCE(order_date, DATE(created_at))) = ?
       GROUP BY MONTH(COALESCE(order_date, DATE(created_at)))`,
      [year]
    );

    const [yearPurchases] = await db.query(
      `SELECT MONTH(purchase_date) AS m, COALESCE(SUM(total_amount), 0) AS purchases
       FROM purchases
       WHERE deleted_at IS NULL AND YEAR(purchase_date) = ?
       GROUP BY MONTH(purchase_date)`,
      [year]
    );

    const [yearExpenses] = await db.query(
      `SELECT MONTH(expense_date) AS m, COALESCE(SUM(amount), 0) AS expenses
       FROM expenses
       WHERE deleted_at IS NULL AND YEAR(expense_date) = ?
       GROUP BY MONTH(expense_date)`,
      [year]
    );

    const [dailyOrders] = await db.query(
      `SELECT
         DATE_FORMAT(COALESCE(order_date, DATE(created_at)), '%Y-%m-%d') AS date,
         COUNT(*) AS orders,
         COALESCE(SUM(total_price), 0) AS revenue
       FROM orders
       WHERE deleted_at IS NULL
         AND status != 'cancelled'
         AND COALESCE(order_date, DATE(created_at)) BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(COALESCE(order_date, DATE(created_at)), '%Y-%m-%d')`,
      [startDate, endDate]
    );

    const [dailyPurchases] = await db.query(
      `SELECT
         DATE_FORMAT(purchase_date, '%Y-%m-%d') AS date,
         COALESCE(SUM(total_amount), 0) AS purchases
       FROM purchases
       WHERE deleted_at IS NULL AND purchase_date BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(purchase_date, '%Y-%m-%d')`,
      [startDate, endDate]
    );

    const [dailyExpenses] = await db.query(
      `SELECT
         DATE_FORMAT(expense_date, '%Y-%m-%d') AS date,
         COALESCE(SUM(amount), 0) AS expenses
       FROM expenses
       WHERE deleted_at IS NULL AND expense_date BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(expense_date, '%Y-%m-%d')`,
      [startDate, endDate]
    );

    const [topProducts] = await db.query(
      `SELECT
         COALESCE(oi.item_name, p.name, 'Archived Item') AS name,
         COALESCE(c.name, 'Uncategorized') AS category,
         SUM(oi.quantity) AS units_sold,
         SUM(oi.quantity * oi.unit_price) AS revenue
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       LEFT JOIN products p ON oi.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE o.deleted_at IS NULL
         AND o.status != 'cancelled'
         AND COALESCE(o.order_date, DATE(o.created_at)) BETWEEN ? AND ?
       GROUP BY COALESCE(oi.item_name, p.name, 'Archived Item'), COALESCE(c.name, 'Uncategorized')
       ORDER BY revenue DESC, units_sold DESC
       LIMIT 10`,
      [startDate, endDate]
    );

    return {
      orderAgg,
      unitAgg,
      purchaseByCat,
      expenseByCat,
      yearOrders,
      yearPurchases,
      yearExpenses,
      dailyOrders,
      dailyPurchases,
      dailyExpenses,
      topProducts
    };
  }
}

module.exports = AnalyticsRepository;
