const AppError = require('../utils/AppError');
const {
  requirePositiveInt,
  requireNonEmptyString,
  optionalString,
  requireNonNegativeNumber,
  requirePositiveNumber,
  requireBoolean,
  requireEnum,
  optionalSafeImageUrl
} = require('../utils/validators');
const ProductRepository = require('../repositories/ProductRepository');
const CategoryRepository = require('../repositories/CategoryRepository');

class ProductService {
  async getAllProducts(filters = {}) {
    const parsedFilters = {
      type: filters.type ? String(filters.type).trim() : null,
      availableOnly: filters.availableOnly === 'true' || filters.availableOnly === true,
      includeDeleted: filters.includeDeleted === 'true' || filters.includeDeleted === true,
      categoryId: filters.categoryId ? requirePositiveInt(filters.categoryId, 'categoryId') : null,
      search: filters.search ? String(filters.search).trim() : null
    };
    return await ProductRepository.getAll(parsedFilters);
  }

  async getProductById(rawId) {
    const id = requirePositiveInt(rawId, 'Product ID');
    const product = await ProductRepository.getById(id, { includeDeleted: false });
    if (!product) {
      throw new AppError(404, 'Item not found.');
    }
    return product;
  }

  async getPriceHistory(rawId) {
    const id = requirePositiveInt(rawId, 'Product ID');
    const product = await ProductRepository.getById(id, { includeDeleted: true });
    if (!product) {
      throw new AppError(404, 'Item not found.');
    }
    return await ProductRepository.getPriceHistory(id);
  }

  async _resolveCategoryId(categoryIdInput, fallback = null) {
    if (categoryIdInput === undefined) return fallback;
    if (categoryIdInput === null || categoryIdInput === '') return null;
    const categoryId = requirePositiveInt(categoryIdInput, 'Category ID');
    const category = await CategoryRepository.getById(categoryId, { includeDeleted: false });
    if (!category) {
      throw new AppError(400, 'Selected category does not exist or is archived.');
    }
    return categoryId;
  }

  async createProduct(body, userId = null) {
    const name = requireNonEmptyString(body.name, 'Item name', { min: 2, max: 255 });
    const itemType = requireEnum(body.item_type, 'Item type', ['sale', 'purchase', 'both'], 'sale');

    const price = itemType === 'purchase'
      ? requireNonNegativeNumber(body.price, 'Selling price', { defaultValue: 0 })
      : requirePositiveNumber(body.price, 'Selling price');

    const costPrice = requireNonNegativeNumber(body.cost_price, 'Purchase/Cost price', { defaultValue: 0 });
    const unit = optionalString(body.unit, 'Unit', { max: 30, defaultValue: 'pcs' }) || 'pcs';
    const stockQuantity = requireNonNegativeNumber(body.stock_quantity, 'Stock quantity', { defaultValue: 0 });
    const minStockLevel = requireNonNegativeNumber(body.min_stock_level, 'Minimum stock level', { defaultValue: 0 });
    const sku = optionalString(body.sku, 'SKU', { max: 64, defaultValue: null });
    const description = optionalString(body.description, 'Description', { max: 1000, defaultValue: null });
    const imageUrl = optionalSafeImageUrl(body.image_url, 'Image URL') ?? null;
    const isAvailable = requireBoolean(body.is_available, 'is_available', true);
    const categoryId = await this._resolveCategoryId(body.category_id, null);

    const duplicate = await ProductRepository.findActiveByName(name);
    if (duplicate) {
      throw new AppError(409, `An active item named "${name}" already exists.`);
    }

    const productId = await ProductRepository.create({
      name,
      item_type: itemType,
      price,
      cost_price: costPrice,
      unit,
      stock_quantity: stockQuantity,
      min_stock_level: minStockLevel,
      sku,
      category_id: categoryId,
      image_url: imageUrl,
      description,
      is_available: isAvailable
    });

    if (price > 0 || costPrice > 0) {
      await ProductRepository.logPriceChange({
        productId,
        oldPrice: 0,
        newPrice: price,
        oldCostPrice: 0,
        newCostPrice: costPrice,
        changedBy: userId,
        reason: 'Initial item creation'
      });
    }

    return await ProductRepository.getById(productId, { includeDeleted: false });
  }

  async updateProduct(rawId, body, userId = null) {
    const id = requirePositiveInt(rawId, 'Product ID');
    const existing = await ProductRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Item not found or archived.');
    }

    const name = body.name !== undefined
      ? requireNonEmptyString(body.name, 'Item name', { min: 2, max: 255 })
      : existing.name;

    const itemType = body.item_type !== undefined
      ? requireEnum(body.item_type, 'Item type', ['sale', 'purchase', 'both'])
      : existing.item_type;

    const price = body.price !== undefined
      ? (itemType === 'purchase'
        ? requireNonNegativeNumber(body.price, 'Selling price')
        : requirePositiveNumber(body.price, 'Selling price'))
      : Number(existing.price);

    const costPrice = body.cost_price !== undefined
      ? requireNonNegativeNumber(body.cost_price, 'Purchase/Cost price')
      : Number(existing.cost_price);

