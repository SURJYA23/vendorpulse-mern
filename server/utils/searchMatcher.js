/**
 * Lightweight, zero-dependency relevance scoring & fuzzy search utility.
 * Supports exact, prefix, substring, multi-token, and Levenshtein typo tolerance.
 */

const normalizeText = (value = '') =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');

const cleanWords = (value = '') =>
  normalizeText(value)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

const tokenize = (query = '') => Array.from(new Set(cleanWords(query)));

const escapeRegex = (str = '') => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Simple singularization stemmer for forgiving category matching
 * (e.g. "groceries" -> "grocer", "vegetables" -> "vegetable").
 */
const normalizeCategoryStem = (value = '') => {
  const s = normalizeText(value);
  if (s.endsWith('ies') && s.length > 4) return `${s.slice(0, -3)}y`;
  if (s.endsWith('es') && s.length > 4) return s.slice(0, -2);
  if (s.endsWith('s') && s.length > 3) return s.slice(0, -1);
  return s;
};

/**
 * Case-insensitive, partial- and singular/plural-friendly category matcher.
 * Returns true if filterCategory is empty or "All".
 */
const matchesCategory = (docCategory = '', filterCategory = '') => {
  const target = normalizeText(filterCategory);
  if (!target || target === 'all') return true;

  const docNorm = normalizeText(docCategory);
  if (!docNorm) return false;

  if (docNorm === target || docNorm.includes(target) || target.includes(docNorm)) {
    return true;
  }

  const docStem = normalizeCategoryStem(docNorm);
  const filterStem = normalizeCategoryStem(target);
  return docStem === filterStem || docStem.includes(filterStem) || filterStem.includes(docStem);
};

/**
 * Computes Levenshtein edit distance between two lowercase strings.
 * Space-optimized O(min(m,n)) two-row DP.
 */
const levenshtein = (a, b) => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const curr = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[b.length];
};

const maxAllowedDistance = (wordLen) => {
  if (wordLen >= 7) return 2;
  if (wordLen >= 4) return 1;
  return 0;
};

/**
 * Computes weighted relevance score for a single text field.
 */
const scoreField = (rawField, normQuery, queryTokens, weights = {}) => {
  if (!rawField || !normQuery) return 0;

  const {
    exact = 100,
    prefix = 60,
    substring = 40,
    token = 25,
    fuzzy = 15,
  } = weights;

  const normField = normalizeText(rawField);
  if (!normField) return 0;

  const fieldWords = cleanWords(rawField);
  let score = 0;

  if (normField === normQuery) {
    score += exact;
  } else if (
    normField.startsWith(normQuery) ||
    fieldWords.some((w) => w.startsWith(normQuery))
  ) {
    score += prefix;
  } else if (normField.includes(normQuery)) {
    score += substring;
  }

  for (const qt of queryTokens) {
    if (fieldWords.some((fw) => fw === qt || fw.startsWith(qt) || fw.includes(qt))) {
      score += token;
      continue;
    }

    const threshold = maxAllowedDistance(qt.length);
    if (threshold > 0) {
      const fuzzyHit = fieldWords.some((fw) => {
        if (Math.abs(fw.length - qt.length) > threshold) return false;
        return levenshtein(qt, fw) <= threshold;
      });
      if (fuzzyHit) {
        score += fuzzy;
      }
    }
  }

  return score;
};

/**
 * Scores a vendor document against a search query.
 */
const scoreVendor = (vendor, query) => {
  const normQuery = normalizeText(query);
  const queryTokens = tokenize(query);
  if (!normQuery || queryTokens.length === 0) return 0;

  const nameScore = scoreField(vendor.shopName || vendor.name, normQuery, queryTokens);
  const categoryScore = scoreField(vendor.category, normQuery, queryTokens);
  const descriptionScore = scoreField(vendor.description, normQuery, queryTokens, {
    exact: 60,
    prefix: 40,
    substring: 30,
    token: 15,
    fuzzy: 10,
  });
  const addressScore = scoreField(vendor.address, normQuery, queryTokens, {
    exact: 50,
    prefix: 35,
    substring: 25,
    token: 15,
    fuzzy: 8,
  });

  return Math.max(nameScore, categoryScore) + Math.min(nameScore, categoryScore) * 0.5 + descriptionScore + addressScore;
};

/**
 * Scores a product document against a search query.
 */
const scoreProduct = (product, query) => {
  const normQuery = normalizeText(query);
  const queryTokens = tokenize(query);
  if (!normQuery || queryTokens.length === 0) return 0;

  const nameScore = scoreField(product.name, normQuery, queryTokens);
  const categoryScore = scoreField(product.category, normQuery, queryTokens);
  const descriptionScore = scoreField(product.description, normQuery, queryTokens, {
    exact: 60,
    prefix: 40,
    substring: 30,
    token: 15,
    fuzzy: 10,
  });

  return Math.max(nameScore, categoryScore) + Math.min(nameScore, categoryScore) * 0.5 + descriptionScore;
};

module.exports = {
  normalizeText,
  tokenize,
  escapeRegex,
  matchesCategory,
  levenshtein,
  scoreVendor,
  scoreProduct,
};
