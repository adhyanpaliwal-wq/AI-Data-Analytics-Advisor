export interface SampleDatasetSpec {
  id: string;
  title: string;
  fileName: string;
  domain: string;
  description: string;
  rowCountLabel: string;
  csvGenerator: () => string;
}

function createChurnCsv(): string {
  const headers = [
    'customer_id',
    'tenure_months',
    'monthly_charges',
    'total_spend',
    'plan_tier',
    'support_tickets',
    'contract_type',
    'payment_method',
    'nps_score',
    'churned',
  ];
  const plans = ['Starter', 'Growth', 'Enterprise'];
  const contracts = ['Month-to-Month', 'Annual', 'Two-Year'];
  const payments = ['Credit Card', 'Bank Transfer', 'AutoPay', 'Invoice'];

  const rows: string[] = [headers.join(',')];
  for (let i = 1; i <= 120; i++) {
    const id = `CUST-${1000 + i}`;
    const plan = plans[i % 3];
    const contract = i % 5 === 0 ? 'Month-to-Month' : contracts[i % 3];
    const tenure =
      contract === 'Month-to-Month'
        ? ((i * 3) % 18) + 1
        : contract === 'Annual'
        ? ((i * 5) % 36) + 6
        : ((i * 7) % 60) + 12;

    const baseCharge = plan === 'Starter' ? 29 : plan === 'Growth' ? 79 : 199;
    let monthly = Number((baseCharge + ((i * 11) % 25) - 5).toFixed(2));
    // Inject a realistic outlier
    if (i === 42) monthly = 890.5;
    if (i === 87) monthly = 740.0;

    const totalSpend = i % 19 === 0 ? '' : (monthly * tenure * (0.94 + (i % 7) * 0.02)).toFixed(2);
    const tickets =
      contract === 'Month-to-Month' ? ((i * 2) % 7) + 1 : (i % 4);
    // Intentional casing inconsistency for quality detector demonstration
    const payment = i === 14 || i === 58 ? 'credit card' : payments[i % 4];
    const nps = i % 15 === 0 ? 'N/A' : String(Math.max(1, Math.min(10, 9 - Math.floor(tickets * 0.9) + (i % 3) - 1)));

    const churnRisk =
      (contract === 'Month-to-Month' ? 2 : 0) +
      (tickets >= 4 ? 2 : 0) +
      (tenure < 8 ? 2 : 0) +
      (monthly > 180 && tickets >= 3 ? 1 : 0);
    const churned = churnRisk >= 4 ? 'Yes' : 'No';

    const row = [
      id,
      String(tenure),
      String(monthly),
      totalSpend,
      plan,
      String(tickets),
      contract,
      payment,
      nps,
      churned,
    ];
    rows.push(row.join(','));

    // Inject 2 exact duplicate rows to demonstrate duplicate detection
    if (i === 25 || i === 73) {
      rows.push(row.join(','));
    }
  }
  return rows.join('\n');
}

function createRetailSalesCsv(): string {
  const headers = [
    'month',
    'region',
    'marketing_spend_usd',
    'discount_pct',
    'store_footfall',
    'holiday_season',
    'units_sold',
    'revenue_usd',
  ];
  const regions = ['North', 'South', 'West', 'East'];
  const rows: string[] = [headers.join(',')];

  let idx = 0;
  for (let year = 2022; year <= 2026; year++) {
    for (let month = 1; month <= 12; month++) {
      idx++;
      const dateStr = `${year}-${String(month).padStart(2, '0')}-01`;
      const region = regions[(idx - 1) % regions.length];
      const holiday = month === 11 || month === 12 ? 'Yes' : 'No';
      const spend = Math.round(12000 + idx * 320 + (holiday === 'Yes' ? 8500 : 0) + ((idx * 173) % 2400));
      const discount = holiday === 'Yes' ? 15 : (idx % 3) * 5;
      const footfall = idx % 23 === 0 ? '' : String(Math.round(3200 + spend * 0.22 + (holiday === 'Yes' ? 1800 : 0)));
      const units = Math.round(480 + spend * 0.042 + discount * 18 + (holiday === 'Yes' ? 420 : 0));
      const revenue = Number((units * (48 - discount * 0.35)).toFixed(2));
      rows.push(
        [
          dateStr,
          region,
          String(spend),
          String(discount),
          footfall,
          holiday,
          String(units),
          String(revenue),
        ].join(',')
      );
    }
  }
  return rows.join('\n');
}