    const unit = body.unit !== undefined
      ? (optionalString(body.unit, 'Unit', { max: 30, defaultValue: 'pcs' }) || 'pcs')
      : existing.unit;

    const stockQuantity = body.stock_quantity !== undefined
      ? requireNonNegativeNumber(body.stock_quantity, 'Stock quantity')
      : Number(existing.stock_quantity);

    const minStockLevel = body.min_stock_level !== undefined
      ? requireNonNegativeNumber(body.min_stock_level, 'Minimum stock level')
      : Number(existing.min_stock_level);

    const sku = body.sku !== undefined
      ? optionalString(body.sku, 'SKU', { max: 64, defaultValue: null })
      : existing.sku;

    const description = body.description !== undefined
      ? optionalString(body.description, 'Description', { max: 1000, defaultValue: null })
      : existing.description;

    const parsedImageUrl = optionalSafeImageUrl(body.image_url, 'Image URL');
    const imageUrl = parsedImageUrl !== undefined ? parsedImageUrl : existing.image_url;

    const isAvailable = body.is_available !== undefined
      ? requireBoolean(body.is_available, 'is_available')
      : Boolean(existing.is_available);

    const categoryId = await this._resolveCategoryId(body.category_id, existing.category_id);

    const duplicate = await ProductRepository.findActiveByName(name, id);
    if (duplicate) {
      throw new AppError(409, `Another active item named "${name}" already exists.`);
    }

    const updated = await ProductRepository.update(id, {
      name,
      item_type: itemType,
      price,
      cost_price: costPrice,
      unit,
      stock_quantity: stockQuantity,
      min_stock_level: minStockLevel,
      sku,
      category_id: categoryId,
      image_url: imageUrl,
      description,
      is_available: isAvailable
    });

    const oldPrice = Number(existing.price);
    const oldCostPrice = Number(existing.cost_price);
    if (oldPrice !== price || oldCostPrice !== costPrice) {
      const reason = optionalString(body.price_reason, 'Price change reason', { max: 255, defaultValue: 'Item details updated' });
      await ProductRepository.logPriceChange({
        productId: id,
        oldPrice,
        newPrice: price,
        oldCostPrice,
        newCostPrice: costPrice,
        changedBy: userId,
        reason
      });
    }

    return updated;
  }

  async changePrice(rawId, body, userId = null) {
    const id = requirePositiveInt(rawId, 'Product ID');
    const existing = await ProductRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Item not found or archived.');
    }

    if (body.price === undefined && body.cost_price === undefined) {
      throw new AppError(400, 'Please provide a new selling price or cost price.');
    }

    const newPrice = body.price !== undefined
      ? (existing.item_type === 'purchase'
        ? requireNonNegativeNumber(body.price, 'Selling price')
        : requirePositiveNumber(body.price, 'Selling price'))
      : Number(existing.price);

    const newCostPrice = body.cost_price !== undefined
      ? requireNonNegativeNumber(body.cost_price, 'Purchase/Cost price')
      : Number(existing.cost_price);

    const reason = optionalString(body.reason, 'Reason', { max: 255, defaultValue: 'Manual price adjustment' });

    const oldPrice = Number(existing.price);
    const oldCostPrice = Number(existing.cost_price);

    const updated = await ProductRepository.update(id, {
      ...existing,
      price: newPrice,
      cost_price: newCostPrice
    });

    if (oldPrice !== newPrice || oldCostPrice !== newCostPrice) {
      await ProductRepository.logPriceChange({
        productId: id,
        oldPrice,
        newPrice,
        oldCostPrice,
        newCostPrice,
        changedBy: userId,
        reason
      });
    }

    return updated;
  }

  async toggleAvailability(rawId, body) {
    const id = requirePositiveInt(rawId, 'Product ID');
    const existing = await ProductRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Item not found or archived.');
    }
    const nextAvailable = body.is_available !== undefined
      ? requireBoolean(body.is_available, 'is_available')
      : !Boolean(existing.is_available);

    return await ProductRepository.update(id, {
      ...existing,
      is_available: nextAvailable
    });
  }

  async deleteProduct(rawId) {
    const id = requirePositiveInt(rawId, 'Product ID');
    const existing = await ProductRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Item not found or already archived.');
    }
    await ProductRepository.softDelete(id);
    return { message: 'Item archived (soft deleted) safely. Historical reports remain intact.' };
  }

  async restoreProduct(rawId) {
    const id = requirePositiveInt(rawId, 'Product ID');
    const existing = await ProductRepository.getById(id, { includeDeleted: true });
    if (!existing) {
      throw new AppError(404, 'Item not found.');
    }
    if (!existing.deleted_at) {
      return existing;
    }
    const duplicate = await ProductRepository.findActiveByName(existing.name, id);
    if (duplicate) {
      throw new AppError(409, `Cannot restore: another active item named "${existing.name}" exists.`);
    }
    return await ProductRepository.restore(id);
  }
}

module.exports = new ProductService();
