import { Grievance } from '../types';

/**
 * Escapes values safely for CSV cells
 */
function escapeCSV(val: any): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Exports current view of grievances to CSV file format for offline reporting
 */
export function exportGrievancesToCSV(
  grievances: Grievance[],
  filenamePrefix = 'municipal_grievances_report'
) {
  const headers = [
    'Tracking Code',
    'Grievance ID',
    'Citizen Name',
    'Contact Email',
    'Ward Jurisdiction',
    'City',
    'Pincode',
    'Category',
    'Urgency Level',
    'Status',
    'Assigned Department',
    'Assigned Officer',
    'SLA Target (Hours)',
    'SLA Remaining (Hours)',
    'SLA Breached',
    'Created At',
    'Original Complaint Text',
  ];

  const rows = grievances.map((g) => [
    escapeCSV(g.trackingCode),
    escapeCSV(g.id),
    escapeCSV(g.citizenName),
    escapeCSV(g.contactEmail || ''),
    escapeCSV(g.location?.ward || 'Unassigned Ward'),
    escapeCSV(g.location?.city || 'Mumbai'),
    escapeCSV(g.location?.pincode || ''),
    escapeCSV(g.category),
    escapeCSV(g.urgency),
    escapeCSV(g.status),
    escapeCSV(g.assignedDepartment || ''),
    escapeCSV(g.assignedOfficer || ''),
    escapeCSV(g.sla?.totalHours || 24),
    escapeCSV(g.sla?.remainingHours || 0),
    escapeCSV(g.sla?.isBreached ? 'YES' : 'NO'),
    escapeCSV(g.createdAt),
    escapeCSV(g.originalText?.replace(/\n/g, ' ') || ''),
  ]);

  // Include UTF-8 BOM so Excel opens Hindi/Marathi text correctly
  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}_${Date.now().toString(36)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports comprehensive ward SLA and grievance statistics as a CSV file
 */
export function exportGrievanceStatisticsToCSV(
  stats: { total: number; resolved: number; breached: number; resolutionRate: number },
  wardMetrics: Array<{
    wardCode: string;
    wardFullName: string;
    totalComplaints: number;
    activeComplaints: number;
    resolvedComplaints: number;
    breachedCount: number;
    highRiskCount: number;
    breachRiskPercentage: number;
    topDepartment: string;
  }>,
  grievances: Grievance[],
  filenamePrefix = 'sla_grievance_statistics_report'
) {
  const lines: string[] = [];

  // 1. Overall Summary Section
  lines.push('=== MUNICIPAL GRIEVANCE & SLA MACRO STATISTICS ===');
  lines.push(`Export Generated At,${escapeCSV(new Date().toISOString())}`);
  lines.push(`Total Intake Volume,${stats.total}`);
  lines.push(`Resolved Grievances,${stats.resolved}`);
  lines.push(`Active SLA Breaches,${stats.breached}`);
  lines.push(`Overall Resolution Rate,${stats.resolutionRate}%`);
  lines.push('');

  // 2. Ward Breakdown Statistics Section
  lines.push('=== WARD-BY-WARD PERFORMANCE & SLA RISK STATISTICS ===');
  const wardHeaders = [
    'Ward Code',
    'Ward Full Name',
    'Total Grievances',
    'Active Grievances',
    'Resolved Grievances',
    'SLA Breaches',
    'Imminent High-Risk Cases',
    'Breach Risk (%)',
    'Primary Department'
  ];
  lines.push(wardHeaders.join(','));

  for (const w of wardMetrics) {
    lines.push([
      escapeCSV(w.wardCode),
      escapeCSV(w.wardFullName),
      escapeCSV(w.totalComplaints),
      escapeCSV(w.activeComplaints),
      escapeCSV(w.resolvedComplaints),
      escapeCSV(w.breachedCount),
      escapeCSV(w.highRiskCount),
      escapeCSV(`${w.breachRiskPercentage}%`),
      escapeCSV(w.topDepartment)
    ].join(','));
  }
  lines.push('');

  // 3. Raw Grievances Data
  lines.push('=== DETAILED GRIEVANCES DATA LOG ===');
  const grievanceHeaders = [
    'Tracking Code',
    'Citizen Name',
    'Ward',
    'Department',
    'Category',
    'Status',
    'Urgency',
    'SLA Breached',
    'Created At',
    'Complaint Text'
  ];
  lines.push(grievanceHeaders.join(','));

  for (const g of grievances) {
    lines.push([
      escapeCSV(g.trackingCode),
      escapeCSV(g.citizenName),
      escapeCSV(g.location?.ward || 'Unassigned'),
      escapeCSV(g.assignedDepartment || ''),
      escapeCSV(g.category),
      escapeCSV(g.status),
      escapeCSV(g.urgency),
      escapeCSV(g.sla?.isBreached ? 'YES' : 'NO'),
      escapeCSV(g.createdAt),
      escapeCSV(g.originalText?.replace(/[\r\n]+/g, ' ') || '')
    ].join(','));
  }

  // Include UTF-8 BOM so Excel opens properly
  const csvContent = '\uFEFF' + lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates and triggers print/save to PDF report for offline reporting
 * Uses a hidden iframe so printing works inside sandboxed iframes without popups or alert dialogs.
 */
export function exportGrievancesToPDF(
  grievances: Grievance[],
  reportTitle = 'Municipal Grievances & SLA Audit Report',
  subtitle = 'Current View Offline Summary'
) {
  const safeTitle = escapeHtml(reportTitle);
  const safeSubtitle = escapeHtml(subtitle);
  const dateStr = escapeHtml(new Date().toLocaleString());
  const totalCases = grievances.length;
  const inProgress = grievances.filter((g) => g.status === 'IN_PROGRESS' || g.status === 'TRIAGED').length;
  const resolved = grievances.filter((g) => g.status === 'RESOLVED').length;
  const breached = grievances.filter((g) => g.sla?.isBreached).length;

  const tableRows = grievances
    .map(
      (g, index) => `
    <tr style="${index % 2 === 1 ? 'background-color: #fafaf9;' : ''}">
      <td style="padding: 8px; border: 1px solid #cbd5e1; font-weight: bold; font-family: monospace;">${escapeHtml(g.trackingCode)}</td>
      <td style="padding: 8px; border: 1px solid #cbd5e1;">${escapeHtml(g.citizenName)}</td>
      <td style="padding: 8px; border: 1px solid #cbd5e1;">Ward ${escapeHtml(g.location?.ward || 'N/A')}</td>
      <td style="padding: 8px; border: 1px solid #cbd5e1;">${escapeHtml(g.category)}</td>
      <td style="padding: 8px; border: 1px solid #cbd5e1;">
        <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; ${
          g.urgency === 'HIGH' || g.urgency === 'CRITICAL'
            ? 'background: #ffe4e6; color: #9f1239;'
            : 'background: #f1f5f9; color: #334155;'
        }">
          ${escapeHtml(g.urgency)}
        </span>
      </td>
      <td style="padding: 8px; border: 1px solid #cbd5e1;">
        <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; ${
          g.status === 'RESOLVED'
            ? 'background: #dcfce7; color: #166534;'
            : g.status === 'ESCALATED'
            ? 'background: #fee2e2; color: #991b1b;'
            : 'background: #e0e7ff; color: #3730a3;'
        }">
          ${escapeHtml(g.status)}
        </span>
      </td>
      <td style="padding: 8px; border: 1px solid #cbd5e1;">
        ${g.sla?.isBreached ? '<strong style="color: #dc2626;">SLA BREACHED</strong>' : `${Number(g.sla?.remainingHours || 0)}h remaining`}
      </td>
      <td style="padding: 8px; border: 1px solid #cbd5e1; max-width: 220px; font-size: 11px; color: #475569;">
        ${escapeHtml(g.originalText?.slice(0, 120) || '')}${g.originalText && g.originalText.length > 120 ? '...' : ''}
      </td>
    </tr>
  `
    )
    .join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <title>${safeTitle} - ${dateStr}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 12mm;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 16px;
            background: #ffffff;
            font-size: 12px;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #334155;
            padding-bottom: 12px;
            margin-bottom: 16px;
          }
          .brand {
            display: flex;
            align-items: center;
            gap: 12px;
          }
          .logo {
            width: 38px;
            height: 38px;
            background: #1e1d1b;
            color: #ffffff;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 900;
            font-family: monospace;
          }
          .metrics {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 12px;
            margin-bottom: 16px;
          }
          .metric-box {
            background: #fafaf9;
            border: 1px solid #e2e8f0;
            padding: 10px;
            border-radius: 8px;
          }
          .metric-val {
            font-size: 18px;
            font-weight: bold;
            color: #0f172a;
          }
          .metric-lbl {
            font-size: 10px;
            color: #64748b;
            text-transform: uppercase;
            font-weight: 600;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11px;
          }
          th {
            background: #0f172a;
            color: #ffffff;
            padding: 8px;
            text-align: left;
            border: 1px solid #0f172a;
            font-size: 11px;
            text-transform: uppercase;
          }
          .footer {
            margin-top: 20px;
            padding-top: 10px;
            border-top: 1px solid #e2e8f0;
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            color: #64748b;
          }
          @media print {
            .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="brand">
            <div class="logo">SP</div>
            <div>
              <h1 style="margin: 0; font-size: 18px; color: #0f172a;">${safeTitle}</h1>
              <p style="margin: 2px 0 0 0; color: #64748b; font-size: 11px;">${safeSubtitle} • SamadhanPoint Civic Redressal System</p>
            </div>
          </div>
          <div style="text-align: right; color: #64748b; font-size: 10px;">
            <div>Generated: ${dateStr}</div>
            <div>Official Executive Record</div>
          </div>
        </div>

        <div class="metrics">
          <div class="metric-box">
            <div class="metric-lbl">Total Filtered Cases</div>
            <div class="metric-val">${totalCases}</div>
          </div>
          <div class="metric-box">
            <div class="metric-lbl">In Progress / Triaged</div>
            <div class="metric-val" style="color: #a16207;">${inProgress}</div>
          </div>
          <div class="metric-box">
            <div class="metric-lbl">Resolved Cases</div>
            <div class="metric-val" style="color: #16a34a;">${resolved}</div>
          </div>
          <div class="metric-box">
            <div class="metric-lbl">SLA Breached Cases</div>
            <div class="metric-val" style="color: #dc2626;">${breached}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Tracking Code</th>
              <th>Citizen Name</th>
              <th>Ward</th>
              <th>Category</th>
              <th>Urgency</th>
              <th>Status</th>
              <th>SLA Status</th>
              <th>Complaint Snippet</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows || '<tr><td colspan="8" style="padding:16px; text-align:center;">No grievance records in current view.</td></tr>'}
          </tbody>
        </table>

        <div class="footer">
          <div>SamadhanPoint Municipal Oversight • Confidential Municipal Record</div>
          <div>Page 1 of 1</div>
        </div>
      </body>
    </html>
  `;

  const iframeId = 'samadhanpoint_pdf_export_iframe';
  let iframe = document.getElementById(iframeId) as HTMLIFrameElement | null;
  if (iframe) {
    document.body.removeChild(iframe);
  }
  iframe = document.createElement('iframe');
  iframe.id = iframeId;
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) return;
  doc.open();
  doc.write(htmlContent);
  doc.close();

  iframe.contentWindow?.focus();
  setTimeout(() => {
    iframe?.contentWindow?.print();
  }, 350);
}
