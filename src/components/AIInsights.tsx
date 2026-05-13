'use client';

import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Brain,
  Sparkles,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface CategoryForecast {
  categoryId: string;
  categoryName: string;
  lastMonthActual: number;
  predictedNextMonth: number;
  trend: 'up' | 'down' | 'stable';
  trendPercent: number;
  rSquared: number;
  monthlyHistory: { month: string; amount: number }[];
}

interface ForecastData {
  forecasts: CategoryForecast[];
  totalLastMonth: number;
  totalPredicted: number;
  overallTrend: 'up' | 'down' | 'stable';
  overallTrendPercent: number;
  overallRSquared: number;
}

const CHART_COLORS = [
  '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
  '#f43f5e', '#ef4444', '#f97316', '#eab308', '#22c55e',
];

function TrendIcon({ trend }: { trend: 'up' | 'down' | 'stable' }) {
  if (trend === 'up') return <TrendingUp className="h-4 w-4 text-rose-400" />;
  if (trend === 'down') return <TrendingDown className="h-4 w-4 text-emerald-400" />;
  return <Minus className="h-4 w-4 text-zinc-400" />;
}

function TrendBadge({ trend, percent }: { trend: 'up' | 'down' | 'stable'; percent: number }) {
  const colorClass =
    trend === 'up'
      ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
      : trend === 'down'
        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
        : 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20';

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${colorClass}`}>
      <TrendIcon trend={trend} />
      {trend === 'stable' ? 'Stable' : `${Math.abs(percent)}%`}
    </span>
  );
}

export function AIInsights() {
  const [data, setData] = useState<ForecastData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/ml/forecast')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch');
        return res.json();
      })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Card className="glass-card border-none">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-400 mr-2" />
          <span className="text-sm text-muted-foreground">Analyzing spending patterns…</span>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="glass-card border-none">
        <CardContent className="flex items-center justify-center py-12 gap-2">
          <AlertCircle className="h-5 w-5 text-rose-400" />
          <span className="text-sm text-muted-foreground">Could not load AI insights.</span>
        </CardContent>
      </Card>
    );
  }

  if (data.forecasts.length === 0) {
    return (
      <Card className="glass-card border-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="inline-flex items-center justify-center h-6 w-6 rounded-md bg-gradient-to-br from-indigo-500 to-purple-600">
              <Brain className="h-3.5 w-3.5 text-white" />
            </span>
            AI Insights
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center py-8">
          <Sparkles className="h-8 w-8 text-indigo-400/50 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            Add more transactions to unlock AI-powered spending forecasts!
          </p>
        </CardContent>
      </Card>
    );
  }

  // Prepare chart data
  const chartData = data.forecasts.map((f) => ({
    name: f.categoryName.length > 10 ? f.categoryName.slice(0, 10) + '…' : f.categoryName,
    'Last Month': f.lastMonthActual,
    Predicted: f.predictedNextMonth,
  }));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload?.length) {
      return (
        <div className="rounded-lg border bg-popover/95 backdrop-blur-sm p-3 shadow-lg">
          <p className="text-sm font-medium mb-1">{label}</p>
          {payload.map((entry: any, i: number) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-muted-foreground">{entry.name}:</span>
              <span className="font-medium">${entry.value}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  // Key insights
  const topIncreasing = [...data.forecasts]
    .filter((f) => f.trend === 'up')
    .sort((a, b) => b.trendPercent - a.trendPercent)
    .slice(0, 2);

  const topDecreasing = [...data.forecasts]
    .filter((f) => f.trend === 'down')
    .sort((a, b) => a.trendPercent - b.trendPercent)
    .slice(0, 2);

  return (
    <Card className="glass-card border-none overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="inline-flex items-center justify-center h-6 w-6 rounded-md bg-gradient-to-br from-indigo-500 to-purple-600">
              <Brain className="h-3.5 w-3.5 text-white" />
            </span>
            AI Spending Forecast
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              ML
            </span>
          </CardTitle>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Model Confidence</p>
              <p className="text-sm font-semibold text-indigo-400">
                {(data.overallRSquared * 100).toFixed(1)}% R²
              </p>
            </div>
            <TrendBadge trend={data.overallTrend} percent={data.overallTrendPercent} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-white/5 p-3 border border-white/5">
            <p className="text-xs text-muted-foreground mb-1">Last Month Total</p>
            <p className="text-xl font-bold">${data.totalLastMonth.toLocaleString()}</p>
          </div>
          <div className="rounded-lg bg-gradient-to-br from-indigo-500/10 to-purple-500/10 p-3 border border-indigo-500/10">
            <p className="text-xs text-muted-foreground mb-1">Predicted Next Month</p>
            <p className="text-xl font-bold text-indigo-400">
              ${data.totalPredicted.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Chart */}
        <div className="pt-2">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={chartData} barCategoryGap="20%">
              <XAxis
                dataKey="name"
                stroke="#888888"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#888888"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `$${v}`}
              />
              <Tooltip content={<CustomTooltip />} cursor={false} />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
              />
              <Bar dataKey="Last Month" fill="#6b7280" radius={[4, 4, 0, 0]} maxBarSize={40} />
              <Bar dataKey="Predicted" radius={[4, 4, 0, 0]} maxBarSize={40}>
                {chartData.map((_, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={CHART_COLORS[index % CHART_COLORS.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Key Insights */}
        {(topIncreasing.length > 0 || topDecreasing.length > 0) && (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-indigo-400" />
              Key Insights
            </p>
            <div className="space-y-1.5">
              {topIncreasing.map((f) => (
                <p key={f.categoryId} className="text-xs text-muted-foreground">
                  <span className="text-rose-400 font-medium">↑ {f.categoryName}</span>{' '}
                  spending is trending up by{' '}
                  <span className="text-rose-400 font-medium">{Math.abs(f.trendPercent)}%</span>
                </p>
              ))}
              {topDecreasing.map((f) => (
                <p key={f.categoryId} className="text-xs text-muted-foreground">
                  <span className="text-emerald-400 font-medium">↓ {f.categoryName}</span>{' '}
                  spending is trending down by{' '}
                  <span className="text-emerald-400 font-medium">{Math.abs(f.trendPercent)}%</span>
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Algorithm info */}
        <div className="pt-2 border-t border-white/5">
          <p className="text-[10px] text-muted-foreground/60">
            Powered by Simple Linear Regression • Trained on your transaction history • R² = {(data.overallRSquared * 100).toFixed(1)}%
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
