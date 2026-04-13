const express = require('express');
const router = express.Router();
const ProductController = require('../controllers/ProductController');

router.get('/', (req, res) => ProductController.getAll(req, res));
router.get('/:id', (req, res) => ProductController.getById(req, res));
router.post('/', (req, res) => ProductController.create(req, res));
router.put('/:id', (req, res) => ProductController.update(req, res));
router.delete('/:id', (req, res) => ProductController.delete(req, res));

module.exports = router;
