const ProductService = require('../services/ProductService');

class ProductController {
  async getAll(req, res, next) {
    try {
      const products = await ProductService.getAllProducts(req.query);
      res.status(200).json(products);
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const product = await ProductService.getProductById(req.params.id);
      res.status(200).json(product);
    } catch (error) {
      next(error);
    }
  }

  async getPriceHistory(req, res, next) {
    try {
      const history = await ProductService.getPriceHistory(req.params.id);
      res.status(200).json(history);
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const product = await ProductService.createProduct(req.body || {}, req.user?.id);
      res.status(201).json({
        id: product.id,
        message: 'Item created successfully',
        product
      });
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const product = await ProductService.updateProduct(req.params.id, req.body || {}, req.user?.id);
      res.status(200).json({ message: 'Item updated successfully', product });
    } catch (error) {
      next(error);
    }
  }

  async changePrice(req, res, next) {
    try {
      const product = await ProductService.changePrice(req.params.id, req.body || {}, req.user?.id);
      res.status(200).json({ message: 'Item price updated successfully', product });
    } catch (error) {
      next(error);
    }
  }

  async toggleAvailability(req, res, next) {
    try {
      const product = await ProductService.toggleAvailability(req.params.id, req.body || {});
      res.status(200).json({ message: 'Item availability updated', product });
    } catch (error) {
      next(error);
    }
  }

  async delete(req, res, next) {
    try {
      const result = await ProductService.deleteProduct(req.params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async restore(req, res, next) {
    try {
      const product = await ProductService.restoreProduct(req.params.id);
      res.status(200).json({ message: 'Item restored successfully', product });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ProductController();
