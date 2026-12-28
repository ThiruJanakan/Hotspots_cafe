const ExpenseService = require('../services/ExpenseService');

class ExpenseController {
  static async list(req, res, next) {
    try {
      const expenses = await ExpenseService.list(req.query);
      res.status(200).json(expenses);
    } catch (error) {
      next(error);
    }
  }

  static async create(req, res, next) {
    try {
      const expense = await ExpenseService.create(req.body || {}, req.user?.id);
      res.status(201).json({ message: 'Expense recorded successfully', expense });
    } catch (error) {
      next(error);
    }
  }

  static async update(req, res, next) {
    try {
      const expense = await ExpenseService.update(req.params.id, req.body || {});
      res.status(200).json({ message: 'Expense updated successfully', expense });
    } catch (error) {
      next(error);
    }
  }

  static async delete(req, res, next) {
    try {
      const result = await ExpenseService.softDelete(req.params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async restore(req, res, next) {
    try {
      const expense = await ExpenseService.restore(req.params.id);
      res.status(200).json({ message: 'Expense restored successfully', expense });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = ExpenseController;
