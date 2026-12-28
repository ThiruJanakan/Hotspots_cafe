const express = require('express');
const cors = require('cors');

const isDeployedOnVercel = Boolean(process.env.VERCEL) && process.env.VERCEL_ENV !== 'development';

if (!isDeployedOnVercel) {
  require('dotenv').config();
}

const db = require('./config/db');
const { assertVercelDatabaseConfigured } = require('./config/dbConfig');
const { ensureSchemaOnce } = require('./config/migrate');
const { assertAuthConfig } = require('./utils/auth');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const orderRoutes = require('./routes/orderRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const { notFoundHandler, errorHandler } = require('./middlewares/errorMiddleware');

const app = express();

app.set('trust proxy', 1);

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : null;

app.use(cors(allowedOrigins ? { origin: allowedOrigins } : undefined));
app.use(express.json({ limit: '1mb' }));

// Health Check (verifies Vercel DB config, auth secret, DB connection, and schema readiness)
const healthHandler = async (req, res, next) => {
  try {
    assertVercelDatabaseConfigured();
    assertAuthConfig();
    await db.query('SELECT 1');
    await ensureSchemaOnce();
    res.status(200).json({ status: 'OK', database: 'connected', message: 'Backend is running' });
  } catch (error) {
    next(error);
  }
};
app.get('/api/health', healthHandler);
app.get('/health', healthHandler);

// Ensure database config & schema are initialized once per process before handling API traffic
const ensureDatabaseReady = async (req, res, next) => {
  try {
    assertVercelDatabaseConfigured();
    await ensureSchemaOnce();
    next();
  } catch (error) {
    next(error);
  }
};

app.use('/api', ensureDatabaseReady);

// API Routes (Consistent Route -> Controller -> Service -> Repository architecture)
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/feedback', feedbackRoutes);

// 404 & Centralized Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
