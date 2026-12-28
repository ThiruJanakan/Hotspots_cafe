const AppError = require('../utils/AppError');
const {
  round2,
  todayDateStr,
  requirePositiveInt,
  requirePositiveNumber,
  requireNonNegativeNumber,
  requireValidDate,
  requireEnum,
  optionalString
} = require('../utils/validators');
const OrderRepository = require('../repositories/OrderRepository');
const ProductRepository = require('../repositories/ProductRepository');
const PurchaseRepository = require('../repositories/PurchaseRepository');
const ExpenseRepository = require('../repositories/ExpenseRepository');

class OrderService {
  static async createOrder(body, userId = null) {
    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw new AppError(400, 'Order must contain at least one item.');
    }

    const paymentMethod = requireEnum(body.payment_method, 'Payment method', ['cash', 'card', 'online'], 'cash');
    const orderDate = requireValidDate(body.order_date, 'Order date', {
      allowEmpty: true,
      defaultValue: todayDateStr()
    });
    const status = requireEnum(body.status, 'Order status', ['pending', 'preparing', 'ready', 'delivered'], 'delivered');
    const notes = optionalString(body.notes, 'Notes', { max: 255, defaultValue: null });

    const normalizedRaw = body.items.map((item, idx) => {
      const productId = requirePositiveInt(item.product_id ?? item.id, `items[${idx}].product_id`);
      const quantity = requirePositiveInt(item.quantity, `items[${idx}].quantity`);
      if (quantity > 1000) {
        throw new AppError(400, `Quantity for item #${idx + 1} cannot exceed 1000.`);
      }
      const customPrice =
        item.unit_price !== undefined && item.unit_price !== null && item.unit_price !== ''
          ? requirePositiveNumber(item.unit_price, `items[${idx}].unit_price`)
          : item.price !== undefined && item.price !== null && item.price !== ''
            ? requirePositiveNumber(item.price, `items[${idx}].price`)
            : null;
      return { product_id: productId, quantity, customPrice };
    });

    const uniqueIds = [...new Set(normalizedRaw.map((i) => i.product_id))];
    const dbProducts = await ProductRepository.getManyActiveByIds(uniqueIds);
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    const lineItems = [];
    let subtotal = 0;

    for (const raw of normalizedRaw) {
      const product = productMap.get(raw.product_id);
      if (!product) {
        throw new AppError(400, `Item #${raw.product_id} does not exist or has been archived.`);
      }
      if (!product.is_available) {
        throw new AppError(400, `"${product.name}" is currently marked unavailable.`);
      }
      if (product.item_type === 'purchase') {
        throw new AppError(400, `"${product.name}" is a purchase-only inventory item and cannot be sold directly.`);
      }

      const unitPrice = raw.customPrice !== null ? raw.customPrice : Number(product.price);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        throw new AppError(400, `Invalid selling price for "${product.name}".`);
      }

