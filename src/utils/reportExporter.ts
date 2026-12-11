import type { DatasetProfile, GeminiAnalysisResult } from '../types/analytics';
import { formatNumberShort } from './datasetProfiler';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadMarkdownReport(
  profile: DatasetProfile,
  analysis: GeminiAnalysisResult | null
): void {
  const lines: string[] = [];
  lines.push(`# AI Data Analytics Advisor — Dataset Analysis Report`);
  lines.push(`Generated: ${new Date().toLocaleString()}`);
  lines.push('');
  lines.push(`## 1. Dataset Overview`);
  lines.push(`- **Dataset Name:** ${profile.datasetName}`);
  lines.push(`- **Format:** ${profile.fileFormat}${profile.sheetName ? ` (Sheet: ${profile.sheetName})` : ''}`);
  lines.push(`- **Dimensions:** ${profile.totalRows.toLocaleString()} rows × ${profile.totalColumns} columns`);
  lines.push(`- **Column Breakdown:** ${profile.numericalColumnCount} Numerical, ${profile.categoricalColumnCount} Categorical, ${profile.datetimeColumnCount} Date/Time, ${profile.textColumnCount} Text/ID`);
  lines.push(`- **Completeness:** ${profile.completenessScore.toFixed(1)}% (${profile.totalMissingCells.toLocaleString()} missing cells)`);
  lines.push(`- **Duplicate Rows:** ${profile.duplicateRowCount.toLocaleString()} (${profile.duplicateRowPercentage.toFixed(1)}%)`);
  lines.push('');

  if (analysis) {
    lines.push(`### Domain Summary`);
    lines.push(analysis.datasetDomainSummary);
    lines.push('');
  }

  lines.push(`## 2. Column Profiling & Statistical Summary`);
  lines.push(`| Column | Type | Missing | Unique | Summary Statistics |`);
  lines.push(`| :--- | :--- | ---: | ---: | :--- |`);
  for (const col of profile.columns) {
    const summary = col.numericStats
      ? `Min ${formatNumberShort(col.numericStats.min)} · Median ${formatNumberShort(
          col.numericStats.median
        )} · Mean ${formatNumberShort(col.numericStats.mean)} · Max ${formatNumberShort(
          col.numericStats.max
        )} · Outliers: ${col.numericStats.outlierCount}`
      : col.topCategories && col.topCategories.length > 0
      ? `Top: ${col.topCategories
          .slice(0, 3)
          .map((c) => `${c.value} (${c.percentage.toFixed(0)}%)`)
          .join(', ')}`
      : `Samples: ${col.sampleValues.slice(0, 3).join(', ')}`;
    lines.push(
      `| ${col.name} | ${col.detectedType} | ${col.missingCount} (${col.missingPercentage.toFixed(
        1
      )}%) | ${col.uniqueCount} | ${summary} |`
    );
  }
  lines.push('');

  lines.push(`## 3. Data Quality Audit`);
  if (profile.qualityIssues.length === 0) {
    lines.push('No structural data quality issues detected.');
  } else {
    for (const issue of profile.qualityIssues) {
      lines.push(`- **[${issue.severity}] ${issue.title}** (${issue.category}): ${issue.description}`);
      lines.push(`  - *Recommended Action:* ${issue.suggestion}`);
    }
  }
  lines.push('');

  if (analysis) {
    lines.push(`## 4. Analytical Objectives & Best Algorithm Selection`);
    for (const obj of analysis.analyticalObjectives) {
      lines.push(`### ${obj.objectiveTitle} (${obj.category})`);
      lines.push(`- **Columns / Target:** ${obj.targetVariableOrFeatures}`);
      lines.push(`- **Business Value:** ${obj.businessValue}`);
      lines.push(`- **Best-Suited Algorithm:** ${obj.bestAlgorithm}`);
      lines.push(`- **Why Recommended:** ${obj.bestAlgorithmRationale}`);
      lines.push('');
    }

    lines.push(`## 5. Ranked Machine Learning Algorithm Recommendations`);
    for (const algo of analysis.algorithmRecommendations) {
      lines.push(
        `### #${algo.rank}. ${algo.algorithmName} — Suitability Score: ${algo.suitabilityScore}/100`
      );
      lines.push(`- **Type:** ${algo.algorithmType}`);
      lines.push(`- **Best Objective:** ${algo.recommendedForObjective}`);
      lines.push(`- **Why Suitable:** ${algo.whySuitable}`);
      lines.push(`- **Business Application:** ${algo.expectedBusinessApplication}`);
      lines.push(`- **Advantages:** ${algo.advantages.join('; ')}`);
      lines.push(`- **Limitations:** ${algo.limitations.join('; ')}`);
      lines.push('');
    }

    lines.push(`## 6. Statistical & Analytical Techniques`);
    for (const tech of analysis.statisticalTechniques) {
      lines.push(
        `- **${tech.techniqueName}** (Columns: ${tech.applicableColumns.join(', ')}): ${tech.purpose} Outcome: ${tech.businessOutcome}`
      );
    }
    lines.push('');

    lines.push(`## 7. Business Insights & Decision-Making Recommendations`);
    lines.push(analysis.businessInsights.executiveSummary);
    lines.push('');
    lines.push(`### Solvable Business Problems`);
    for (const item of analysis.businessInsights.solvableBusinessProblems) {
      lines.push(`- ${item}`);
    }
    lines.push('');
    lines.push(`### Potential Business Applications`);
    for (const item of analysis.businessInsights.potentialApplications) {
      lines.push(`- ${item}`);
    }
    lines.push('');
    lines.push(`### Expected Outcomes`);
    for (const item of analysis.businessInsights.expectedOutcomes) {
      lines.push(`- ${item}`);
    }
    lines.push('');
    lines.push(`### Possible Limitations`);
    for (const item of analysis.businessInsights.possibleLimitations) {
      lines.push(`- ${item}`);
    }
    lines.push('');
    lines.push(`### Decision-Making Recommendations`);
    for (const rec of analysis.businessInsights.decisionMakingRecommendations) {
      lines.push(`- **[${rec.priority}]** ${rec.recommendation} *(Expected Impact: ${rec.expectedImpact})*`);
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${profile.datasetName.replace(/\.[^.]+$/, '')}_analytics_report.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadHtmlReport(
  profile: DatasetProfile,
  analysis: GeminiAnalysisResult | null
): void {
  const columnRows = profile.columns
    .map((col) => {
      const stats = col.numericStats
        ? `Min ${formatNumberShort(col.numericStats.min)} · Mean ${formatNumberShort(
            col.numericStats.mean
          )} · Median ${formatNumberShort(col.numericStats.median)} · Max ${formatNumberShort(
            col.numericStats.max
          )}`
        : col.topCategories && col.topCategories.length > 0
        ? col.topCategories
            .slice(0, 3)
            .map((c) => `${escapeHtml(c.value)} (${c.percentage.toFixed(0)}%)`)
            .join(', ')
        : col.sampleValues.slice(0, 3).map(escapeHtml).join(', ');
      return `<tr>
        <td><strong>${escapeHtml(col.name)}</strong></td>
        <td>${escapeHtml(col.detectedType)}</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;">${col.missingCount} (${col.missingPercentage.toFixed(1)}%)</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;">${col.uniqueCount}</td>
        <td>${stats}</td>
      </tr>`;
    })
    .join('');

  const qualityRows = profile.qualityIssues
    .map(
      (q) => `<tr>
        <td><strong>${escapeHtml(q.severity)}</strong></td>
        <td>${escapeHtml(q.category)}</td>
        <td>${escapeHtml(q.title)}<br><small style="color:#475569">${escapeHtml(q.description)}</small></td>
        <td>${escapeHtml(q.suggestion)}</td>
      </tr>`
    )
    .join('');

  const algoSection = analysis
    ? `
      <h2>4. Analytical Objectives & Best Algorithm Selection</h2>
      ${analysis.analyticalObjectives
        .map(
          (o) => `<div class="card">
            <h3>${escapeHtml(o.objectiveTitle)} <span class="muted">· ${escapeHtml(o.category)}</span></h3>
            <p><strong>Columns:</strong> ${escapeHtml(o.targetVariableOrFeatures)}</p>
            <p>${escapeHtml(o.businessValue)}</p>
            <p><strong>Best-Suited Algorithm:</strong> ${escapeHtml(o.bestAlgorithm)} — ${escapeHtml(o.bestAlgorithmRationale)}</p>
          </div>`
        )
        .join('')}

      <h2>5. Ranked Machine Learning Algorithm Recommendations</h2>
      <table>
        <thead>
          <tr><th>Rank</th><th>Algorithm</th><th>Type</th><th>Score</th><th>Suitability & Application</th></tr>
        </thead>
        <tbody>
          ${analysis.algorithmRecommendations
            .map(
              (a) => `<tr>
                <td style="font-variant-numeric:tabular-nums;">#${a.rank}</td>
                <td><strong>${escapeHtml(a.algorithmName)}</strong></td>
                <td>${escapeHtml(a.algorithmType)}</td>
                <td style="font-variant-numeric:tabular-nums;"><strong>${a.suitabilityScore}/100</strong></td>
                <td>
                  <p style="margin:0 0 6px 0">${escapeHtml(a.whySuitable)}</p>
                  <p style="margin:0 0 6px 0"><strong>Application:</strong> ${escapeHtml(a.expectedBusinessApplication)}</p>
                  <p style="margin:0;font-size:12px;color:#475569"><strong>Pros:</strong> ${a.advantages.map(escapeHtml).join('; ')} | <strong>Limits:</strong> ${a.limitations.map(escapeHtml).join('; ')}</p>
                </td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>

      <h2>6. Statistical & Analytical Techniques</h2>
      <ul>
        ${analysis.statisticalTechniques
          .map(
            (t) =>
              `<li><strong>${escapeHtml(t.techniqueName)}</strong> (${t.applicableColumns
                .map(escapeHtml)
                .join(', ')}): ${escapeHtml(t.purpose)} — <em>${escapeHtml(t.businessOutcome)}</em></li>`
          )
          .join('')}
      </ul>

      <h2>7. Executive Business Insights</h2>
      <p>${escapeHtml(analysis.businessInsights.executiveSummary)}</p>
      <div class="grid2">
        <div class="card">
          <h3>Solvable Business Problems</h3>
          <ul>${analysis.businessInsights.solvableBusinessProblems.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        </div>
        <div class="card">
          <h3>Expected Outcomes</h3>
          <ul>${analysis.businessInsights.expectedOutcomes.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        </div>
        <div class="card">
          <h3>Potential Applications</h3>
          <ul>${analysis.businessInsights.potentialApplications.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        </div>
        <div class="card">
          <h3>Possible Limitations</h3>
          <ul>${analysis.businessInsights.possibleLimitations.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        </div>
      </div>
      <h3>Decision-Making Recommendations</h3>
      <ul>
        ${analysis.businessInsights.decisionMakingRecommendations
          .map(
            (r) =>
              `<li><strong>[${escapeHtml(r.priority)}]</strong> ${escapeHtml(r.recommendation)} — <span class="muted">Expected Impact: ${escapeHtml(r.expectedImpact)}</span></li>`
          )
          .join('')}
      </ul>
    `
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Analytics Advisory Report — ${escapeHtml(profile.datasetName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 980px; margin: 40px auto; padding: 0 24px; line-height: 1.55; }
    h1 { font-size: 26px; margin-bottom: 4px; }
    h2 { font-size: 18px; margin-top: 32px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; }
    h3 { font-size: 15px; margin: 0 0 8px 0; }
    .muted { color: #64748b; font-weight: 400; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; background: #f8fafc; }
    .kpi-label { font-size: 12px; color: #64748b; }
    .kpi-val { font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 2px; }
    .card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin-bottom: 12px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 600; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>AI Data Analytics Advisor — Executive Report</h1>
  <p class="muted">Dataset: ${escapeHtml(profile.datasetName)} · Format: ${escapeHtml(profile.fileFormat)} · Generated ${escapeHtml(new Date().toLocaleString())}</p>

  <div class="kpi-grid">
    <div class="kpi"><div class="kpi-label">Total Rows</div><div class="kpi-val">${profile.totalRows.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Total Columns</div><div class="kpi-val">${profile.totalColumns}</div></div>
    <div class="kpi"><div class="kpi-label">Completeness</div><div class="kpi-val">${profile.completenessScore.toFixed(1)}%</div></div>
    <div class="kpi"><div class="kpi-label">Duplicate Rows</div><div class="kpi-val">${profile.duplicateRowCount.toLocaleString()}</div></div>
  </div>

  ${analysis ? `<h2>1. Domain Summary</h2><p>${escapeHtml(analysis.datasetDomainSummary)}</p>` : ''}

  <h2>2. Column Profiling & Statistical Summary</h2>
  <table>
    <thead>
      <tr><th>Column</th><th>Detected Type</th><th style="text-align:right">Missing</th><th style="text-align:right">Unique</th><th>Summary</th></tr>
    </thead>
    <tbody>${columnRows}</tbody>
  </table>

  <h2>3. Data Quality Audit</h2>
  ${
    profile.qualityIssues.length === 0
      ? '<p>No critical data quality issues detected.</p>'
      : `<table><thead><tr><th>Severity</th><th>Category</th><th>Finding</th><th>Recommended Fix</th></tr></thead><tbody>${qualityRows}</tbody></table>`
  }

  ${algoSection}
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${profile.datasetName.replace(/\.[^.]+$/, '')}_executive_report.html`;
  a.click();
  URL.revokeObjectURL(url);
}
