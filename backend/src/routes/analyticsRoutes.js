const express = require('express');
const router = express.Router();
const AnalyticsController = require('../controllers/AnalyticsController');
const { authenticate } = require('../middlewares/authMiddleware');

router.get('/summary', authenticate, AnalyticsController.getSummary);
router.get('/velocity', authenticate, AnalyticsController.getVelocity);
router.get('/product-velocity', authenticate, AnalyticsController.getProductVelocity);
router.get('/social', authenticate, AnalyticsController.getSocialIntel);
router.get('/available-months', authenticate, AnalyticsController.getAvailableMonths);
router.get('/weekly-report', authenticate, AnalyticsController.getWeeklyReport);
router.get('/monthly-report', authenticate, AnalyticsController.getMonthlyReport);

module.exports = router;
