const db = require('../config/db');

class AnalyticsRepository {
  static async getSummary(todayStr, currentMonthPrefix) {
    const [
      [[ordersAgg]],
      [[purchasesAgg]],
      [[expensesAgg]],
      [[lowStock]],
      [lowStockItems]
    ] = await Promise.all([
      db.query(
        `SELECT
           COALESCE(SUM(total_price), 0) AS total_revenue,
           COUNT(*) AS total_orders,
           COALESCE(SUM(CASE WHEN COALESCE(order_date, DATE(created_at)) = ? THEN total_price ELSE 0 END), 0) AS today_revenue,
           COALESCE(SUM(CASE WHEN COALESCE(order_date, DATE(created_at)) = ? THEN 1 ELSE 0 END), 0) AS today_orders,
           COALESCE(SUM(CASE WHEN DATE_FORMAT(COALESCE(order_date, DATE(created_at)), '%Y-%m') = ? THEN total_price ELSE 0 END), 0) AS month_revenue,
           COALESCE(SUM(CASE WHEN DATE_FORMAT(COALESCE(order_date, DATE(created_at)), '%Y-%m') = ? THEN 1 ELSE 0 END), 0) AS month_orders
         FROM orders
         WHERE deleted_at IS NULL AND status != 'cancelled'`,
        [todayStr, todayStr, currentMonthPrefix, currentMonthPrefix]
      ),
      db.query(
        `SELECT
           COALESCE(SUM(total_amount), 0) AS total_purchases,
           COALESCE(SUM(CASE WHEN DATE_FORMAT(purchase_date, '%Y-%m') = ? THEN total_amount ELSE 0 END), 0) AS month_purchases
         FROM purchases
         WHERE deleted_at IS NULL`,
        [currentMonthPrefix]
      ),
      db.query(
        `SELECT
           COALESCE(SUM(amount), 0) AS total_operating_expenses,
           COALESCE(SUM(CASE WHEN DATE_FORMAT(expense_date, '%Y-%m') = ? THEN amount ELSE 0 END), 0) AS month_expenses
         FROM expenses
         WHERE deleted_at IS NULL`,
        [currentMonthPrefix]
      ),
      db.query(
        `SELECT COUNT(*) AS low_stock_count
         FROM products
         WHERE deleted_at IS NULL AND min_stock_level > 0 AND stock_quantity <= min_stock_level`
      ),
      db.query(
        `SELECT id, name, stock_quantity, min_stock_level, unit
         FROM products
         WHERE deleted_at IS NULL AND min_stock_level > 0 AND stock_quantity <= min_stock_level
         ORDER BY (stock_quantity - min_stock_level) ASC
         LIMIT 10`
      )
    ]);

    const totalRevenue = Number(ordersAgg.total_revenue) || 0;
    const totalPurchases = Number(purchasesAgg.total_purchases) || 0;
    const totalOperatingExpenses = Number(expensesAgg.total_operating_expenses) || 0;
    const totalExpenses = Math.round((totalPurchases + totalOperatingExpenses) * 100) / 100;

    const monthRevenue = Number(ordersAgg.month_revenue) || 0;
    const thisMonthExpenses =
      Math.round(((Number(purchasesAgg.month_purchases) || 0) + (Number(expensesAgg.month_expenses) || 0)) * 100) / 100;

    return {
      totalRevenue,
      totalOrders: Number(ordersAgg.total_orders) || 0,
      todayRevenue: Number(ordersAgg.today_revenue) || 0,
      todayOrders: Number(ordersAgg.today_orders) || 0,
      totalPurchases,
      totalOperatingExpenses,
      totalExpenses,
      netProfit: Math.round((totalRevenue - totalExpenses) * 100) / 100,
      thisMonthRevenue: monthRevenue,
      thisMonthOrders: Number(ordersAgg.month_orders) || 0,
      thisMonthExpenses,
      thisMonthProfit: Math.round((monthRevenue - thisMonthExpenses) * 100) / 100,
      lowStockCount: Number(lowStock.low_stock_count) || 0,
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
    const [
      [[orderAggRow]],
      [[unitAggRow]],
      [purchaseByCat],
      [expenseByCat],
      [dailyOrders],
      [dailyUnitsRows],
      [dailyPurchases],
      [dailyExpenses],
      [topProducts]
    ] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*) AS total_orders,
           COALESCE(SUM(total_price), 0) AS total_revenue,
           COALESCE(SUM(discount_amount), 0) AS total_discounts,
           COALESCE(SUM(total_price + discount_amount), 0) AS gross_sales
         FROM orders
         WHERE deleted_at IS NULL
           AND status != 'cancelled'
           AND COALESCE(order_date, DATE(created_at)) BETWEEN ? AND ?`,
        [startDate, endDate]
      ),
      db.query(
        `SELECT COALESCE(SUM(oi.quantity), 0) AS units_sold
         FROM orders o
         JOIN order_items oi ON o.id = oi.order_id
         WHERE o.deleted_at IS NULL
           AND o.status != 'cancelled'
           AND COALESCE(o.order_date, DATE(o.created_at)) BETWEEN ? AND ?`,
        [startDate, endDate]
      ),
      db.query(
        `SELECT category, COALESCE(SUM(total_amount), 0) AS total, COUNT(*) AS entries
         FROM purchases
         WHERE deleted_at IS NULL AND purchase_date BETWEEN ? AND ?
         GROUP BY category
         ORDER BY total DESC`,
        [startDate, endDate]
      ),
      db.query(
        `SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS entries
         FROM expenses
         WHERE deleted_at IS NULL AND expense_date BETWEEN ? AND ?
         GROUP BY category
         ORDER BY total DESC`,
        [startDate, endDate]
      ),
      db.query(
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
      ),
      db.query(
        `SELECT
           DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d') AS date,
           COALESCE(SUM(oi.quantity), 0) AS units_sold
         FROM orders o
         JOIN order_items oi ON o.id = oi.order_id
         WHERE o.deleted_at IS NULL
           AND o.status != 'cancelled'
           AND COALESCE(o.order_date, DATE(o.created_at)) BETWEEN ? AND ?
         GROUP BY DATE_FORMAT(COALESCE(o.order_date, DATE(o.created_at)), '%Y-%m-%d')`,
        [startDate, endDate]
      ),
      db.query(
        `SELECT
           DATE_FORMAT(purchase_date, '%Y-%m-%d') AS date,
           COALESCE(SUM(total_amount), 0) AS purchases
         FROM purchases
         WHERE deleted_at IS NULL AND purchase_date BETWEEN ? AND ?
         GROUP BY DATE_FORMAT(purchase_date, '%Y-%m-%d')`,
        [trendStartDate, trendEndDate]
      ),
      db.query(
        `SELECT
           DATE_FORMAT(expense_date, '%Y-%m-%d') AS date,
           COALESCE(SUM(amount), 0) AS expenses
         FROM expenses
         WHERE deleted_at IS NULL AND expense_date BETWEEN ? AND ?
         GROUP BY DATE_FORMAT(expense_date, '%Y-%m-%d')`,
        [trendStartDate, trendEndDate]
      ),
      db.query(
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
      )
    ]);

    return {
      orderAgg: {
        totalOrders: Number(orderAggRow.total_orders) || 0,
        totalRevenue: Number(orderAggRow.total_revenue) || 0,
        totalDiscounts: Number(orderAggRow.total_discounts) || 0,
        grossSales: Number(orderAggRow.gross_sales) || 0
      },
      unitAgg: {
        unitsSold: Number(unitAggRow.units_sold) || 0
      },
      purchaseByCat,
      expenseByCat,
      dailyOrders,
      dailyUnits: dailyUnitsRows.map((r) => ({
        date: r.date,
        unitsSold: Number(r.units_sold) || 0
      })),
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

    const [
      [[orderAggRow]],
      [[unitAggRow]],
      [purchaseByCat],
      [expenseByCat],
      [yearOrders],
      [yearPurchases],
      [yearExpenses],
      [dailyOrders],
      [dailyPurchases],
      [dailyExpenses],
      [topProducts]
    ] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*) AS total_orders,
           COALESCE(SUM(total_price), 0) AS total_revenue,
           COALESCE(SUM(discount_amount), 0) AS total_discounts,
           COALESCE(SUM(total_price + discount_amount), 0) AS gross_sales
         FROM orders
         WHERE deleted_at IS NULL
           AND status != 'cancelled'
           AND COALESCE(order_date, DATE(created_at)) BETWEEN ? AND ?`,
        [startDate, endDate]
      ),
      db.query(
        `SELECT COALESCE(SUM(oi.quantity), 0) AS units_sold
         FROM orders o
         JOIN order_items oi ON o.id = oi.order_id
         WHERE o.deleted_at IS NULL
           AND o.status != 'cancelled'
           AND COALESCE(o.order_date, DATE(o.created_at)) BETWEEN ? AND ?`,
        [startDate, endDate]
      ),
      db.query(
        `SELECT category, COALESCE(SUM(total_amount), 0) AS total, COUNT(*) AS entries
         FROM purchases
         WHERE deleted_at IS NULL AND purchase_date BETWEEN ? AND ?
         GROUP BY category
         ORDER BY total DESC`,
        [startDate, endDate]
      ),
      db.query(
        `SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS entries
         FROM expenses
         WHERE deleted_at IS NULL AND expense_date BETWEEN ? AND ?
         GROUP BY category
         ORDER BY total DESC`,
        [startDate, endDate]
      ),
      db.query(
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
      ),
      db.query(
        `SELECT MONTH(purchase_date) AS m, COALESCE(SUM(total_amount), 0) AS purchases
         FROM purchases
         WHERE deleted_at IS NULL AND YEAR(purchase_date) = ?
         GROUP BY MONTH(purchase_date)`,
        [year]
      ),
      db.query(
        `SELECT MONTH(expense_date) AS m, COALESCE(SUM(amount), 0) AS expenses
         FROM expenses
         WHERE deleted_at IS NULL AND YEAR(expense_date) = ?
         GROUP BY MONTH(expense_date)`,
        [year]
      ),
      db.query(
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
      ),
      db.query(
        `SELECT
           DATE_FORMAT(purchase_date, '%Y-%m-%d') AS date,
           COALESCE(SUM(total_amount), 0) AS purchases
         FROM purchases
         WHERE deleted_at IS NULL AND purchase_date BETWEEN ? AND ?
         GROUP BY DATE_FORMAT(purchase_date, '%Y-%m-%d')`,
        [startDate, endDate]
      ),
      db.query(
        `SELECT
           DATE_FORMAT(expense_date, '%Y-%m-%d') AS date,
           COALESCE(SUM(amount), 0) AS expenses
         FROM expenses
         WHERE deleted_at IS NULL AND expense_date BETWEEN ? AND ?
         GROUP BY DATE_FORMAT(expense_date, '%Y-%m-%d')`,
        [startDate, endDate]
      ),
      db.query(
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
      )
    ]);

    return {
      orderAgg: {
        totalOrders: Number(orderAggRow.total_orders) || 0,
        totalRevenue: Number(orderAggRow.total_revenue) || 0,
        totalDiscounts: Number(orderAggRow.total_discounts) || 0,
        grossSales: Number(orderAggRow.gross_sales) || 0
      },
      unitAgg: {
        unitsSold: Number(unitAggRow.units_sold) || 0
      },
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
