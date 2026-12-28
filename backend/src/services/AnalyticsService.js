const AppError = require('../utils/AppError');
const { round2, todayDateStr, requireValidDate } = require('../utils/validators');
const AnalyticsRepository = require('../repositories/AnalyticsRepository');

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseUtcDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(dt) {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMondayOfWeek(dateStr) {
  const dt = parseUtcDate(dateStr);
  const dow = dt.getUTCDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + offset);
  return formatUtcDate(dt);
}

function addDays(dateStr, days) {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUtcDate(dt);
}

class AnalyticsService {
  static async getSummary() {
    const today = todayDateStr();
    const currentMonthPrefix = today.slice(0, 7);
    return await AnalyticsRepository.getSummary(today, currentMonthPrefix);
  }

  static async getVelocity() {
    return await AnalyticsRepository.getSelectionVelocity();
  }

  static async getSocialIntel() {
    return await AnalyticsRepository.getSocialIntel();
  }

  static async getProductVelocity() {
    return await AnalyticsRepository.getProductVelocity();
  }

  static async getAvailableMonths() {
    return await AnalyticsRepository.getAvailableMonths();
  }

  static async getWeeklyReport(query = {}) {
    const baseDate = query.weekStart
      ? requireValidDate(query.weekStart, 'weekStart')
      : query.date
        ? requireValidDate(query.date, 'date')
        : todayDateStr();

    const weekStart = getMondayOfWeek(baseDate);
    const weekEnd = addDays(weekStart, 6);
    const trendStartDate = addDays(weekStart, -49); // 8 weeks total (selected week + 7 preceding weeks)

    const [raw, activeDates] = await Promise.all([
      AnalyticsRepository.getRangeReportData(weekStart, weekEnd, trendStartDate, weekEnd),
      AnalyticsRepository.getAvailableDates()
    ]);

    const totalRevenue = round2(Number(raw.orderAgg.totalRevenue) || 0);
    const totalDiscounts = round2(Number(raw.orderAgg.totalDiscounts) || 0);
    const grossSales = round2(Number(raw.orderAgg.grossSales) || 0);
    const totalOrders = Number(raw.orderAgg.totalOrders) || 0;
    const unitsSold = Number(raw.unitAgg.unitsSold) || 0;
    const purchaseCosts = round2(raw.purchaseByCat.reduce((sum, r) => sum + Number(r.total || 0), 0));
    const operatingExpenses = round2(raw.expenseByCat.reduce((sum, r) => sum + Number(r.total || 0), 0));
    const totalExpenses = round2(purchaseCosts + operatingExpenses);
    const netProfit = round2(totalRevenue - totalExpenses);
    const profitMarginPercent = totalRevenue > 0 ? round2((netProfit / totalRevenue) * 100) : 0;
    const avgOrderValue = totalOrders > 0 ? round2(totalRevenue / totalOrders) : 0;

    const orderDayMap = new Map(raw.dailyOrders.map((r) => [r.date, r]));
    const unitDayMap = new Map(raw.dailyUnits.map((r) => [r.date, r]));
    const purchaseDayMap = new Map(raw.dailyPurchases.map((r) => [r.date, r]));
    const expenseDayMap = new Map(raw.dailyExpenses.map((r) => [r.date, r]));

    // 7-day breakdown Mon..Sun
    const dailyBreakdown = [];
    for (let i = 0; i < 7; i += 1) {
      const dtStr = addDays(weekStart, i);
      const dt = parseUtcDate(dtStr);
      const orders = Number(orderDayMap.get(dtStr)?.orders || 0);
      const revenue = round2(Number(orderDayMap.get(dtStr)?.revenue || 0));
      const dayUnits = Number(unitDayMap.get(dtStr)?.unitsSold || 0);
      const purchases = round2(Number(purchaseDayMap.get(dtStr)?.purchases || 0));
      const opExp = round2(Number(expenseDayMap.get(dtStr)?.expenses || 0));
      const totExp = round2(purchases + opExp);
      dailyBreakdown.push({
        date: dtStr,
        dayName: DAY_NAMES[dt.getUTCDay()],
        orders,
        unitsSold: dayUnits,
        revenue,
        purchases,
        operatingExpenses: opExp,
        totalExpenses: totExp,
        profit: round2(revenue - totExp)
      });
    }

    // 8-week comparison trend
    const weeklyTrend = [];
    for (let w = 7; w >= 0; w -= 1) {
      const wStart = addDays(weekStart, -w * 7);
      const wEnd = addDays(wStart, 6);
      let wRev = 0;
      let wOrd = 0;
      let wPurch = 0;
      let wOpEx = 0;
      for (let d = 0; d < 7; d += 1) {
        const dtStr = addDays(wStart, d);
        wRev += Number(orderDayMap.get(dtStr)?.revenue || 0);
        wOrd += Number(orderDayMap.get(dtStr)?.orders || 0);
        wPurch += Number(purchaseDayMap.get(dtStr)?.purchases || 0);
        wOpEx += Number(expenseDayMap.get(dtStr)?.expenses || 0);
      }
      wRev = round2(wRev);
      wPurch = round2(wPurch);
      wOpEx = round2(wOpEx);
      const wTotExp = round2(wPurch + wOpEx);
      weeklyTrend.push({
        weekStart: wStart,
        weekEnd: wEnd,
        label: `${wStart.slice(5)} – ${wEnd.slice(5)}`,
        revenue: wRev,
        orders: wOrd,
        purchases: wPurch,
        operatingExpenses: wOpEx,
        totalExpenses: wTotExp,
        profit: round2(wRev - wTotExp)
      });
    }

    const expenseBreakdown = [
      ...raw.purchaseByCat.map((r) => ({
        category: r.category,
        type: 'purchase',
        entries: Number(r.entries) || 0,
        amount: round2(Number(r.total) || 0)
      })),
      ...raw.expenseByCat.map((r) => ({
        category: r.category,
        type: 'operating',
        entries: Number(r.entries) || 0,
        amount: round2(Number(r.total) || 0)
      }))
    ].sort((a, b) => b.amount - a.amount);

    const seenWeeks = new Map();
    for (const dtStr of activeDates) {
      const ws = getMondayOfWeek(dtStr);
      if (!seenWeeks.has(ws)) {
        const we = addDays(ws, 6);
        seenWeeks.set(ws, { weekStart: ws, weekEnd: we, label: `${ws} to ${we}` });
      }
    }

    return {
      period: {
        weekStart,
        weekEnd,
        label: `${weekStart} to ${weekEnd}`
      },
      availableWeeks: Array.from(seenWeeks.values()).slice(0, 12),
      summary: {
        totalRevenue,
        grossSales,
        totalDiscounts,
        totalOrders,
        unitsSold,
        avgOrderValue,
        purchaseCosts,
        operatingExpenses,
        totalExpenses,
        netProfit,
        profitMarginPercent
      },
      expenseBreakdown,
      dailyBreakdown,
      weeklyTrend,
      topProducts: raw.topProducts.map((p) => ({
        ...p,
        units_sold: Number(p.units_sold) || 0,
        revenue: round2(Number(p.revenue) || 0)
      }))
    };
  }

