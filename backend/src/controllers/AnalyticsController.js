const AnalyticsRepository = require('../repositories/AnalyticsRepository');

class AnalyticsController {
  static async getSummary(req, res) {
    try {
      const summary = await AnalyticsRepository.getSummary();
      res.json(summary);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch summary' });
    }
  }

  static async getVelocity(req, res) {
    try {
      const velocity = await AnalyticsRepository.getSelectionVelocity();
      res.json(velocity);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch velocity' });
    }
  }

  static async getSocialIntel(req, res) {
    try {
      const social = await AnalyticsRepository.getSocialIntel();
      res.json(social);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch social intel' });
    }
  }

  static async getProductVelocity(req, res) {
    try {
      const productVelocity = await AnalyticsRepository.getProductVelocity();
      res.json(productVelocity);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch product velocity' });
    }
  }
}

module.exports = AnalyticsController;
