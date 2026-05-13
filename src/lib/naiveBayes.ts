/**
 * Multinomial Naive Bayes text classifier — implemented from scratch.
 *
 * Uses a bag-of-words representation with Laplace (add-one) smoothing to
 * classify short text descriptions into categories.
 */

// ---------------------------------------------------------------------------
// Core algorithm
// ---------------------------------------------------------------------------

interface TrainedModel {
  /** Total number of training documents */
  totalDocs: number;
  /** Per-class data */
  classes: Map<
    string,
    {
      docCount: number;
      wordCounts: Map<string, number>;
      totalWords: number;
    }
  >;
  /** Full vocabulary size */
  vocabSize: number;
}

/**
 * Tokenize a string into lowercase words, stripping non-alphanumeric chars.
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

/**
 * Train a Naive Bayes model on an array of (document, label) pairs.
 */
export function train(
  documents: string[],
  labels: string[],
): TrainedModel {
  const classes = new Map<
    string,
    { docCount: number; wordCounts: Map<string, number>; totalWords: number }
  >();
  const vocabulary = new Set<string>();

  for (let i = 0; i < documents.length; i++) {
    const label = labels[i];
    const tokens = tokenize(documents[i]);

    if (!classes.has(label)) {
      classes.set(label, { docCount: 0, wordCounts: new Map(), totalWords: 0 });
    }
    const cls = classes.get(label)!;
    cls.docCount++;

    for (const token of tokens) {
      vocabulary.add(token);
      cls.wordCounts.set(token, (cls.wordCounts.get(token) ?? 0) + 1);
      cls.totalWords++;
    }
  }

  return {
    totalDocs: documents.length,
    classes,
    vocabSize: vocabulary.size,
  };
}

export interface PredictionResult {
  label: string;
  confidence: number;
  topPredictions: { label: string; probability: number }[];
}

/**
 * Predict the class of a text document.
 * Returns the most-likely class and a confidence score (0-100%).
 */
export function predictClass(
  model: TrainedModel,
  text: string,
): PredictionResult {
  const tokens = tokenize(text);
  if (tokens.length === 0 || model.totalDocs === 0) {
    return { label: '', confidence: 0, topPredictions: [] };
  }

  const scores: { label: string; logProb: number }[] = [];

  for (const [label, cls] of model.classes) {
    // Prior:  P(class) = docCount / totalDocs
    let logProb = Math.log(cls.docCount / model.totalDocs);

    // Likelihood with Laplace smoothing
    for (const token of tokens) {
      const wordCount = cls.wordCounts.get(token) ?? 0;
      logProb += Math.log(
        (wordCount + 1) / (cls.totalWords + model.vocabSize),
      );
    }

    scores.push({ label, logProb });
  }

  // Sort descending by log-probability
  scores.sort((a, b) => b.logProb - a.logProb);

  // Convert log-probabilities to normalised probabilities (softmax-style)
  const maxLog = scores[0].logProb;
  const expScores = scores.map((s) => ({
    label: s.label,
    exp: Math.exp(s.logProb - maxLog),
  }));
  const sumExp = expScores.reduce((a, s) => a + s.exp, 0);

  const topPredictions = expScores
    .map((s) => ({
      label: s.label,
      probability: Math.round((s.exp / sumExp) * 1000) / 10,
    }))
    .slice(0, 3);

  return {
    label: scores[0].label,
    confidence: topPredictions[0]?.probability ?? 0,
    topPredictions,
  };
}

// ---------------------------------------------------------------------------
// Domain helper – suggest category for a transaction description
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

export interface CategorySuggestion {
  categoryId: string;
  categoryName: string;
  confidence: number;
  topSuggestions: { categoryId: string; categoryName: string; probability: number }[];
}

/**
 * Train on the user's past transactions and predict a category for a new
 * description.
 */
export function suggestCategory(
  description: string,
  transactions: Transaction[],
  categories: Category[],
  transactionType: 'income' | 'expense' = 'expense',
): CategorySuggestion {
  // Filter transactions to matching type and those with known categories
  const relevantCategories = categories.filter((c) => c.type === transactionType);
  const catIdSet = new Set(relevantCategories.map((c) => c.id));
  const relevant = transactions.filter(
    (t) => t.type === transactionType && catIdSet.has(t.categoryId),
  );

  if (relevant.length === 0) {
    return {
      categoryId: '',
      categoryName: '',
      confidence: 0,
      topSuggestions: [],
    };
  }

  // Build training data:  description → category name
  const docs = relevant.map((t) => t.description);
  const labels = relevant.map((t) => {
    const cat = categories.find((c) => c.id === t.categoryId);
    return cat?.name ?? 'Unknown';
  });

  const model = train(docs, labels);
  const result = predictClass(model, description);

  // Map label (category name) back to category id
  const mapToCategory = (name: string) => {
    const cat = relevantCategories.find((c) => c.name === name);
    return { id: cat?.id ?? '', name: cat?.name ?? name };
  };

  const best = mapToCategory(result.label);

  return {
    categoryId: best.id,
    categoryName: best.name,
    confidence: result.confidence,
    topSuggestions: result.topPredictions.map((p) => {
      const mapped = mapToCategory(p.label);
      return {
        categoryId: mapped.id,
        categoryName: mapped.name,
        probability: p.probability,
      };
    }),
  };
}
