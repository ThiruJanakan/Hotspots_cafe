const express = require('express');
const router = express.Router();
const ProductController = require('../controllers/ProductController');
const { authenticate } = require('../middlewares/authMiddleware');

router.get('/', (req, res, next) => ProductController.getAll(req, res, next));
router.get('/:id', (req, res, next) => ProductController.getById(req, res, next));
router.get('/:id/price-history', authenticate, (req, res, next) => ProductController.getPriceHistory(req, res, next));
router.post('/', authenticate, (req, res, next) => ProductController.create(req, res, next));
router.put('/:id', authenticate, (req, res, next) => ProductController.update(req, res, next));
router.patch('/:id/price', authenticate, (req, res, next) => ProductController.changePrice(req, res, next));
router.patch('/:id/availability', authenticate, (req, res, next) => ProductController.toggleAvailability(req, res, next));
router.delete('/:id', authenticate, (req, res, next) => ProductController.delete(req, res, next));
router.patch('/:id/restore', authenticate, (req, res, next) => ProductController.restore(req, res, next));

module.exports = router;
