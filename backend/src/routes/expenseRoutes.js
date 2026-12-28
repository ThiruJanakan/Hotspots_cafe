const express = require('express');
const router = express.Router();
const ExpenseController = require('../controllers/ExpenseController');
const { authenticate } = require('../middlewares/authMiddleware');

router.get('/', authenticate, ExpenseController.list);
router.post('/', authenticate, ExpenseController.create);
router.put('/:id', authenticate, ExpenseController.update);
router.delete('/:id', authenticate, ExpenseController.delete);
router.patch('/:id/restore', authenticate, ExpenseController.restore);

module.exports = router;