function createRfmSegmentationCsv(): string {
  const headers = [
    'shopper_id',
    'age',
    'recency_days',
    'purchase_frequency',
    'avg_order_value',
    'annual_spend',
    'return_rate_pct',
    'preferred_channel',
    'loyalty_member',
  ];
  const channels = ['Mobile App', 'Web Desktop', 'In-Store', 'Social Commerce'];
  const rows: string[] = [headers.join(',')];

  for (let i = 1; i <= 96; i++) {
    const shopperId = `SHP-${5000 + i}`;
    const cluster = i % 3; // 3 natural behavioral clusters
    const age = i % 24 === 0 ? '' : String(22 + ((i * 7) % 44));
    const recency =
      cluster === 0
        ? 4 + (i % 14) // VIP recent buyers
        : cluster === 1
        ? 25 + (i % 35) // Regular buyers
        : 95 + (i % 110); // Dormant / at-risk
    const freq =
      cluster === 0
        ? 14 + (i % 12)
        : cluster === 1
        ? 5 + (i % 6)
        : 1 + (i % 3);
    const aov =
      cluster === 0
        ? 145 + ((i * 9) % 85)
        : cluster === 1
        ? 68 + ((i * 7) % 42)
        : 42 + ((i * 5) % 30);
    const annualSpend = Number((freq * aov * (i === 50 ? 3.2 : 1)).toFixed(2)); // 1 high-roller outlier
    const returnRate = Number(((cluster === 2 ? 12 : 4) + (i % 6) * 1.1).toFixed(1));
    const channel = i === 18 ? ' mobile app ' : channels[i % 4];
    const loyalty = cluster === 0 ? 'Yes' : cluster === 1 && i % 2 === 0 ? 'Yes' : 'No';

    rows.push(
      [
        shopperId,
        age,
        String(recency),
        String(freq),
        String(aov),
        String(annualSpend),
        String(returnRate),
        channel,
        loyalty,
      ].join(',')
    );
  }
  return rows.join('\n');
}

export const SAMPLE_DATASETS: SampleDatasetSpec[] = [
  {
    id: 'saas-churn',
    title: 'SaaS Customer Churn',
    fileName: 'saas_customer_churn.csv',
    domain: 'Subscription Retention',
    description:
      '122 subscriber records with tenure, billing, support tickets, NPS, and churn status—ideal for classification & retention modeling.',
    rowCountLabel: '122 rows · 10 columns',
    csvGenerator: createChurnCsv,
  },
  {
    id: 'retail-sales',
    title: 'Retail Monthly Sales',
    fileName: 'retail_sales_forecast.csv',
    domain: 'Revenue & Demand',
    description:
      '60 monthly regional retail periods with marketing spend, discounts, footfall, and revenue—ideal for regression & time-series forecasting.',
    rowCountLabel: '60 rows · 8 columns',
    csvGenerator: createRetailSalesCsv,
  },
  {
    id: 'ecommerce-rfm',
    title: 'E-Commerce RFM Segments',
    fileName: 'ecommerce_rfm_segments.csv',
    domain: 'Customer Segmentation',
    description:
      '96 shopper behavioral profiles with recency, purchase frequency, order value, and channel preference—ideal for unsupervised clustering.',
    rowCountLabel: '96 rows · 9 columns',
    csvGenerator: createRfmSegmentationCsv,
  },
];
