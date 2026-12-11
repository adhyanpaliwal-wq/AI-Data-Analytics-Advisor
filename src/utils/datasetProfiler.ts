import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  AnalyzeApiPayload,
  CategoryValueCount,
  ColumnCategory,
  ColumnProfile,
  ColumnSemanticType,
  CorrelationMatrix,
  DataQualityIssue,
  DatasetProfile,
  HistogramBin,
  NumericStats,
} from '../types/analytics';

const MISSING_TOKENS = new Set([
  '',
  'na',
  'n/a',
  'null',
  'none',
  'nan',
  'undefined',
  '-',
  '--',
  '?',
  'missing',
]);

const BOOLEAN_TRUE = new Set(['true', 'yes', 'y', '1', 'on']);
const BOOLEAN_FALSE = new Set(['false', 'no', 'n', '0', 'off']);

export interface ParsedDatasetResult {
  headers: string[];
  rows: Record<string, string>[];
  fileFormat: 'CSV' | 'XLSX' | 'XLS' | 'Sample';
  sheetName?: string;
  availableSheets?: string[];
}

function normalizeCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().split('T')[0];
  }
  return String(val);
}

function isMissingValue(raw: string): boolean {
  return MISSING_TOKENS.has(raw.trim().toLowerCase());
}

function parseNumericStrict(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || isMissingValue(trimmed)) return null;
  // Strip common currency symbols and thousands separators cleanly
  const cleaned = trimmed.replace(/^[$€£¥₹]\s*/, '').replace(/,/g, '').replace(/%$/, '');
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function isDateLike(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /^\d+$/.test(trimmed)) return false;
  // Match common ISO, slash, dash, or month-name date patterns
  const looksLikeDate =
    /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(trimmed) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(trimmed) ||
    /^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}/.test(trimmed) ||
    /^\d{4}-\d{2}$/.test(trimmed);
  if (!looksLikeDate) return false;
  const ts = Date.parse(trimmed);
  return !Number.isNaN(ts);
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function computeHistogram(sorted: number[], min: number, max: number): HistogramBin[] {
  if (sorted.length === 0) return [];
  if (min === max) {
    return [{ label: formatNumberShort(min), min, max, count: sorted.length }];
  }
  const binCount = Math.min(10, Math.max(5, Math.ceil(Math.sqrt(sorted.length))));
  const width = (max - min) / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => {
    const bMin = min + i * width;
    const bMax = i === binCount - 1 ? max : min + (i + 1) * width;
    return {
      label: `${formatNumberShort(bMin)}–${formatNumberShort(bMax)}`,
      min: bMin,
      max: bMax,
      count: 0,
    };
  });

  for (const val of sorted) {
    let idx = Math.floor((val - min) / width);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    bins[idx].count += 1;
  }
  return bins;
}

export function formatNumberShort(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  if (Number.isInteger(n)) return n.toLocaleString();
  if (abs < 1 && abs > 0) return n.toFixed(3);
  return n.toFixed(2);
}

function computeNumericStats(values: number[]): NumericStats {
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const min = sorted[0];
  const max = sorted[count - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;
  const median = quantile(sorted, 0.5);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  const variance =
    count > 1
      ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (count - 1)
      : 0;
  const stdDev = Math.sqrt(variance);

  const skewness =
    stdDev > 0 && count > 2
      ? sorted.reduce((acc, v) => acc + ((v - mean) / stdDev) ** 3, 0) / count
      : 0;

  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;
  const outliers = iqr > 0 ? sorted.filter((v) => v < lowerBound || v > upperBound) : [];

  return {
    count,
    mean,
    median,
    stdDev,
    min,
    max,
    q1,
    q3,
    iqr,
    sum,
    skewness,
    outlierCount: outliers.length,
    outlierBounds: [lowerBound, upperBound],
    sampleOutliers: Array.from(new Set(outliers)).slice(0, 6),
    histogram: computeHistogram(sorted, min, max),
  };
}

function pearsonCorrelation(xs: Array<number | null>, ys: Array<number | null>): number {
  let n = 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;
  let sumY2 = 0;

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === null || y === null) continue;
    n += 1;
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumX2 += x * x;
    sumY2 += y * y;
  }

  if (n < 3) return 0;
  const num = n * sumXY - sumX * sumY;
  const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
  if (den === 0 || !Number.isFinite(den)) return 0;
  return Math.max(-1, Math.min(1, num / den));
}

