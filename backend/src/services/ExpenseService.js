const AppError = require('../utils/AppError');
const {
  todayDateStr,
  requirePositiveInt,
  requireNonEmptyString,
  optionalString,
  requirePositiveNumber,
  requireValidDate,
  requireEnum
} = require('../utils/validators');
const ExpenseRepository = require('../repositories/ExpenseRepository');

class ExpenseService {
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

    return await ExpenseRepository.getAll({
      startDate,
      endDate,
      category: query.category ? String(query.category).trim() : null,
      search: query.search ? String(query.search).trim() : null,
      includeDeleted: query.includeDeleted === 'true'
    });
  }

  static async create(body, userId = null) {
    const title = requireNonEmptyString(body.title, 'Expense title', { min: 2, max: 255 });
    const category = optionalString(body.category, 'Expense category', { max: 100, defaultValue: 'Other' }) || 'Other';
    const amount = requirePositiveNumber(body.amount, 'Expense amount');
    const expenseDate = requireValidDate(body.expense_date, 'Expense date', {
      allowEmpty: true,
      defaultValue: todayDateStr()
    });
    const vendor = optionalString(body.vendor, 'Vendor', { max: 150, defaultValue: null });
    const paymentMethod = requireEnum(
      body.payment_method,
      'Payment method',
      ['cash', 'card', 'bank_transfer', 'online'],
      'cash'
    );
    const notes = optionalString(body.notes, 'Notes', { max: 1000, defaultValue: null });

    return await ExpenseRepository.create({
      title,
      category,
      amount,
      expense_date: expenseDate,
      vendor,
      payment_method: paymentMethod,
      notes,
      created_by: userId
    });
  }

  static async update(rawId, body) {
    const id = requirePositiveInt(rawId, 'Expense ID');
    const existing = await ExpenseRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Expense record not found or archived.');
    }

    const title = body.title !== undefined
      ? requireNonEmptyString(body.title, 'Expense title', { min: 2, max: 255 })
      : existing.title;
    const category = body.category !== undefined
      ? (optionalString(body.category, 'Expense category', { max: 100, defaultValue: 'Other' }) || 'Other')
      : existing.category;
    const amount = body.amount !== undefined
      ? requirePositiveNumber(body.amount, 'Expense amount')
      : Number(existing.amount);
    const expenseDate = body.expense_date !== undefined
      ? requireValidDate(body.expense_date, 'Expense date')
      : existing.expense_date;
    const vendor = body.vendor !== undefined
      ? optionalString(body.vendor, 'Vendor', { max: 150, defaultValue: null })
      : existing.vendor;
    const paymentMethod = body.payment_method !== undefined
      ? requireEnum(body.payment_method, 'Payment method', ['cash', 'card', 'bank_transfer', 'online'])
      : existing.payment_method;
    const notes = body.notes !== undefined
      ? optionalString(body.notes, 'Notes', { max: 1000, defaultValue: null })
      : existing.notes;

    return await ExpenseRepository.update(id, {
      title,
      category,
      amount,
      expense_date: expenseDate,
      vendor,
      payment_method: paymentMethod,
      notes
    });
  }

  static async softDelete(rawId) {
    const id = requirePositiveInt(rawId, 'Expense ID');
    const existing = await ExpenseRepository.getById(id, { includeDeleted: false });
    if (!existing) {
      throw new AppError(404, 'Expense record not found or already archived.');
    }
    await ExpenseRepository.softDelete(id);
    return { message: 'Expense archived (soft deleted) successfully.' };
  }

  static async restore(rawId) {
    const id = requirePositiveInt(rawId, 'Expense ID');
    const existing = await ExpenseRepository.getById(id, { includeDeleted: true });
    if (!existing) {
      throw new AppError(404, 'Expense record not found.');
    }
    if (!existing.deleted_at) return existing;
    return await ExpenseRepository.restore(id);
  }
}

module.exports = ExpenseService;
