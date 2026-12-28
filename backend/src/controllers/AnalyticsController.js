const AnalyticsService = require('../services/AnalyticsService');

class AnalyticsController {
  static async getSummary(req, res, next) {
    try {
      const summary = await AnalyticsService.getSummary();
      res.status(200).json(summary);
    } catch (error) {
      next(error);
    }
  }

  static async getVelocity(req, res, next) {
    try {
      const velocity = await AnalyticsService.getVelocity();
      res.status(200).json(velocity);
    } catch (error) {
      next(error);
    }
  }

  static async getSocialIntel(req, res, next) {
    try {
      const social = await AnalyticsService.getSocialIntel();
      res.status(200).json(social);
    } catch (error) {
      next(error);
    }
  }

  static async getProductVelocity(req, res, next) {
    try {
      const productVelocity = await AnalyticsService.getProductVelocity();
      res.status(200).json(productVelocity);
    } catch (error) {
      next(error);
    }
  }

  static async getAvailableMonths(req, res, next) {
    try {
      const months = await AnalyticsService.getAvailableMonths();
      res.status(200).json(months);
    } catch (error) {
      next(error);
    }
  }

  static async getMonthlyReport(req, res, next) {
    try {
      const report = await AnalyticsService.getMonthlyReport(req.query);
      res.status(200).json(report);
    } catch (error) {
      next(error);
    }
  }

  static async getWeeklyReport(req, res, next) {
    try {
      const report = await AnalyticsService.getWeeklyReport(req.query);
      res.status(200).json(report);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = AnalyticsController;