  static async getMonthlyReport(query = {}) {
    const now = new Date();
    const year = query.year !== undefined ? Number(query.year) : now.getFullYear();
    const month = query.month !== undefined ? Number(query.month) : now.getMonth() + 1;

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new AppError(400, 'year must be a valid 4-digit year between 2000 and 2100.');
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new AppError(400, 'month must be an integer between 1 and 12.');
    }

    const raw = await AnalyticsRepository.getMonthlyReport(year, month);

    const totalRevenue = round2(Number(raw.orderAgg.totalRevenue) || 0);
    const totalDiscounts = round2(Number(raw.orderAgg.totalDiscounts) || 0);
    const grossSales = round2(Number(raw.orderAgg.grossSales) || 0);
    const totalOrders = Number(raw.orderAgg.totalOrders) || 0;
    const unitsSold = Number(raw.unitAgg.unitsSold) || 0;

    const purchaseCosts = round2(raw.purchaseByCat.reduce((sum, r) => sum + Number(r.total || 0), 0));
    const operatingExpenses = round2(raw.expenseByCat.reduce((sum, r) => sum + Number(r.total || 0), 0));
    const totalExpenses = round2(purchaseCosts + operatingExpenses);
    const netProfit = round2(totalRevenue - totalExpenses);
    const profitMarginPercent = totalRevenue > 0 ? round2((netProfit / totalRevenue) * 100) : 0;
    const avgOrderValue = totalOrders > 0 ? round2(totalRevenue / totalOrders) : 0;

