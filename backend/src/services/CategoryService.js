const AppError = require('../utils/AppError');
const { requirePositiveInt, requireNonEmptyString, optionalString } = require('../utils/validators');
const CategoryRepository = require('../repositories/CategoryRepository');

class CategoryService {
  static async getAll({ includeDeleted = false } = {}) {
    return await CategoryRepository.getAll({ includeDeleted });
  }

  static async create(body) {
    const name = requireNonEmptyString(body.name, 'Category name', { min: 2, max: 100 });
    const description = optionalString(body.description, 'Description', { max: 500 });

    const existing = await CategoryRepository.findByName(name);
    if (existing && !existing.deleted_at) {
      throw new AppError(409, `Category "${name}" already exists.`);
    }
    if (existing && existing.deleted_at) {
      await CategoryRepository.restore(existing.id);
      return await CategoryRepository.update(existing.id, { name, description });
    }

    return await CategoryRepository.create({ name, description });
  }

  static async update(rawId, body) {
    const id = requirePositiveInt(rawId, 'Category ID');
    const existing = await CategoryRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Category not found.');
    }

    const name = body.name !== undefined
      ? requireNonEmptyString(body.name, 'Category name', { min: 2, max: 100 })
      : existing.name;
    const description = body.description !== undefined
      ? optionalString(body.description, 'Description', { max: 500 })
      : existing.description;

    const duplicate = await CategoryRepository.findByName(name);
    if (duplicate && duplicate.id !== id && !duplicate.deleted_at) {
      throw new AppError(409, `Another active category named "${name}" already exists.`);
    }

    return await CategoryRepository.update(id, { name, description });
  }

  static async softDelete(rawId) {
    const id = requirePositiveInt(rawId, 'Category ID');
    const existing = await CategoryRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Category not found or already archived.');
    }
    await CategoryRepository.softDelete(id);
    return { message: 'Category archived (soft deleted) successfully.' };
  }

  static async restore(rawId) {
    const id = requirePositiveInt(rawId, 'Category ID');
    const existing = await CategoryRepository.getById(id, { includeDeleted: true });
    if (!existing) {
      throw new AppError(404, 'Category not found.');
    }
    if (!existing.deleted_at) {
      return existing;
    }
    return await CategoryRepository.restore(id);
  }
}

module.exports = CategoryService;
