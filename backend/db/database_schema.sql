-- Database Schema for MR. SHAKERS
-- 3rd Normal Form (3NF)

CREATE DATABASE IF NOT EXISTS mr_shakers;
USE mr_shakers;

-- Clean up unused tables
DROP TABLE IF EXISTS order_item_toppings;
DROP TABLE IF EXISTS toppings;

-- 1. Categories Table
CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Products Table (Menu Items)
CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    category_id INT,
    image_url VARCHAR(255),
    description TEXT,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- 3. Users Table (for Authentication)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('manager', 'staff', 'customer') DEFAULT 'customer',
    full_name VARCHAR(100),
    email VARCHAR(100) UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Orders Table
CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    total_price DECIMAL(10, 2) NOT NULL,
    status ENUM('pending', 'preparing', 'ready', 'delivered', 'cancelled') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 5. Order Items Junction Table
CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- 6. Feedback Table
CREATE TABLE IF NOT EXISTS feedback (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Initial Data (Clean Slate for New Menu)
DELETE FROM products;
DELETE FROM categories;

INSERT INTO categories (id, name, description) VALUES 
(1, 'Classic', 'Rich traditional milkshakes'),
(2, 'Premium', 'Specialty premium creations'),
(3, 'Bubble Tea', 'Fresh fruit & boba blends'),
(4, 'Sweet Paani Poori', 'Specialty sweet paani poori snacks');

INSERT INTO products (name, price, category_id, image_url, description) VALUES 
('Midnight Silk Milkshake', 349.00, 1, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=800&q=80', 'Rich Chocolate Based Milkshake'),
('Snow cap Milkshake', 349.00, 1, 'https://images.unsplash.com/photo-1579954115545-a95591f28be0?w=800&q=80', 'Smooth Vanilla Based Milkshake'),
('Straw Bae Milkshake', 349.00, 1, 'https://images.unsplash.com/photo-1543648973-1eb94629e7a6?w=800&q=80', 'Fresh Strawberry Based Milkshake'),
('Mr. Milo Milkshake', 449.00, 2, 'https://images.unsplash.com/photo-1553784183-7764d27195f1?w=800&q=80', 'Milo Malt goodness'),
('Liquid Gold Milkshake', 449.00, 2, 'https://images.unsplash.com/photo-1510629954389-c1e0da47d414?w=800&q=80', 'Lucious Mango based'),
('Golden nuts Milkshake', 449.00, 2, 'https://images.unsplash.com/photo-1596434446638-349071424aa4?w=800&q=80', 'Baatham Nuts Indulgence'),
('Coco Moon', 549.00, 3, 'https://images.unsplash.com/photo-1562911791-c7a94dc602a8?w=800&q=80', 'Based on Chocolate + Boba'),
('Berry Bless', 549.00, 3, 'https://images.unsplash.com/photo-1619158403521-ed979ab0aa68?w=800&q=80', 'Based on Strawberry + Boba'),
('Mango Muse', 549.00, 3, 'https://images.unsplash.com/photo-1596434446638-349071424aa4?w=800&q=80', 'Based on Mango + Boba'),
('Cloud Nine', 549.00, 3, 'https://images.unsplash.com/photo-1579954115545-a95591f28be0?w=800&q=80', 'Based on Vanilla + Boba'),
('Boba Milo', 549.00, 3, 'https://images.unsplash.com/photo-1553784183-7764d27195f1?w=800&q=80', 'Based on Milo + Boba'),
('Single Poori', 50.00, 4, 'https://images.unsplash.com/photo-1626132646529-500637532537?w=800&q=80', 'Specialty individual sweet poori'),
('Pack of 6 Poories', 200.00, 4, 'https://images.unsplash.com/photo-1626132646529-500637532537?w=800&q=80', 'Family pack of 6 sweet poories');

INSERT INTO feedback (customer_name, rating, comment) VALUES 
('Alex Rivera', 5, 'The Midnight Silk is absolutely transformative. Best milkshake in the city!'),
('Sarah Chen', 4, 'Bubble tea was fresh, but the line was a bit long. Worth the wait though.'),
('Michael Thorne', 5, 'Sweet Paani Poori is a genius creation. 10/10 vibe here.'),
('Emma Watson', 5, 'Lucious Mango is pure gold. Love the new luxury dashboard too!');