export async function parseUploadedFile(file: File, targetSheet?: string): Promise<ParsedDatasetResult> {
  const lowerName = file.name.toLowerCase();
  const isCsv = lowerName.endsWith('.csv');
  const isXlsx = lowerName.endsWith('.xlsx');
  const isXls = lowerName.endsWith('.xls');

  if (!isCsv && !isXlsx && !isXls) {
    throw new Error(
      `Unsupported file format "${file.name}". Please upload a valid .csv, .xlsx, or .xls dataset.`
    );
  }

  if (file.size === 0) {
    throw new Error('The uploaded file is empty (0 bytes). Please choose a populated dataset.');
  }

  if (isCsv) {
    const text = await file.text();
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.trim(),
    });

    if (parsed.errors.length > 0 && (!parsed.data || parsed.data.length === 0)) {
      throw new Error(`Could not parse CSV file: ${parsed.errors[0].message}`);
    }

    const headers = (parsed.meta.fields || []).filter((h) => h.length > 0);
    if (headers.length === 0) {
      throw new Error('No column headers were found in the CSV file.');
    }

    const rows = parsed.data.map((row) => {
      const obj: Record<string, string> = {};
      for (const h of headers) {
        obj[h] = normalizeCell(row[h]);
      }
      return obj;
    });

    if (rows.length === 0) {
      throw new Error('The CSV file contains headers but 0 data rows.');
    }

    return { headers, rows, fileFormat: 'CSV' };
  }

  // Excel (.xlsx / .xls)
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The Excel workbook does not contain any worksheets.');
  }

  const chosenSheet =
    targetSheet && workbook.SheetNames.includes(targetSheet)
      ? targetSheet
      : workbook.SheetNames[0];

  const worksheet = workbook.Sheets[chosenSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (matrix.length < 2) {
    throw new Error(`Worksheet "${chosenSheet}" must include a header row and at least 1 data row.`);
  }

  const rawHeaders = matrix[0].map((cell, idx) => {
    const label = normalizeCell(cell).trim();
    return label.length > 0 ? label : `Column_${idx + 1}`;
  });

  // Ensure unique header names
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const count = seen.get(h) ?? 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h}_${count + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const rowArr = matrix[r];
    if (!rowArr || rowArr.every((c) => normalizeCell(c).trim() === '')) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = normalizeCell(rowArr[c]);
    }
    rows.push(obj);
  }

  if (rows.length === 0) {
    throw new Error(`Worksheet "${chosenSheet}" contains headers but no populated rows.`);
  }

  return {
    headers,
    rows,
    fileFormat: isXlsx ? 'XLSX' : 'XLS',
    sheetName: chosenSheet,
    availableSheets: workbook.SheetNames,
  };
}

export function parseCsvString(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  const headers = (parsed.meta.fields || []).filter((h) => h.length > 0);
  const rows = parsed.data.map((row) => {
    const obj: Record<string, string> = {};
    for (const h of headers) {
      obj[h] = normalizeCell(row[h]);
    }
    return obj;
  });
  return { headers, rows };
}

