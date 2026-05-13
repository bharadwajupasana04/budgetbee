/**
 * Simple Linear Regression — implemented from scratch.
 *
 * Uses the ordinary-least-squares (OLS) method to fit a line  y = β₀ + β₁x
 * to a set of (x, y) data points.  The model is then used to forecast the
 * next value in the series.
 */

// ---------------------------------------------------------------------------
// Core algorithm
// ---------------------------------------------------------------------------

interface RegressionResult {
  slope: number;      // β₁
  intercept: number;  // β₀
  rSquared: number;   // coefficient of determination
}

/**
 * Fit a simple linear regression model to arrays of equal-length x / y values.
 */
export function fitLinearRegression(x: number[], y: number[]): RegressionResult {
  const n = x.length;
  if (n < 2) return { slope: 0, intercept: y[0] ?? 0, rSquared: 0 };

  // Means
  const meanX = x.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;

  // Summations for slope
  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    numerator += dx * (y[i] - meanY);
    denominator += dx * dx;
  }

  const slope = denominator === 0 ? 0 : numerator / denominator;
  const intercept = meanY - slope * meanX;

  // R² — coefficient of determination
  const ssRes = y.reduce((acc, yi, i) => {
    const predicted = intercept + slope * x[i];
    return acc + (yi - predicted) ** 2;
  }, 0);
  const ssTot = y.reduce((acc, yi) => acc + (yi - meanY) ** 2, 0);
  const rSquared = ssTot === 0 ? 0 : Math.max(0, 1 - ssRes / ssTot);

  return { slope, intercept, rSquared };
}

/**
 * Predict y for a given x using a fitted model.
 */
export function predict(model: RegressionResult, x: number): number {
  return Math.max(0, model.intercept + model.slope * x);
}

// ---------------------------------------------------------------------------
// Domain helper – forecast monthly expenses
// ---------------------------------------------------------------------------

interface Transaction {
  amount: number;
  date: string;
  type: string;
  categoryId: string;
  description: string;
}

interface Category {
  id: string;
  name: string;
  type: string;
}

export interface CategoryForecast {
  categoryId: string;
  categoryName: string;
  lastMonthActual: number;
  predictedNextMonth: number;
  trend: 'up' | 'down' | 'stable';
  trendPercent: number;
  rSquared: number;
  monthlyHistory: { month: string; amount: number }[];
}

export interface ForecastResult {
  forecasts: CategoryForecast[];
  totalLastMonth: number;
  totalPredicted: number;
  overallTrend: 'up' | 'down' | 'stable';
  overallTrendPercent: number;
  overallRSquared: number;
}

/**
 * Build monthly expense totals per category and run linear regression on each.
 */
export function forecastExpenses(
  transactions: Transaction[],
  categories: Category[],
): ForecastResult {
  const expenses = transactions.filter((t) => t.type === 'expense');

  // Group expenses by month index (0 = earliest month)
  const monthMap = new Map<string, Map<string, number>>();

  for (const t of expenses) {
    const d = new Date(t.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!monthMap.has(key)) monthMap.set(key, new Map());
    const catMap = monthMap.get(key)!;
    catMap.set(t.categoryId, (catMap.get(t.categoryId) ?? 0) + t.amount);
  }

  // Sort months chronologically
  const sortedMonths = [...monthMap.keys()].sort();
  if (sortedMonths.length === 0) {
    return {
      forecasts: [],
      totalLastMonth: 0,
      totalPredicted: 0,
      overallTrend: 'stable',
      overallTrendPercent: 0,
      overallRSquared: 0,
    };
  }

  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const forecasts: CategoryForecast[] = expenseCategories.map((cat) => {
    const xArr: number[] = [];
    const yArr: number[] = [];
    const monthlyHistory: { month: string; amount: number }[] = [];

    sortedMonths.forEach((m, idx) => {
      const amount = monthMap.get(m)?.get(cat.id) ?? 0;
      xArr.push(idx);
      yArr.push(amount);
      monthlyHistory.push({ month: m, amount });
    });

    const model = fitLinearRegression(xArr, yArr);
    const nextIdx = sortedMonths.length;
    const predicted = predict(model, nextIdx);
    const lastMonth = yArr[yArr.length - 1];
    const trendPercent =
      lastMonth === 0
        ? predicted > 0
          ? 100
          : 0
        : ((predicted - lastMonth) / lastMonth) * 100;

    const trend: 'up' | 'down' | 'stable' =
      trendPercent > 5 ? 'up' : trendPercent < -5 ? 'down' : 'stable';

    return {
      categoryId: cat.id,
      categoryName: cat.name,
      lastMonthActual: lastMonth,
      predictedNextMonth: Math.round(predicted * 100) / 100,
      trend,
      trendPercent: Math.round(trendPercent * 10) / 10,
      rSquared: Math.round(model.rSquared * 1000) / 1000,
      monthlyHistory,
    };
  });

  // Overall totals
  const totalLast = forecasts.reduce((a, f) => a + f.lastMonthActual, 0);
  const totalPred = forecasts.reduce((a, f) => a + f.predictedNextMonth, 0);
  const overallPercent =
    totalLast === 0
      ? totalPred > 0
        ? 100
        : 0
      : ((totalPred - totalLast) / totalLast) * 100;

  // Overall R² (weighted avg)
  const totalSpent = forecasts.reduce((a, f) => a + f.lastMonthActual, 0);
  const overallR =
    totalSpent === 0
      ? 0
      : forecasts.reduce((a, f) => a + f.rSquared * f.lastMonthActual, 0) / totalSpent;

  return {
    forecasts: forecasts.filter(
      (f) => f.lastMonthActual > 0 || f.predictedNextMonth > 0,
    ),
    totalLastMonth: Math.round(totalLast * 100) / 100,
    totalPredicted: Math.round(totalPred * 100) / 100,
    overallTrend:
      overallPercent > 5 ? 'up' : overallPercent < -5 ? 'down' : 'stable',
    overallTrendPercent: Math.round(overallPercent * 10) / 10,
    overallRSquared: Math.round(overallR * 1000) / 1000,
  };
}
