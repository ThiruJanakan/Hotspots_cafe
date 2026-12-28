const express = require('express');
const router = express.Router();
const CategoryController = require('../controllers/CategoryController');
const { authenticate } = require('../middlewares/authMiddleware');

router.get('/', CategoryController.getAll);
router.post('/', authenticate, CategoryController.create);
router.put('/:id', authenticate, CategoryController.update);
router.delete('/:id', authenticate, CategoryController.delete);
router.patch('/:id/restore', authenticate, CategoryController.restore);

module.exports = router;
