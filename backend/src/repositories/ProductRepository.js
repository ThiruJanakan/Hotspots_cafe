const db = require('../config/db');

class ProductRepository {
  async getAll() {
    const [rows] = await db.query('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id');
    return rows;
  }

  async getById(id) {
    const [rows] = await db.query('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?', [id]);
    return rows[0];
  }

  async create(productData) {
    const { name, price, category_id, image_url, description } = productData;
    const [result] = await db.query(
      'INSERT INTO products (name, price, category_id, image_url, description) VALUES (?, ?, ?, ?, ?)',
      [name, price, category_id, image_url, description]
    );
    return result.insertId;
  }

  async update(id, productData) {
    const { name, price, category_id, image_url, description, is_available } = productData;
    await db.query(
      'UPDATE products SET name = ?, price = ?, category_id = ?, image_url = ?, description = ?, is_available = ? WHERE id = ?',
      [name, price, category_id, image_url, description, is_available, id]
    );
    return true;
  }

  async delete(id) {
    await db.query('DELETE FROM products WHERE id = ?', [id]);
    return true;
  }
}

module.exports = new ProductRepository();
