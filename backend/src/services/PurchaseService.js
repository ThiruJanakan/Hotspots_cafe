const AppError = require('../utils/AppError');
const {
  round2,
  todayDateStr,
  requirePositiveInt,
  requireNonEmptyString,
  optionalString,
  requirePositiveNumber,
  requireNonNegativeNumber,
  requireValidDate,
  requireEnum,
  requireBoolean
} = require('../utils/validators');
const PurchaseRepository = require('../repositories/PurchaseRepository');
const ProductRepository = require('../repositories/ProductRepository');

class PurchaseService {
  static async list(query = {}) {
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
    }

    if (startDate && endDate && startDate > endDate) {
      throw new AppError(400, 'startDate cannot be after endDate.');
    }

    return await PurchaseRepository.getAll({
      startDate,
      endDate,
      category: query.category ? String(query.category).trim() : null,
      search: query.search ? String(query.search).trim() : null,
      includeDeleted: query.includeDeleted === 'true'
    });
  }

  static async create(body, userId = null) {
    let productId = null;
    let linkedProduct = null;
    if (body.product_id !== undefined && body.product_id !== null && body.product_id !== '') {
      productId = requirePositiveInt(body.product_id, 'Product ID');
      linkedProduct = await ProductRepository.getById(productId, { includeDeleted: false });
      if (!linkedProduct) {
        throw new AppError(404, 'Selected catalog item was not found or is archived.');
      }
    }

    const itemName = body.item_name !== undefined && String(body.item_name).trim() !== ''
      ? requireNonEmptyString(body.item_name, 'Purchased item name', { min: 2, max: 255 })
      : linkedProduct
        ? linkedProduct.name
        : requireNonEmptyString(body.item_name, 'Purchased item name', { min: 2, max: 255 });

    const category = optionalString(body.category, 'Purchase category', { max: 100, defaultValue: 'Ingredients' }) || 'Ingredients';
    const supplierName = optionalString(body.supplier_name, 'Supplier name', { max: 150, defaultValue: null });
    const quantity = requirePositiveNumber(body.quantity, 'Quantity');
    const unit = optionalString(body.unit, 'Unit', { max: 30, defaultValue: linkedProduct?.unit || 'pcs' }) || 'pcs';
    const unitPrice = requireNonNegativeNumber(body.unit_price, 'Unit purchase price');
    const totalAmount = round2(quantity * unitPrice);
    const purchaseDate = requireValidDate(body.purchase_date, 'Purchase date', {
      allowEmpty: true,
      defaultValue: todayDateStr()
    });
    const paymentMethod = requireEnum(
      body.payment_method,
      'Payment method',
      ['cash', 'card', 'bank_transfer', 'credit'],
      'cash'
    );
    const notes = optionalString(body.notes, 'Notes', { max: 1000, defaultValue: null });
    const saveToCatalog = requireBoolean(body.save_to_catalog, 'save_to_catalog', false);
    const sellingPrice = body.selling_price !== undefined && body.selling_price !== ''
      ? requireNonNegativeNumber(body.selling_price, 'Selling price')
      : 0;

    return await PurchaseRepository.createWithCatalogSync({
      product_id: productId,
      item_name: itemName,
      category,
      supplier_name: supplierName,
      quantity,
      unit,
      unit_price: unitPrice,
      total_amount: totalAmount,
      purchase_date: purchaseDate,
      payment_method: paymentMethod,
      notes,
      created_by: userId,
      save_to_catalog: saveToCatalog,
      selling_price: sellingPrice
    });
  }

  static async update(rawId, body) {
    const id = requirePositiveInt(rawId, 'Purchase ID');
    const existing = await PurchaseRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Purchase record not found or archived.');
    }

    let productId = existing.product_id;
    if (body.product_id !== undefined) {
      if (body.product_id === null || body.product_id === '') {
        productId = null;
      } else {
        productId = requirePositiveInt(body.product_id, 'Product ID');
        const prod = await ProductRepository.getById(productId, { includeDeleted: false });
        if (!prod) {
          throw new AppError(404, 'Selected catalog item does not exist.');
        }
      }
    }

    const itemName = body.item_name !== undefined
      ? requireNonEmptyString(body.item_name, 'Purchased item name', { min: 2, max: 255 })
      : existing.item_name;
    const category = body.category !== undefined
      ? (optionalString(body.category, 'Purchase category', { max: 100, defaultValue: 'Ingredients' }) || 'Ingredients')
      : existing.category;
    const supplierName = body.supplier_name !== undefined
      ? optionalString(body.supplier_name, 'Supplier name', { max: 150, defaultValue: null })
      : existing.supplier_name;
    const quantity = body.quantity !== undefined
      ? requirePositiveNumber(body.quantity, 'Quantity')
      : Number(existing.quantity);
    const unit = body.unit !== undefined
      ? (optionalString(body.unit, 'Unit', { max: 30, defaultValue: 'pcs' }) || 'pcs')
      : existing.unit;
    const unitPrice = body.unit_price !== undefined
      ? requireNonNegativeNumber(body.unit_price, 'Unit purchase price')
      : Number(existing.unit_price);
    const totalAmount = round2(quantity * unitPrice);
    const purchaseDate = body.purchase_date !== undefined
      ? requireValidDate(body.purchase_date, 'Purchase date')
      : existing.purchase_date;
    const paymentMethod = body.payment_method !== undefined
      ? requireEnum(body.payment_method, 'Payment method', ['cash', 'card', 'bank_transfer', 'credit'])
      : existing.payment_method;
    const notes = body.notes !== undefined
      ? optionalString(body.notes, 'Notes', { max: 1000, defaultValue: null })
      : existing.notes;

    return await PurchaseRepository.update(id, {
      product_id: productId,
      item_name: itemName,
      category,
      supplier_name: supplierName,
      quantity,
      unit,
      unit_price: unitPrice,
      total_amount: totalAmount,
      purchase_date: purchaseDate,
      payment_method: paymentMethod,
      notes
    });
  }

  static async softDelete(rawId) {
    const id = requirePositiveInt(rawId, 'Purchase ID');
    const existing = await PurchaseRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Purchase record not found or already archived.');
    }
    await PurchaseRepository.softDelete(id, existing);
    return { message: 'Purchase entry archived (soft deleted) successfully.' };
  }

  static async restore(rawId) {
    const id = requirePositiveInt(rawId, 'Purchase ID');
    const existing = await PurchaseRepository.getById(id, { includeDeleted: true });
    if (!existing) {
      throw new AppError(404, 'Purchase record not found.');
    }
    if (!existing.deleted_at) return existing;
    return await PurchaseRepository.restore(id, existing);
  }
}

module.exports = PurchaseService;
