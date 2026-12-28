const PurchaseService = require('../services/PurchaseService');

class PurchaseController {
  static async list(req, res, next) {
    try {
      const purchases = await PurchaseService.list(req.query);
      res.status(200).json(purchases);
    } catch (error) {
      next(error);
    }
  }

  static async create(req, res, next) {
    try {
      const purchase = await PurchaseService.create(req.body || {}, req.user?.id);
      res.status(201).json({ message: 'Purchased item recorded successfully', purchase });
    } catch (error) {
      next(error);
    }
  }

  static async update(req, res, next) {
    try {
      const purchase = await PurchaseService.update(req.params.id, req.body || {});
      res.status(200).json({ message: 'Purchase record updated successfully', purchase });
    } catch (error) {
      next(error);
    }
  }

  static async delete(req, res, next) {
    try {
      const result = await PurchaseService.softDelete(req.params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async restore(req, res, next) {
    try {
      const purchase = await PurchaseService.restore(req.params.id);
      res.status(200).json({ message: 'Purchase record restored successfully', purchase });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = PurchaseController;
