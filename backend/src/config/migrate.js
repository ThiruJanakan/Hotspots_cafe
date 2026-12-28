const db = require('./db');
const { hashPassword } = require('../utils/auth');

const DEFAULT_SEED_IMAGES = {
  'Midnight Silk Milkshake': 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=800&q=80',
  'Snow cap Milkshake': 'https://images.unsplash.com/photo-1579954115545-a95591f28be0?w=800&q=80',
  'Straw Bae Milkshake': 'https://images.unsplash.com/photo-1543648973-1eb94629e7a6?w=800&q=80',
  'Mr. Milo Milkshake': 'https://images.unsplash.com/photo-1553784183-7764d27195f1?w=800&q=80',
  'Liquid Gold Milkshake': 'https://images.unsplash.com/photo-1510629954389-c1e0da47d414?w=800&q=80',
  'Golden nuts Milkshake': 'https://images.unsplash.com/photo-1596434446638-349071424aa4?w=800&q=80',
  'Coco Moon': 'https://images.unsplash.com/photo-1562911791-c7a94dc602a8?w=800&q=80',
  'Berry Bless': 'https://images.unsplash.com/photo-1619158403521-ed979ab0aa68?w=800&q=80',
  'Mango Muse': 'https://images.unsplash.com/photo-1596434446638-349071424aa4?w=800&q=80',
  'Cloud Nine': 'https://images.unsplash.com/photo-1579954115545-a95591f28be0?w=800&q=80',
  'Boba Milo': 'https://images.unsplash.com/photo-1553784183-7764d27195f1?w=800&q=80',
  'Single Poori': 'https://images.unsplash.com/photo-1626132646529-500637532537?w=800&q=80',
  'Pack of 5 Poories': 'https://images.unsplash.com/photo-1626132646529-500637532537?w=800&q=80',
  'Pack of 6 Poories': 'https://images.unsplash.com/photo-1626132646529-500637532537?w=800&q=80'
};

async function columnExists(tableName, columnName) {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  return rows[0].cnt > 0;
}