export function profileDataset(
  datasetName: string,
  fileSizeBytes: number,
  parsed: ParsedDatasetResult
): DatasetProfile {
  const { headers, rows, fileFormat, sheetName, availableSheets } = parsed;
  const totalRows = rows.length;
  const totalColumns = headers.length;

  // Duplicate row detection
  const rowSignatures = new Map<string, number>();
  const duplicateRowIndices: number[] = [];
  for (let i = 0; i < totalRows; i++) {
    const sig = headers.map((h) => (rows[i][h] ?? '').trim()).join('\u0001');
    if (rowSignatures.has(sig)) {
      duplicateRowIndices.push(i + 1); // 1-indexed data row
    } else {
      rowSignatures.set(sig, i);
    }
  }
  const duplicateRowCount = duplicateRowIndices.length;
  const duplicateRowPercentage = totalRows > 0 ? (duplicateRowCount / totalRows) * 100 : 0;

  let totalMissingCells = 0;
  const columns: ColumnProfile[] = [];
  const qualityIssues: DataQualityIssue[] = [];
  const numericSeriesByCol = new Map<string, Array<number | null>>();

  headers.forEach((colName, index) => {
    const rawValues = rows.map((r) => r[colName] ?? '');
    let missingCount = 0;
    const nonMissingRaw: string[] = [];

    for (const val of rawValues) {
      if (isMissingValue(val)) {
        missingCount += 1;
      } else {
        nonMissingRaw.push(val);
      }
    }

    totalMissingCells += missingCount;
    const missingPercentage = totalRows > 0 ? (missingCount / totalRows) * 100 : 0;

    // Evaluate type candidates across non-missing values
    const parsedNums: Array<number | null> = rawValues.map((v) =>
      isMissingValue(v) ? null : parseNumericStrict(v)
    );
    const validNumbers = parsedNums.filter((n): n is number => n !== null);
    const nonNumericStrs = nonMissingRaw.filter((v) => parseNumericStrict(v) === null);
    const dateMatches = nonMissingRaw.filter((v) => isDateLike(v));
    const boolMatches = nonMissingRaw.filter((v) => {
      const l = v.trim().toLowerCase();
      return BOOLEAN_TRUE.has(l) || BOOLEAN_FALSE.has(l);
    });

    const nonMissingCount = nonMissingRaw.length;
    const numericRatio = nonMissingCount > 0 ? validNumbers.length / nonMissingCount : 0;
    const dateRatio = nonMissingCount > 0 ? dateMatches.length / nonMissingCount : 0;
    const boolRatio = nonMissingCount > 0 ? boolMatches.length / nonMissingCount : 0;

    const uniqueNormalized = new Set(nonMissingRaw.map((v) => v.trim()));
    const uniqueCount = uniqueNormalized.size;
    const uniquePercentage = nonMissingCount > 0 ? (uniqueCount / nonMissingCount) * 100 : 0;

    let detectedType: ColumnSemanticType = 'Categorical';
    let category: ColumnCategory = 'categorical';
    const qualityFlags: string[] = [];

    const colNameLower = colName.toLowerCase();
    const looksLikeIdName =
      /(^id$|_id$|id$|^uuid|^code$|^sku$|customer_id|order_id|transaction_id|account_id)/.test(
        colNameLower
      );

    if (nonMissingCount === 0) {
      detectedType = 'Categorical';
      category = 'categorical';
      qualityFlags.push('All values missing');
    } else if (boolRatio >= 0.95 && uniqueCount <= 4) {
      detectedType = 'Boolean';
      category = 'categorical';
    } else if (dateRatio >= 0.85) {
      detectedType = 'Date / Time';
      category = 'datetime';
      if (dateRatio < 1) {
        qualityFlags.push('Mixed date formats');
      }
    } else if (numericRatio >= 0.85) {
      const isAllInts = validNumbers.every((n) => Number.isInteger(n));
      if (looksLikeIdName && uniquePercentage > 90 && isAllInts) {
        detectedType = 'Text / Identifier';
        category = 'text';
      } else {
        detectedType = isAllInts ? 'Numeric (Integer)' : 'Numeric (Float)';
        category = 'numerical';
        numericSeriesByCol.set(colName, parsedNums);
      }
      if (nonNumericStrs.length > 0) {
        qualityFlags.push(`${nonNumericStrs.length} non-numeric entries`);
      }
    } else {
      const avgLength =
        nonMissingRaw.reduce((acc, v) => acc + v.trim().length, 0) / nonMissingCount;
      if ((uniquePercentage > 75 && uniqueCount > 25) || avgLength > 42 || looksLikeIdName) {
        detectedType = 'Text / Identifier';
        category = 'text';
      } else {
        detectedType = 'Categorical';
        category = 'categorical';
      }
    }

    // Check whitespace / casing inconsistencies in categorical / text columns
    if (category === 'categorical' && nonMissingCount > 0) {
      const whitespaceIssues = nonMissingRaw.filter((v) => v !== v.trim()).length;
      const lowerMap = new Map<string, Set<string>>();
      for (const v of nonMissingRaw) {
        const trimmed = v.trim();
        const key = trimmed.toLowerCase();
        if (!lowerMap.has(key)) lowerMap.set(key, new Set());
        lowerMap.get(key)!.add(trimmed);
      }
      const casingVariants = Array.from(lowerMap.values()).filter((s) => s.size > 1);

      if (whitespaceIssues > 0) {
        qualityFlags.push(`${whitespaceIssues} leading/trailing spaces`);
        qualityIssues.push({
          id: `ws-${index}`,
          category: 'Inconsistent Values',
          severity: 'Advisory',
          column: colName,
          title: `Whitespace inconsistency in "${colName}"`,
          description: `${whitespaceIssues} cell(s) contain extra leading or trailing whitespace that can split identical categories.`,
          affectedCount: whitespaceIssues,
          affectedPercentage: (whitespaceIssues / totalRows) * 100,
          suggestion: `Trim whitespace across all values in "${colName}" before grouping or encoding.`,
        });
      }

      if (casingVariants.length > 0) {
        const examples = casingVariants
          .slice(0, 2)
          .map((set) => Array.from(set).join(' vs '))
          .join('; ');
        qualityFlags.push('Inconsistent letter casing');
        qualityIssues.push({
          id: `case-${index}`,
          category: 'Inconsistent Values',
          severity: 'Moderate',
          column: colName,
          title: `Inconsistent category casing in "${colName}"`,
          description: `Equivalent labels use different letter cases (e.g., ${examples}), inflating unique category counts.`,
          affectedCount: casingVariants.reduce((sum, s) => sum + s.size, 0),
          affectedPercentage: 0,
          suggestion: `Standardize "${colName}" text casing (e.g., Title Case or lowercase) during preprocessing.`,
        });
      }
    }

    // Missing value quality issue
    if (missingCount > 0) {
      qualityFlags.push(`${missingPercentage.toFixed(1)}% missing`);
      const severity =
        missingPercentage >= 20 ? 'Critical' : missingPercentage >= 5 ? 'Moderate' : 'Advisory';
      qualityIssues.push({
        id: `miss-${index}`,
        category: 'Missing Values',
        severity,
        column: colName,
        title: `Missing values in "${colName}"`,
        description: `${missingCount.toLocaleString()} of ${totalRows.toLocaleString()} rows (${missingPercentage.toFixed(
          1
        )}%) are empty or contain null placeholders.`,
        affectedCount: missingCount,
        affectedPercentage: missingPercentage,
        suggestion:
          category === 'numerical'
            ? `Impute missing values in "${colName}" with the median (robust to outliers) or drop rows if missingness is under 5%.`
            : `Impute "${colName}" with the mode or assign an explicit "Unknown" category before model training.`,
      });
    }

    // Mixed / incorrect type issue
    if (category === 'numerical' && nonNumericStrs.length > 0) {
      const examples = Array.from(new Set(nonNumericStrs)).slice(0, 3).join(', ');
      qualityIssues.push({
        id: `type-${index}`,
        category: 'Incorrect Data Types',
        severity: 'Critical',
        column: colName,
        title: `Mixed data types in numeric column "${colName}"`,
        description: `Column "${colName}" is predominantly numeric (${(numericRatio * 100).toFixed(
          1
        )}%), but ${nonNumericStrs.length} value(s) could not be parsed as numbers (e.g., ${examples}).`,
        affectedCount: nonNumericStrs.length,
        affectedPercentage: (nonNumericStrs.length / totalRows) * 100,
        suggestion: `Clean or coerce non-numeric strings in "${colName}" and convert the column to a strict float/integer type.`,
      });
    }

    let numericStats: NumericStats | undefined;
    if (category === 'numerical' && validNumbers.length > 0) {
      numericStats = computeNumericStats(validNumbers);
      if (numericStats.outlierCount > 0) {
        qualityFlags.push(`${numericStats.outlierCount} IQR outliers`);
        const outPct = (numericStats.outlierCount / totalRows) * 100;
        qualityIssues.push({
          id: `out-${index}`,
          category: 'Outliers',
          severity: outPct > 5 ? 'Moderate' : 'Advisory',
          column: colName,
          title: `Statistical outliers detected in "${colName}"`,
          description: `${numericStats.outlierCount} value(s) fall outside the 1.5x IQR range [${formatNumberShort(
            numericStats.outlierBounds[0]
          )}, ${formatNumberShort(numericStats.outlierBounds[1])}] (e.g., ${numericStats.sampleOutliers
            .slice(0, 3)
            .map(formatNumberShort)
            .join(', ')}).`,
          affectedCount: numericStats.outlierCount,
          affectedPercentage: outPct,
          suggestion: `Verify whether extreme values in "${colName}" are valid business events or data entry errors; consider Winsorization or tree-based models.`,
        });
      }
    }

    let topCategories: CategoryValueCount[] | undefined;
    if (category === 'categorical' || detectedType === 'Boolean') {
      const counts = new Map<string, number>();
      for (const v of nonMissingRaw) {
        const key = v.trim();
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      topCategories = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([value, count]) => ({
          value,
          count,
          percentage: nonMissingCount > 0 ? (count / nonMissingCount) * 100 : 0,
        }));
    }

    columns.push({
      name: colName,
      index,
      detectedType,
      category,
      totalCount: totalRows,
      missingCount,
      missingPercentage,
      uniqueCount,
      uniquePercentage,
      sampleValues: Array.from(new Set(nonMissingRaw.map((v) => v.trim()))).slice(0, 5),
      numericStats,
      topCategories,
      qualityFlags,
    });
  });

  // Duplicate rows quality issue
  if (duplicateRowCount > 0) {
    qualityIssues.unshift({
      id: 'dup-rows',
      category: 'Duplicate Records',
      severity: duplicateRowPercentage >= 5 ? 'Critical' : 'Moderate',
      title: 'Exact duplicate records detected',
      description: `${duplicateRowCount.toLocaleString()} duplicate row(s) (${duplicateRowPercentage.toFixed(
        1
      )}% of dataset) were found across all columns.`,
      affectedCount: duplicateRowCount,
      affectedPercentage: duplicateRowPercentage,
      suggestion:
        'Deduplicate identical records before splitting train/test sets to avoid data leakage and inflated accuracy.',
    });
  }

  // Preprocessing guidance if categorical or skewed features exist
  const catCount = columns.filter((c) => c.category === 'categorical').length;
  const numCount = columns.filter((c) => c.category === 'numerical').length;
  const dtCount = columns.filter((c) => c.category === 'datetime').length;
  const txtCount = columns.filter((c) => c.category === 'text').length;

  if (catCount > 0 && numCount > 0) {
    qualityIssues.push({
      id: 'prep-encoding',
      category: 'Preprocessing',
      severity: 'Advisory',
      title: 'Feature encoding & scaling required for linear/distance models',
      description: `Dataset mixes ${numCount} numerical and ${catCount} categorical feature(s). Algorithms like Logistic Regression, SVM, and K-Means require encoded categories and standardized scales.`,
      affectedCount: catCount + numCount,
      affectedPercentage: 100,
      suggestion:
        'Apply One-Hot or Target Encoding to categorical columns and StandardScaler/MinMaxScaler to numeric features.',
    });
  }

  // Correlation matrix for up to 12 numerical columns
  const numericColsForCorr = columns
    .filter((c) => c.category === 'numerical' && numericSeriesByCol.has(c.name))
    .slice(0, 12)
    .map((c) => c.name);

  const matrix: number[][] = numericColsForCorr.map((colA) =>
    numericColsForCorr.map((colB) => {
      if (colA === colB) return 1;
      const xs = numericSeriesByCol.get(colA)!;
      const ys = numericSeriesByCol.get(colB)!;
      return Number(pearsonCorrelation(xs, ys).toFixed(3));
    })
  );

  const correlations: CorrelationMatrix = {
    columns: numericColsForCorr,
    matrix,
  };

  const totalCells = totalRows * totalColumns;
  const missingCellPercentage = totalCells > 0 ? (totalMissingCells / totalCells) * 100 : 0;
  const completenessScore = Math.max(0, Math.min(100, 100 - missingCellPercentage));

  return {
    datasetName,
    fileSizeBytes,
    fileFormat,
    sheetName,
    availableSheets,
    totalRows,
    totalColumns,
    numericalColumnCount: numCount,
    categoricalColumnCount: catCount,
    datetimeColumnCount: dtCount,
    textColumnCount: txtCount,
    totalMissingCells,
    missingCellPercentage,
    duplicateRowCount,
    duplicateRowPercentage,
    duplicateRowIndices,
    completenessScore,
    columns,
    qualityIssues,
    correlations,
    previewRows: rows.slice(0, 100),
  };
}

