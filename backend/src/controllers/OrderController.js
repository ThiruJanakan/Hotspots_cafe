const OrderService = require('../services/OrderService');

class OrderController {
  static async createOrder(req, res, next) {
    try {
      const order = await OrderService.createOrder(req.body || {}, req.user?.id);
      res.status(201).json({
        message: 'Order placed successfully',
        orderId: order.id,
        order
      });
    } catch (error) {
      next(error);
    }
  }

  static async getOrders(req, res, next) {
    try {
      const orders = await OrderService.getOrders(req.query);
      res.status(200).json(orders);
    } catch (error) {
      next(error);
    }
  }

  static async getOrderById(req, res, next) {
    try {
      const order = await OrderService.getOrderById(req.params.id);
      res.status(200).json(order);
    } catch (error) {
      next(error);
    }
  }

  static async getOrderItems(req, res, next) {
    try {
      const items = await OrderService.getOrderItems(req.params.id);
      res.status(200).json(items);
    } catch (error) {
      next(error);
    }
  }

  static async getDetailedOrders(req, res, next) {
    try {
      const orders = await OrderService.getDetailedOrders(req.query);
      res.status(200).json(orders);
    } catch (error) {
      next(error);
    }
  }

  static async getDailyHistory(req, res, next) {
    try {
      const history = await OrderService.getDailyHistory(req.query);
      res.status(200).json(history);
    } catch (error) {
      next(error);
    }
  }

  static async getDailyDetails(req, res, next) {
    try {
      const details = await OrderService.getDailyDetails(req.params.date);
      res.status(200).json(details);
    } catch (error) {
      next(error);
    }
  }

  static async updateStatus(req, res, next) {
    try {
      const order = await OrderService.updateStatus(req.params.id, req.body || {});
      res.status(200).json({ message: 'Order status updated', order });
    } catch (error) {
      next(error);
    }
  }

  static async deleteOrder(req, res, next) {
    try {
      const result = await OrderService.softDelete(req.params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async restoreOrder(req, res, next) {
    try {
      const order = await OrderService.restore(req.params.id);
      res.status(200).json({ message: 'Order restored successfully', order });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = OrderController;
