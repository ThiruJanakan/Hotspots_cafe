const OrderRepository = require('../repositories/OrderRepository');

class OrderController {
  static async createOrder(req, res) {
    try {
      const { items, total_price } = req.body;

      if (!items || items.length === 0) {
        return res.status(400).json({ error: 'Order must contain at least one item' });
      }

      const order = await OrderRepository.create({ items, total_price });
      res.status(201).json({ 
        message: 'Order placed successfully', 
        orderId: order.id,
        order 
      });
    } catch (error) {
      console.error('Order Controller Error:', error);
      res.status(500).json({ error: 'Failed to place order' });
    }
  }

  static async getOrders(req, res) {
    try {
      const orders = await OrderRepository.getAll();
      res.json(orders);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  }

  static async getOrderItems(req, res) {
    try {
      const { id } = req.params;
      const items = await OrderRepository.getItems(id);
      res.json(items);
    } catch (error) {
      console.error('Order Controller Items Error:', error);
      res.status(500).json({ error: 'Failed to fetch order items' });
    }
  }
}

module.exports = OrderController;
