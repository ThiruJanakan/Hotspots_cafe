const FeedbackService = require('../services/FeedbackService');

class FeedbackController {
  static async create(req, res, next) {
    try {
      const feedback = await FeedbackService.submit(req.body || {});
      res.status(201).json({ message: 'Thank you for your feedback!', feedback });
    } catch (error) {
      next(error);
    }
  }

  static async getAll(req, res, next) {
    try {
      const includeDeleted = req.query.includeDeleted === 'true';
      const items = await FeedbackService.list({ includeDeleted });
      res.status(200).json(items);
    } catch (error) {
      next(error);
    }
  }

  static async delete(req, res, next) {
    try {
      const result = await FeedbackService.softDelete(req.params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async restore(req, res, next) {
    try {
      const feedback = await FeedbackService.restore(req.params.id);
      res.status(200).json({ message: 'Feedback restored successfully', feedback });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = FeedbackController;
