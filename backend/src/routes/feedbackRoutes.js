const express = require('express');
const router = express.Router();
const FeedbackController = require('../controllers/FeedbackController');
const { authenticate } = require('../middlewares/authMiddleware');

router.post('/', FeedbackController.create);
router.get('/', authenticate, FeedbackController.getAll);
router.delete('/:id', authenticate, FeedbackController.delete);
router.patch('/:id/restore', authenticate, FeedbackController.restore);

module.exports = router;
