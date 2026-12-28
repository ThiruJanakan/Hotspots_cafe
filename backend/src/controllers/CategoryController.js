const CategoryService = require('../services/CategoryService');

class CategoryController {
  static async getAll(req, res, next) {
    try {
      const includeDeleted = req.query.includeDeleted === 'true';
      const categories = await CategoryService.getAll({ includeDeleted });
      res.status(200).json(categories);
    } catch (error) {
      next(error);
    }
  }

  static async create(req, res, next) {
    try {
      const category = await CategoryService.create(req.body || {});
      res.status(201).json({ message: 'Category created successfully', category });
    } catch (error) {
      next(error);
    }
  }

  static async update(req, res, next) {
    try {
      const category = await CategoryService.update(req.params.id, req.body || {});
      res.status(200).json({ message: 'Category updated successfully', category });
    } catch (error) {
      next(error);
    }
  }

  static async delete(req, res, next) {
    try {
      const result = await CategoryService.softDelete(req.params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async restore(req, res, next) {
    try {
      const category = await CategoryService.restore(req.params.id);
      res.status(200).json({ message: 'Category restored successfully', category });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = CategoryController;
