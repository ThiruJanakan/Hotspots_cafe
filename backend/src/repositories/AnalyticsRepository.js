const db = require('../config/db');

class AnalyticsRepository {
  static async getSummary() {
    const [[revenue]] = await db.execute('SELECT SUM(total_price) as total FROM orders WHERE status != "cancelled"');
    const [[count]] = await db.execute('SELECT COUNT(*) as count FROM orders');
    
    return {
      totalRevenue: revenue.total || 0,
      totalOrders: count.count || 0
    };
  }

  static async getSelectionVelocity() {
    const [rows] = await db.execute(`
      SELECT c.name as category, COUNT(oi.id) as count 
      FROM categories c 
      LEFT JOIN products p ON c.id = p.category_id 
      LEFT JOIN order_items oi ON p.id = oi.product_id 
      GROUP BY c.name
    `);
    return rows;
  }

  static async getSocialIntel() {
    const [rows] = await db.execute('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 5');
    return rows;
  }

  static async getProductVelocity() {
    const [rows] = await db.execute(`
      SELECT 
        p.name, 
        c.name as category, 
        COALESCE(SUM(oi.quantity), 0) as units_sold,
        COALESCE(SUM(oi.quantity * oi.unit_price), 0) as revenue
      FROM products p
      JOIN categories c ON p.category_id = c.id
      LEFT JOIN order_items oi ON p.id = oi.product_id
      GROUP BY p.id
      ORDER BY units_sold DESC
    `);
    return rows;
  }
}

module.exports = AnalyticsRepository;
