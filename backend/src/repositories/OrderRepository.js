const db = require('../config/db');

class OrderRepository {
  static async create(orderData) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Insert into orders table
      const [orderResult] = await connection.execute(
        'INSERT INTO orders (user_id, total_price, status) VALUES (?, ?, ?)',
        [null, orderData.total_price, 'completed']
      );

      const orderId = orderResult.insertId;

      // 2. Insert line items
      const itemQueries = orderData.items.map(item => {
        return connection.execute(
          'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
          [orderId, item.id, item.quantity, item.price]
        );
      });

      await Promise.all(itemQueries);

      await connection.commit();
      return { id: orderId, ...orderData };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async getAll() {
    const [rows] = await db.execute('SELECT * FROM orders ORDER BY created_at DESC');
    return rows;
  }

  static async getItems(orderId) {
    const [rows] = await db.execute(`
      SELECT oi.*, p.name 
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?
    `, [orderId]);
    return rows;
  }
}

module.exports = OrderRepository;