async function addColumnIfMissing(tableName, columnName, definitionSql) {
  const exists = await columnExists(tableName, columnName);
  if (!exists) {
    await db.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${definitionSql}`);
    console.log(`✓ Added column ${tableName}.${columnName}`);
  }
}

async function ensureSchema() {
  // 1. Users table soft-handling & activity columns
  await addColumnIfMissing('users', 'is_active', 'BOOLEAN NOT NULL DEFAULT TRUE');
  await addColumnIfMissing('users', 'deleted_at', 'TIMESTAMP NULL DEFAULT NULL');
  await addColumnIfMissing('users', 'updated_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

  // 2. Categories soft-delete column
  await addColumnIfMissing('categories', 'deleted_at', 'TIMESTAMP NULL DEFAULT NULL');

  // 3. Products (Items Master) expanded fields & soft-delete
  await addColumnIfMissing('products', 'item_type', "ENUM('sale', 'purchase', 'both') NOT NULL DEFAULT 'sale'");
  await addColumnIfMissing('products', 'cost_price', 'DECIMAL(10, 2) NOT NULL DEFAULT 0.00');
  await addColumnIfMissing('products', 'unit', "VARCHAR(30) NOT NULL DEFAULT 'pcs'");
  await addColumnIfMissing('products', 'stock_quantity', 'DECIMAL(10, 2) NOT NULL DEFAULT 0.00');
  await addColumnIfMissing('products', 'min_stock_level', 'DECIMAL(10, 2) NOT NULL DEFAULT 0.00');
  await addColumnIfMissing('products', 'sku', 'VARCHAR(64) NULL DEFAULT NULL');
  await addColumnIfMissing('products', 'deleted_at', 'TIMESTAMP NULL DEFAULT NULL');

  // Repair legacy null values caused by previous update bug
  await db.query('UPDATE products SET is_available = TRUE WHERE is_available IS NULL');
  for (const [name, url] of Object.entries(DEFAULT_SEED_IMAGES)) {
    await db.query(
      'UPDATE products SET image_url = ? WHERE name = ? AND (image_url IS NULL OR image_url = "" OR image_url = "default.png")',
      [url, name]
    );
  }

  // 4. Orders columns & soft-handling
  await addColumnIfMissing('orders', 'discount_amount', 'DECIMAL(10, 2) NOT NULL DEFAULT 0.00');
  await addColumnIfMissing('orders', 'payment_method', "ENUM('cash', 'card', 'online') NOT NULL DEFAULT 'cash'");
  await addColumnIfMissing('orders', 'order_date', 'DATE NULL DEFAULT NULL');
  await addColumnIfMissing('orders', 'notes', 'VARCHAR(255) NULL DEFAULT NULL');
  await addColumnIfMissing('orders', 'deleted_at', 'TIMESTAMP NULL DEFAULT NULL');

  // Backfill order_date from created_at where missing
  await db.query('UPDATE orders SET order_date = DATE(created_at) WHERE order_date IS NULL');

  // 5. Order items snapshot name & custom price support
  await addColumnIfMissing('order_items', 'item_name', 'VARCHAR(255) NULL DEFAULT NULL');
  await db.query(`
    UPDATE order_items oi
    JOIN products p ON oi.product_id = p.id
    SET oi.item_name = p.name
    WHERE oi.item_name IS NULL
  `);

  // 6. Feedback expanded columns & soft-delete
  await addColumnIfMissing('feedback', 'email', 'VARCHAR(150) NULL DEFAULT NULL');
  await addColumnIfMissing('feedback', 'quality_rating', 'INT NULL DEFAULT NULL');
  await addColumnIfMissing('feedback', 'service_rating', 'INT NULL DEFAULT NULL');
  await addColumnIfMissing('feedback', 'cleanliness_rating', 'INT NULL DEFAULT NULL');
  await addColumnIfMissing('feedback', 'deleted_at', 'TIMESTAMP NULL DEFAULT NULL');

  // 7. Price History Audit Table
  await db.query(`
    CREATE TABLE IF NOT EXISTS price_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      product_id INT NOT NULL,
      old_price DECIMAL(10, 2) NOT NULL,
      new_price DECIMAL(10, 2) NOT NULL,
      old_cost_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      new_cost_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      changed_by INT NULL,
      reason VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // 8. Purchases Table (New Purchased Items / Stock Restocking)
  await db.query(`
    CREATE TABLE IF NOT EXISTS purchases (
      id INT AUTO_INCREMENT PRIMARY KEY,
      product_id INT NULL,
      item_name VARCHAR(255) NOT NULL,
      category VARCHAR(100) NOT NULL DEFAULT 'Ingredients',
      supplier_name VARCHAR(150) NULL,
      quantity DECIMAL(10, 2) NOT NULL,
      unit VARCHAR(30) NOT NULL DEFAULT 'pcs',
      unit_price DECIMAL(10, 2) NOT NULL,
      total_amount DECIMAL(10, 2) NOT NULL,
      purchase_date DATE NOT NULL,
      payment_method ENUM('cash', 'card', 'bank_transfer', 'credit') NOT NULL DEFAULT 'cash',
      notes TEXT NULL,
      created_by INT NULL,
      deleted_at TIMESTAMP NULL DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // 9. Operating Expenses Table
  await db.query(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      category VARCHAR(100) NOT NULL DEFAULT 'Other',
      amount DECIMAL(10, 2) NOT NULL,
      expense_date DATE NOT NULL,
      vendor VARCHAR(150) NULL,
      payment_method ENUM('cash', 'card', 'bank_transfer', 'online') NOT NULL DEFAULT 'cash',
      notes TEXT NULL,
      created_by INT NULL,
      deleted_at TIMESTAMP NULL DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // 10. Seed default manager account if users table has no active manager
  const [existingManagers] = await db.query(
    "SELECT id FROM users WHERE username = 'Shakers123' AND deleted_at IS NULL LIMIT 1"
  );
  if (existingManagers.length === 0) {
    const [anyAdmin] = await db.query("SELECT id FROM users WHERE username = 'Shakers123' LIMIT 1");
    const passwordHash = hashPassword('Jana123');
    if (anyAdmin.length === 0) {
      await db.query(
        `INSERT INTO users (username, password_hash, role, full_name, email, is_active)
         VALUES (?, ?, 'manager', ?, ?, TRUE)`,
        ['Shakers123', passwordHash, 'Jana (Operations Manager)', 'manager@mrshakers.com']
      );
      console.log('✓ Seeded default manager account (Shakers123)');
    }
  }
}

if (require.main === module) {
  ensureSchema()
    .then(() => {
      console.log('✓ Database schema migration complete');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Schema migration failed:', err);
      process.exit(1);
    });
}

module.exports = { ensureSchema };
