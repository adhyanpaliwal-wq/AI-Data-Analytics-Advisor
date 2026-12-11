import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { AnalyzeApiPayload, GeminiAnalysisResult } from './src/types/analytics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const analysisResponseSchema = {
  type: Type.OBJECT,
  properties: {
    datasetDomainSummary: {
      type: Type.STRING,
      description:
        'Clear 2-3 sentence summary explaining what this dataset represents in real-world business terms, citing actual columns and scale.',
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      description:
        '3 to 5 realistic analytical and ML business objectives derived dynamically from the uploaded dataset schema and sample rows.',
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveTitle: { type: Type.STRING },
          category: {
            type: Type.STRING,
            description:
              'Category such as Classification, Regression, Clustering, Time Series Forecasting, Sales Forecasting, Customer Churn Prediction, Demand Forecasting, Fraud Detection, or Customer Behaviour Analysis.',
          },
          targetVariableOrFeatures: {
            type: Type.STRING,
            description: 'Exact column names from the dataset used as target/features.',
          },
          businessValue: {
            type: Type.STRING,
            description: 'Plain-language explanation of the business value for decision makers.',
          },
          bestAlgorithm: {
            type: Type.STRING,
            description: 'The single best-suited ML or statistical algorithm for this specific objective.',
          },
          bestAlgorithmRationale: {
            type: Type.STRING,
            description:
              'Why this algorithm is the top choice given the row count, feature types, missing values, and interpretability needs.',
          },
        },
        required: [
          'objectiveTitle',
          'category',
          'targetVariableOrFeatures',
          'businessValue',
          'bestAlgorithm',
          'bestAlgorithmRationale',
        ],
      },
    },
    algorithmRecommendations: {
      type: Type.ARRAY,
      description:
        '6 to 8 machine learning algorithms ranked from most suitable (#1) to least suitable for this specific dataset.',
      items: {
        type: Type.OBJECT,
        properties: {
          rank: { type: Type.INTEGER },
          algorithmName: { type: Type.STRING },
          algorithmType: {
            type: Type.STRING,
            description:
              'e.g., Supervised · Ensemble Classification, Supervised · Linear Regression, Unsupervised · Partitioning Clustering, Time Series · Forecasting.',
          },
          suitabilityScore: {
            type: Type.INTEGER,
            description: 'Suitability score from 0 to 100 tailored to this dataset.',
          },
          whySuitable: {
            type: Type.STRING,
            description:
              'Concrete justification referencing actual dataset columns, row count, missingness, outliers, or relationships.',
          },
          expectedBusinessApplication: { type: Type.STRING },
          advantages: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          limitations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          recommendedForObjective: { type: Type.STRING },
        },
        required: [
          'rank',
          'algorithmName',
          'algorithmType',
          'suitabilityScore',
          'whySuitable',
          'expectedBusinessApplication',
          'advantages',
          'limitations',
          'recommendedForObjective',
        ],
      },
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      description:
        '5 to 7 relevant statistical and analytical techniques (e.g., Descriptive Statistics, Correlation Analysis, Regression Analysis, Hypothesis Testing, Trend Analysis, Exploratory Data Analysis, Predictive Analytics) tailored to exact dataset columns.',
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: { type: Type.STRING },
          purpose: { type: Type.STRING },
          applicableColumns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          businessOutcome: { type: Type.STRING },
        },
        required: ['techniqueName', 'purpose', 'applicableColumns', 'businessOutcome'],
      },
    },
    dataQualityGuidance: {
      type: Type.ARRAY,
      description:
        '3 to 6 practical data preprocessing and data quality remediation steps addressing actual issues found in the dataset profile.',
      items: {
        type: Type.OBJECT,
        properties: {
          area: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            description: 'Must be one of: High, Medium, Low',
          },
          issueSummary: { type: Type.STRING },
          preprocessingStep: { type: Type.STRING },
          practicalAdvice: { type: Type.STRING },
        },
        required: ['area', 'priority', 'issueSummary', 'preprocessingStep', 'practicalAdvice'],
      },
    },
    businessInsights: {
      type: Type.OBJECT,
      properties: {
        executiveSummary: {
          type: Type.STRING,
          description:
            'Clear, jargon-free executive narrative suitable for an MBA business management audience summarizing what can be learned and achieved.',
        },
        solvableBusinessProblems: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        potentialApplications: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        expectedOutcomes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        possibleLimitations: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        decisionMakingRecommendations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              priority: { type: Type.STRING },
              recommendation: { type: Type.STRING },
              expectedImpact: { type: Type.STRING },
            },
            required: ['priority', 'recommendation', 'expectedImpact'],
          },
        },
      },
      required: [
        'executiveSummary',
        'solvableBusinessProblems',
        'potentialApplications',
        'expectedOutcomes',
        'possibleLimitations',
        'decisionMakingRecommendations',
      ],
    },
  },
  required: [
    'datasetDomainSummary',
    'analyticalObjectives',
    'algorithmRecommendations',
    'statisticalTechniques',
    'dataQualityGuidance',
    'businessInsights',
  ],
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateDatasetAdvice(payload: AnalyzeApiPayload): Promise<GeminiAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in the Settings > Secrets panel.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const systemInstruction = [
    'You are the lead Principal Data Scientist & Business Analytics Advisor for "AI Data Analytics Advisor".',
    'Analyze the provided dataset statistical profile, detected data quality audit, correlations, and representative sample rows.',
    'Every recommendation MUST be strictly grounded in the actual column names, row count, data types, distributions, missing values, duplicates, and domain visible in the payload.',
    'Do not produce generic boilerplate. When a different dataset is provided (e.g., churn vs. time-series sales vs. RFM clustering vs. HR/finance/healthcare), your analytical objectives, best algorithm selection, suitability scores, statistical techniques, and business insights must adapt specifically to that dataset.',
    'Write business insights in crisp, accessible language suitable for an MBA business management student and executive stakeholders.',
    'Ensure algorithmRecommendations are ordered from rank 1 (highest suitabilityScore) downward, and avoid recommending supervised algorithms if the dataset clearly has no target variable (unless you explain how a target can be derived), or conversely prioritize regression/time-series/classification when clear target or temporal columns exist.',
  ].join(' ');

  const prompt = `Analyze this uploaded dataset and return a comprehensive structured advisory JSON report.\n\nDATASET PROFILE & SAMPLES:\n${JSON.stringify(
    payload,
    null,
    2
  )}`;

  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: analysisResponseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MEDIUM,
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response.');
      }

      const parsed = JSON.parse(rawText) as Omit<GeminiAnalysisResult, 'generatedAt'>;
      if (
        !parsed.analyticalObjectives ||
        !Array.isArray(parsed.algorithmRecommendations) ||
        !parsed.businessInsights
      ) {
        throw new Error('Gemini returned an incomplete analysis structure.');
      }

      // Normalize ranks and scores cleanly
      const sortedAlgos = [...parsed.algorithmRecommendations]
        .sort((a, b) => b.suitabilityScore - a.suitabilityScore)
        .map((algo, idx) => ({
          ...algo,
          rank: idx + 1,
          suitabilityScore: Math.max(0, Math.min(100, Math.round(algo.suitabilityScore))),
        }));

      return {
        ...parsed,
        algorithmRecommendations: sortedAlgos,
        generatedAt: new Date().toISOString(),
      };
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isAuthOrConfig =
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('403') ||
        msg.includes('400');

      if (isAuthOrConfig) {
        break;
      }
      if (attempt < maxAttempts) {
        await sleep(500 * attempt * attempt);
      }
    }
  }

  const errMsg = lastError instanceof Error ? lastError.message : 'Unknown Gemini API error';
  const wrapped = new Error(errMsg) as Error & { statusCode?: number };
  if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
    wrapped.statusCode = 403;
  } else if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
    wrapped.statusCode = 429;
  } else {
    wrapped.statusCode = 502;
  }
  throw wrapped;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const payload = req.body as AnalyzeApiPayload;
      if (
        !payload ||
        typeof payload.datasetName !== 'string' ||
        !Array.isArray(payload.columns) ||
        payload.columns.length === 0
      ) {
        return res.status(400).json({
          error: 'Invalid dataset profile payload. At least one column profile is required.',
        });
      }

      const result = await generateDatasetAdvice(payload);
      return res.json(result);
    } catch (error: unknown) {
      const status =
        typeof (error as { statusCode?: number }).statusCode === 'number'
          ? (error as { statusCode: number }).statusCode
          : 500;
      const message =
        error instanceof Error ? error.message : 'Failed to analyze dataset with Gemini AI.';

      console.error('[api/analyze] Error:', message);

      if (status === 403) {
        return res.status(403).json({
          error:
            'Gemini API authentication failed. Please verify your GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      if (status === 429) {
        return res.status(429).json({
          error:
            'Gemini API rate limit reached. Please wait a moment and retry, or check your API quota in Settings > Secrets.',
        });
      }
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Data Analytics Advisor running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
