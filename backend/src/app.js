const express = require('express');
const cors = require('cors');
require('dotenv').config();

const productRoutes = require('./routes/productRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const OrderController = require('./controllers/OrderController');
const AnalyticsController = require('./controllers/AnalyticsController');

const app = express();

app.use(cors());
app.use(express.json());

// API Routes
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);

// Orders API
app.post('/api/orders', OrderController.createOrder);
app.get('/api/orders', OrderController.getOrders);
app.get('/api/orders/:id/items', OrderController.getOrderItems);

// Analytics API
app.get('/api/analytics/summary', AnalyticsController.getSummary);
app.get('/api/analytics/velocity', AnalyticsController.getVelocity);
app.get('/api/analytics/product-velocity', AnalyticsController.getProductVelocity);
app.get('/api/analytics/social', AnalyticsController.getSocialIntel);

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Backend is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

module.exports = app;
