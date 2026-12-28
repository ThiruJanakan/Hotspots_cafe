const AppError = require('../utils/AppError');
const { requirePositiveInt, optionalString, requireEmail } = require('../utils/validators');
const FeedbackRepository = require('../repositories/FeedbackRepository');

function validateRating(val, label) {
  const num = Number(val);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    throw new AppError(400, `${label} must be a whole rating between 1 and 5.`);
  }
  return num;
}

class FeedbackService {
  static async submit(body) {
    const email = requireEmail(body.email, 'Email address');
    const qualityRating = validateRating(body.ratings?.quality ?? body.quality_rating ?? body.rating, 'Shake Quality rating');
    const serviceRating = validateRating(body.ratings?.service ?? body.service_rating ?? body.rating, 'Service Speed rating');
    const cleanlinessRating = validateRating(body.ratings?.cleanliness ?? body.cleanliness_rating ?? body.rating, 'Store Cleanliness rating');
    const overallRating = Math.round((qualityRating + serviceRating + cleanlinessRating) / 3);

    const derivedName = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
    const customerName = optionalString(body.customer_name, 'Customer name', { max: 100, defaultValue: derivedName || 'VIP Guest' });
    const comment = optionalString(body.comment, 'Comment', { max: 1000, defaultValue: null });

    return await FeedbackRepository.create({
      customerName,
      email,
      rating: overallRating,
      qualityRating,
      serviceRating,
      cleanlinessRating,
      comment
    });
  }

  static async list({ includeDeleted = false } = {}) {
    return await FeedbackRepository.getAll({ includeDeleted });
  }

  static async softDelete(rawId) {
    const id = requirePositiveInt(rawId, 'Feedback ID');
    const existing = await FeedbackRepository.getById(id);
    if (!existing || existing.deleted_at) {
      throw new AppError(404, 'Feedback entry not found.');
    }
    await FeedbackRepository.softDelete(id);
    return { message: 'Feedback archived successfully.' };
  }

  static async restore(rawId) {
    const id = requirePositiveInt(rawId, 'Feedback ID');
    const existing = await FeedbackRepository.getById(id);
    if (!existing) {
      throw new AppError(404, 'Feedback entry not found.');
    }
    return await FeedbackRepository.restore(id);
  }
}

module.exports = FeedbackService;