    // Combine expense breakdown by category
    const expenseBreakdown = [
      ...raw.purchaseByCat.map((r) => ({
        category: r.category,
        type: 'purchase',
        entries: Number(r.entries) || 0,
        amount: round2(Number(r.total) || 0)
      })),
      ...raw.expenseByCat.map((r) => ({
        category: r.category,
        type: 'operating',
        entries: Number(r.entries) || 0,
        amount: round2(Number(r.total) || 0)
      }))
    ].sort((a, b) => b.amount - a.amount);

    // 12-month trend for the selected year
    const orderMonthMap = new Map(raw.yearOrders.map((r) => [Number(r.m), r]));
    const purchaseMonthMap = new Map(raw.yearPurchases.map((r) => [Number(r.m), r]));
    const expenseMonthMap = new Map(raw.yearExpenses.map((r) => [Number(r.m), r]));

    const monthlyTrend = MONTH_LABELS.map((label, idx) => {
      const m = idx + 1;
      const rev = round2(Number(orderMonthMap.get(m)?.revenue || 0));
      const orders = Number(orderMonthMap.get(m)?.orders || 0);
      const purch = round2(Number(purchaseMonthMap.get(m)?.purchases || 0));
      const opExp = round2(Number(expenseMonthMap.get(m)?.expenses || 0));
      const totExp = round2(purch + opExp);
      const prof = round2(rev - totExp);
      return {
        month: m,
        monthKey: `${year}-${String(m).padStart(2, '0')}`,
        label,
        revenue: rev,
        orders,
        purchases: purch,
        operatingExpenses: opExp,
        totalExpenses: totExp,
        profit: prof
      };
    });

    // Day-by-day breakdown inside the selected month
    const dayMap = new Map();
    const ensureDay = (dt) => {
      if (!dayMap.has(dt)) {
        dayMap.set(dt, {
          date: dt,
          orders: 0,
          revenue: 0,
          purchases: 0,
          operatingExpenses: 0,
          totalExpenses: 0,
          profit: 0
        });
      }
      return dayMap.get(dt);
    };

    for (const r of raw.dailyOrders) {
      const d = ensureDay(r.date);
      d.orders = Number(r.orders) || 0;
      d.revenue = round2(Number(r.revenue) || 0);
    }
    for (const r of raw.dailyPurchases) {
      const d = ensureDay(r.date);
      d.purchases = round2(Number(r.purchases) || 0);
    }
    for (const r of raw.dailyExpenses) {
      const d = ensureDay(r.date);
      d.operatingExpenses = round2(Number(r.expenses) || 0);
    }

    const dailyBreakdown = Array.from(dayMap.values())
      .map((d) => {
        const totalExp = round2(d.purchases + d.operatingExpenses);
        return {
          ...d,
          totalExpenses: totalExp,
          profit: round2(d.revenue - totalExp)
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    return {
      period: {
        year,
        month,
        monthKey: `${year}-${String(month).padStart(2, '0')}`,
        label: `${MONTH_LABELS[month - 1]} ${year}`
      },
      summary: {
        totalRevenue,
        grossSales,
        totalDiscounts,
        totalOrders,
        unitsSold,
        avgOrderValue,
        purchaseCosts,
        operatingExpenses,
        totalExpenses,
        netProfit,
        profitMarginPercent
      },
      expenseBreakdown,
      monthlyTrend,
      dailyBreakdown,
      topProducts: raw.topProducts.map((p) => ({
        ...p,
        units_sold: Number(p.units_sold) || 0,
        revenue: round2(Number(p.revenue) || 0)
      }))
    };
  }
}

module.exports = AnalyticsService;
