const express = require('express');
const router = express.Router();
const PurchaseController = require('../controllers/PurchaseController');
const { authenticate } = require('../middlewares/authMiddleware');

router.get('/', authenticate, PurchaseController.list);
router.post('/', authenticate, PurchaseController.create);
router.put('/:id', authenticate, PurchaseController.update);
router.delete('/:id', authenticate, PurchaseController.delete);
router.patch('/:id/restore', authenticate, PurchaseController.restore);

module.exports = router;