export function buildAnalyzePayload(profile: DatasetProfile): AnalyzeApiPayload {
  const topCorrelations: Array<{ colA: string; colB: string; r: number }> = [];
  const { columns: corrCols, matrix } = profile.correlations;
  for (let i = 0; i < corrCols.length; i++) {
    for (let j = i + 1; j < corrCols.length; j++) {
      topCorrelations.push({
        colA: corrCols[i],
        colB: corrCols[j],
        r: matrix[i][j],
      });
    }
  }
  topCorrelations.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));

  return {
    datasetName: profile.datasetName,
    totalRows: profile.totalRows,
    totalColumns: profile.totalColumns,
    completenessScore: Number(profile.completenessScore.toFixed(2)),
    duplicateRowCount: profile.duplicateRowCount,
    duplicateRowPercentage: Number(profile.duplicateRowPercentage.toFixed(2)),
    columns: profile.columns.slice(0, 40).map((col) => ({
      name: col.name,
      detectedType: col.detectedType,
      category: col.category,
      missingCount: col.missingCount,
      missingPercentage: Number(col.missingPercentage.toFixed(2)),
      uniqueCount: col.uniqueCount,
      sampleValues: col.sampleValues.slice(0, 4),
      numericSummary: col.numericStats
        ? {
            min: Number(col.numericStats.min.toFixed(4)),
            max: Number(col.numericStats.max.toFixed(4)),
            mean: Number(col.numericStats.mean.toFixed(4)),
            median: Number(col.numericStats.median.toFixed(4)),
            stdDev: Number(col.numericStats.stdDev.toFixed(4)),
            outlierCount: col.numericStats.outlierCount,
          }
        : undefined,
      topCategories: col.topCategories?.slice(0, 5).map((c) => ({
        value: c.value,
        count: c.count,
        percentage: Number(c.percentage.toFixed(1)),
      })),
      qualityFlags: col.qualityFlags,
    })),
    qualityIssues: profile.qualityIssues.slice(0, 20).map((q) => ({
      category: q.category,
      severity: q.severity,
      column: q.column,
      title: q.title,
      description: q.description,
      affectedCount: q.affectedCount,
    })),
    topCorrelations: topCorrelations.slice(0, 12),
    sampleRows: profile.previewRows.slice(0, 10),
  };
}