      subtotal = round2(subtotal + unitPrice * raw.quantity);
      lineItems.push({
        product_id: product.id,
        name: product.name,
        quantity: raw.quantity,
        unit_price: unitPrice
      });
    }

    const discountAmount = requireNonNegativeNumber(body.discount_amount, 'Discount amount', { defaultValue: 0 });
    if (discountAmount > subtotal) {
      throw new AppError(400, `Discount amount (Rs. ${discountAmount}) cannot exceed subtotal (Rs. ${subtotal}).`);
    }

    const totalPrice = round2(subtotal - discountAmount);

    return await OrderRepository.create({
      userId,
      totalPrice,
      discountAmount,
      paymentMethod,
      orderDate,
      notes,
      status,
      items: lineItems
    });
  }

  static async getOrders(query = {}) {
    const date = query.date ? requireValidDate(query.date, 'date') : null;
    const startDate = query.startDate ? requireValidDate(query.startDate, 'startDate') : null;
    const endDate = query.endDate ? requireValidDate(query.endDate, 'endDate') : null;

    if (startDate && endDate && startDate > endDate) {
      throw new AppError(400, 'startDate cannot be after endDate.');
    }

    const status = query.status
      ? requireEnum(query.status, 'status', ['pending', 'preparing', 'ready', 'delivered', 'cancelled'])
      : null;

    const paymentMethod = query.paymentMethod
      ? requireEnum(query.paymentMethod, 'paymentMethod', ['cash', 'card', 'online'])
      : null;

    return await OrderRepository.getAll({
      date,
      startDate,
      endDate,
      status,
      paymentMethod,
      includeDeleted: query.includeDeleted === 'true',
      search: query.search ? String(query.search).trim() : null,
      limit: query.limit
    });
  }

  static async getOrderById(rawId) {
    const id = requirePositiveInt(rawId, 'Order ID');
    const order = await OrderRepository.getById(id, { includeDeleted: false });
    if (!order) {
      throw new AppError(404, 'Order not found.');
    }
    const items = await OrderRepository.getItems(id);
    return { ...order, items };
  }

  static async getOrderItems(rawId) {
    const id = requirePositiveInt(rawId, 'Order ID');
    const order = await OrderRepository.getById(id, { includeDeleted: true });
    if (!order) {
      throw new AppError(404, 'Order not found.');
    }
    return await OrderRepository.getItems(id);
  }

  static async getDetailedOrders(query = {}) {
    const date = query.date ? requireValidDate(query.date, 'date') : null;
    const startDate = query.startDate ? requireValidDate(query.startDate, 'startDate') : null;
    const endDate = query.endDate ? requireValidDate(query.endDate, 'endDate') : null;
    return await OrderRepository.getDetailedOrders({ date, startDate, endDate });
  }

  static async getDailyHistory(query = {}) {
    let startDate = query.startDate ? requireValidDate(query.startDate, 'startDate') : null;
    let endDate = query.endDate ? requireValidDate(query.endDate, 'endDate') : null;

    if (query.month) {
      if (!/^\d{4}-\d{2}$/.test(String(query.month).trim())) {
        throw new AppError(400, 'month must be in YYYY-MM format.');
      }
      const [y, m] = String(query.month).trim().split('-').map(Number);
      if (m < 1 || m > 12) throw new AppError(400, 'Invalid month in YYYY-MM.');
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      startDate = `${y}-${String(m).padStart(2, '0')}-01`;
      endDate = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    } else if (query.days && !startDate && !endDate) {
      const days = requirePositiveInt(query.days, 'days');
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - (days - 1));
      const fmt = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      startDate = fmt(start);
      endDate = fmt(end);
    }

    if (startDate && endDate && startDate > endDate) {
      throw new AppError(400, 'startDate cannot be after endDate.');
    }

    const daysList = await OrderRepository.getDailyHistory({ startDate, endDate });
    const totals = daysList.reduce(
      (acc, row) => ({
        total_days: acc.total_days + 1,
        total_orders: acc.total_orders + row.active_orders,
        total_units: acc.total_units + row.units_sold,
        total_revenue: round2(acc.total_revenue + row.net_sales),
        total_discounts: round2(acc.total_discounts + row.discounts),
        total_purchases: round2(acc.total_purchases + row.purchase_cost),
        total_expenses: round2(acc.total_expenses + row.operating_expense),
        net_cashflow: round2(acc.net_cashflow + row.net_cashflow)
      }),
      {
        total_days: 0,
        total_orders: 0,
        total_units: 0,
        total_revenue: 0,
        total_discounts: 0,
        total_purchases: 0,
        total_expenses: 0,
        net_cashflow: 0
      }
    );

    return { days: daysList, totals };
  }

  static async getDailyDetails(rawDate) {
    const date = requireValidDate(rawDate, 'date');
    const [orders, itemsBreakdown, purchases, expenses] = await Promise.all([
      OrderRepository.getDetailedOrders({ date }),
      OrderRepository.getDailyItemBreakdown(date),
      PurchaseRepository.getAll({ startDate: date, endDate: date }),
      ExpenseRepository.getAll({ startDate: date, endDate: date })
    ]);

    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const netSales = round2(activeOrders.reduce((s, o) => s + Number(o.total_price), 0));
    const totalDiscounts = round2(activeOrders.reduce((s, o) => s + Number(o.discount_amount || 0), 0));
    const unitsSold = itemsBreakdown.reduce((s, i) => s + Number(i.units_sold || 0), 0);
    const totalPurchases = round2(purchases.reduce((s, p) => s + Number(p.total_amount || 0), 0));
    const totalOperatingExpenses = round2(expenses.reduce((s, e) => s + Number(e.amount || 0), 0));

    const paymentBreakdown = activeOrders.reduce(
      (acc, o) => {
        const key = o.payment_method || 'cash';
        acc[key] = round2((acc[key] || 0) + Number(o.total_price || 0));
        return acc;
      },
      { cash: 0, card: 0, online: 0 }
    );

    return {
      date,
      summary: {
        orders_count: activeOrders.length,
        cancelled_count: orders.length - activeOrders.length,
        units_sold: unitsSold,
        gross_sales: round2(netSales + totalDiscounts),
        discounts: totalDiscounts,
        net_sales: netSales,
        avg_order_value: activeOrders.length > 0 ? round2(netSales / activeOrders.length) : 0,
        purchase_cost: totalPurchases,
        operating_expense: totalOperatingExpenses,
        net_cashflow: round2(netSales - totalPurchases - totalOperatingExpenses),
        payment_breakdown: paymentBreakdown
      },
      orders,
      items_breakdown: itemsBreakdown,
      purchases,
      expenses
    };
  }

  static async updateStatus(rawId, body) {
    const id = requirePositiveInt(rawId, 'Order ID');
    const status = requireEnum(body.status, 'Order status', ['pending', 'preparing', 'ready', 'delivered', 'cancelled']);
    const existing = await OrderRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Order not found.');
    }
    return await OrderRepository.updateStatus(id, status);
  }

  static async softDelete(rawId) {
    const id = requirePositiveInt(rawId, 'Order ID');
    const existing = await OrderRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Order not found or already archived.');
    }
    await OrderRepository.softDelete(id);
    return { message: 'Order archived (soft deleted) successfully.' };
  }

  static async restore(rawId) {
    const id = requirePositiveInt(rawId, 'Order ID');
    const existing = await OrderRepository.getById(id, { includeDeleted: true });
    if (!existing) {
      throw new AppError(404, 'Order not found.');
    }
    return await OrderRepository.restore(id);
  }
}

module.exports = OrderService;
