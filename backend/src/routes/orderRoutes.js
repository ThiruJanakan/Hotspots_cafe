const express = require('express');
const router = express.Router();
const OrderController = require('../controllers/OrderController');
const { authenticate } = require('../middlewares/authMiddleware');

router.post('/', authenticate, OrderController.createOrder);
router.get('/', authenticate, OrderController.getOrders);
router.get('/detailed', authenticate, OrderController.getDetailedOrders);
router.get('/daily-history', authenticate, OrderController.getDailyHistory);
router.get('/daily-details/:date', authenticate, OrderController.getDailyDetails);
router.get('/:id', authenticate, OrderController.getOrderById);
router.get('/:id/items', authenticate, OrderController.getOrderItems);
router.patch('/:id/status', authenticate, OrderController.updateStatus);
router.delete('/:id', authenticate, OrderController.deleteOrder);
router.patch('/:id/restore', authenticate, OrderController.restoreOrder);

module.exports = router;
