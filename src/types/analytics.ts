export type ColumnSemanticType =
  | 'Numeric (Integer)'
  | 'Numeric (Float)'
  | 'Categorical'
  | 'Boolean'
  | 'Date / Time'
  | 'Text / Identifier';

export type ColumnCategory = 'numerical' | 'categorical' | 'datetime' | 'text';

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
}

export interface NumericStats {
  count: number;
  mean: number;
  median: number;
  stdDev: number;
  min: number;
  max: number;
  q1: number;
  q3: number;
  iqr: number;
  sum: number;
  skewness: number;
  outlierCount: number;
  outlierBounds: [number, number];
  sampleOutliers: number[];
  histogram: HistogramBin[];
}

export interface CategoryValueCount {
  value: string;
  count: number;
  percentage: number;
}

export interface ColumnProfile {
  name: string;
  index: number;
  detectedType: ColumnSemanticType;
  category: ColumnCategory;
  totalCount: number;
  missingCount: number;
  missingPercentage: number;
  uniqueCount: number;
  uniquePercentage: number;
  sampleValues: string[];
  numericStats?: NumericStats;
  topCategories?: CategoryValueCount[];
  qualityFlags: string[];
}

export type QualityIssueCategory =
  | 'Missing Values'
  | 'Duplicate Records'
  | 'Incorrect Data Types'
  | 'Outliers'
  | 'Inconsistent Values'
  | 'Preprocessing';

export type QualitySeverity = 'Critical' | 'Moderate' | 'Advisory';

export interface DataQualityIssue {
  id: string;
  category: QualityIssueCategory;
  severity: QualitySeverity;
  column?: string;
  title: string;
  description: string;
  affectedCount: number;
  affectedPercentage: number;
  suggestion: string;
}

export interface CorrelationMatrix {
  columns: string[];
  matrix: number[][];
}

export interface DatasetProfile {
  datasetName: string;
  fileSizeBytes: number;
  fileFormat: 'CSV' | 'XLSX' | 'XLS' | 'Sample';
  sheetName?: string;
  availableSheets?: string[];
  totalRows: number;
  totalColumns: number;
  numericalColumnCount: number;
  categoricalColumnCount: number;
  datetimeColumnCount: number;
  textColumnCount: number;
  totalMissingCells: number;
  missingCellPercentage: number;
  duplicateRowCount: number;
  duplicateRowPercentage: number;
  duplicateRowIndices: number[];
  completenessScore: number;
  columns: ColumnProfile[];
  qualityIssues: DataQualityIssue[];
  correlations: CorrelationMatrix;
  previewRows: Record<string, string>[];
}

export interface GeminiAnalyticalObjective {
  objectiveTitle: string;
  category: string;
  targetVariableOrFeatures: string;
  businessValue: string;
  bestAlgorithm: string;
  bestAlgorithmRationale: string;
}

export interface GeminiAlgorithmRecommendation {
  rank: number;
  algorithmName: string;
  algorithmType: string;
  suitabilityScore: number;
  whySuitable: string;
  expectedBusinessApplication: string;
  advantages: string[];
  limitations: string[];
  recommendedForObjective: string;
}

export interface GeminiStatisticalTechnique {
  techniqueName: string;
  purpose: string;
  applicableColumns: string[];
  businessOutcome: string;
}

export interface GeminiQualityGuidance {
  area: string;
  priority: 'High' | 'Medium' | 'Low';
  issueSummary: string;
  preprocessingStep: string;
  practicalAdvice: string;
}

export interface GeminiDecisionRecommendation {
  priority: string;
  recommendation: string;
  expectedImpact: string;
}

export interface GeminiBusinessInsights {
  executiveSummary: string;
  solvableBusinessProblems: string[];
  potentialApplications: string[];
  expectedOutcomes: string[];
  possibleLimitations: string[];
  decisionMakingRecommendations: GeminiDecisionRecommendation[];
}

export interface GeminiAnalysisResult {
  datasetDomainSummary: string;
  analyticalObjectives: GeminiAnalyticalObjective[];
  algorithmRecommendations: GeminiAlgorithmRecommendation[];
  statisticalTechniques: GeminiStatisticalTechnique[];
  dataQualityGuidance: GeminiQualityGuidance[];
  businessInsights: GeminiBusinessInsights;
  generatedAt: string;
}

export interface AnalyzeApiPayload {
  datasetName: string;
  totalRows: number;
  totalColumns: number;
  completenessScore: number;
  duplicateRowCount: number;
  duplicateRowPercentage: number;
  columns: Array<{
    name: string;
    detectedType: ColumnSemanticType;
    category: ColumnCategory;
    missingCount: number;
    missingPercentage: number;
    uniqueCount: number;
    sampleValues: string[];
    numericSummary?: {
      min: number;
      max: number;
      mean: number;
      median: number;
      stdDev: number;
      outlierCount: number;
    };
    topCategories?: Array<{ value: string; count: number; percentage: number }>;
    qualityFlags: string[];
  }>;
  qualityIssues: Array<{
    category: QualityIssueCategory;
    severity: QualitySeverity;
    column?: string;
    title: string;
    description: string;
    affectedCount: number;
  }>;
  topCorrelations: Array<{ colA: string; colB: string; r: number }>;
  sampleRows: Record<string, string>[];
}
