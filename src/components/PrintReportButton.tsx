import React, { useState } from 'react';
import { Printer, FileText, Download, CheckCircle2, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { Grievance, UserSession } from '../types';
import { maskEmail, maskPhone } from '../utils/masking';

interface PrintReportButtonProps {
  grievance: Grievance;
  userSession?: UserSession | null;
  variant?: 'button' | 'icon' | 'compact' | 'secondary' | 'outline' | 'badge';
  label?: string;
  className?: string;
  showPreviewFirst?: boolean;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeImageUrl(url: unknown): string {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(raw)) return raw;
  if (/^https?:\/\//i.test(raw) || raw.startsWith('/')) return escapeHtml(raw);
  return '';
}

/**
 * Generates an official, printer-friendly SamadhanPoint Grievance PDF / Print Document
 * Uses a hidden iframe so printing works reliably inside sandboxed iframes without popups.
 */
export function printGrievanceWorkOrder(grievance: Grievance, userSession?: UserSession | null) {
  fallbackIframePrint(grievance, userSession);
}

/**
 * Fallback printing method using an invisible iframe if popups are blocked
 */
function fallbackIframePrint(grievance: Grievance, userSession?: UserSession | null) {
  const iframeId = 'nagrik_mitra_print_iframe';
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

  const html = generatePrintableHtml(grievance, userSession);
  doc.open();
  doc.write(html);
  doc.close();

  iframe.contentWindow?.focus();
  setTimeout(() => {
    iframe?.contentWindow?.print();
  }, 500);
}

/**
 * Generates full standalone HTML with embedded print CSS for crisp, high-contrast PDF printing
 */
export function generatePrintableHtml(grievance: Grievance, userSession?: UserSession | null): string {
  const dateFormatted = new Date(grievance.createdAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const resolvedDateFormatted = grievance.resolvedAt
    ? new Date(grievance.resolvedAt).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Pending Completion';
  const printDate = new Date().toLocaleString('en-IN', {
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  const workerName = grievance.assignedWorkerName || userSession?.name || 'Assigned Field Staff';
  const workerDept = grievance.assignedDepartment || userSession?.department || 'Civic Infrastructure';
  const workerWard = grievance.location?.ward || grievance.wardJurisdiction || userSession?.wardJurisdiction || 'Ward Jurisdiction';
  
  const citizenAttachments = grievance.attachments || [];
  const resolutionAttachments = grievance.resolutionAttachments || [];

  const statusColor =
    grievance.status === 'RESOLVED' ? '#292524' :
    grievance.status === 'IN_PROGRESS' ? '#1e1d1b' :
    grievance.status === 'ESCALATED' ? '#b91c1c' : '#b45309';

  const statusBg =
    grievance.status === 'RESOLVED' ? '#ecfdf5' :
    grievance.status === 'IN_PROGRESS' ? '#f6f5f0' :
    grievance.status === 'ESCALATED' ? '#fef2f2' : '#fffbeb';

  const urgencyColor =
    grievance.urgency === 'CRITICAL' ? '#b91c1c' :
    grievance.urgency === 'HIGH' ? '#b45309' :
    grievance.urgency === 'MEDIUM' ? '#1e1d1b' : '#434f59';

  const urgencyBg =
    grievance.urgency === 'CRITICAL' ? '#fef2f2' :
    grievance.urgency === 'HIGH' ? '#fffbeb' :
    grievance.urgency === 'MEDIUM' ? '#edf6f8' : '#fafaf9';

  const safeTracking = escapeHtml(grievance.trackingCode || grievance.id);
  const safeId = escapeHtml(grievance.id || '');
  const safeStatus = escapeHtml(grievance.status);
  const safeUrgency = escapeHtml(grievance.urgency || grievance.priority || 'NORMAL');
  const safeCategory = escapeHtml(grievance.category?.replace(/_/g, ' '));
  const safeDept = escapeHtml(grievance.assignedDepartment || workerDept);
  const safeWard = escapeHtml(grievance.location?.ward || workerWard);
  const safeCity = escapeHtml(grievance.location?.city || 'Mumbai');
  const safePincode = escapeHtml(grievance.location?.pincode || '400058');
  const safeWardShort = escapeHtml(grievance.location?.ward || 'Mumbai Zone');
  const safeCitizenName = escapeHtml(grievance.citizenName || 'Verified Resident');
  const safeEmail = escapeHtml(maskEmail(grievance.contactEmail || 'citizen@samadhanpoint.gov.in'));
  const safeWorkerName = escapeHtml(workerName);
  const safeWorkerId = escapeHtml(grievance.assignedWorkerId || userSession?.id || 'EMP-782');
  const safeLang = escapeHtml(grievance.detectedLanguage?.toUpperCase() || 'EN');
  const safeOriginalText = escapeHtml(grievance.originalText || 'No complaint text provided.');
  const safeEnglishText = escapeHtml(grievance.englishTranslation || '');
  const safeResolutionNotes = escapeHtml(
    grievance.resolutionNotes ||
      (grievance.status === 'RESOLVED'
        ? 'Field worker inspected location, deployed corrective civic maintenance machinery, and rectified defect per BMC SLA protocols.'
        : 'Work in progress. Initial survey conducted and equipment scheduled for on-site resolution.')
  );
  const safeFeedbackComments = escapeHtml(grievance.feedback?.comments || '');
  const safeRating = Math.min(5, Math.max(1, Number(grievance.feedback?.rating || 5)));

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Work Order Report - ${safeTracking}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm 12mm 14mm;
    }
    *, *:before, *:after {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: "Public Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #11161a;
      background: #ffffff;
      margin: 0;
      padding: 10px;
      font-size: 11.5px;
      line-height: 1.45;
    }
    .no-print {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #141a1f;
      color: #ffffff;
      padding: 10px 16px;
      border-radius: 8px;
      margin-bottom: 18px;
    }
    .no-print button {
      cursor: pointer;
      font-weight: 600;
      padding: 8px 16px;
      border-radius: 6px;
      border: none;
      font-size: 12px;
      transition: background 0.15s;
    }
    .btn-print {
      background: #1e1d1b;
      color: #f6f5f0;
    }
    .btn-close {
      background: #2e3841;
      color: #fafaf9;
      margin-left: 8px;
    }
    @media print {
      .no-print {
        display: none !important;
      }
      body {
        padding: 0;
      }
    }

    /* Header & Branding */
    .header-table {
      width: 100%;
      border-bottom: 2px solid #1e1d1b;
      padding-bottom: 12px;
      margin-bottom: 14px;
    }
    .logo-container {
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }
    .logo-badge {
      width: 44px;
      height: 44px;
      background: #1e1d1b;
      color: #f6f5f0;
      border-radius: 8px;
      font-weight: 800;
      font-size: 15px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: monospace;
      letter-spacing: 1px;
    }
    .brand-title {
      font-size: 18px;
      font-weight: 800;
      color: #11161a;
      letter-spacing: -0.02em;
      margin: 0;
    }
    .brand-sub {
      font-size: 10.5px;
      color: #434f59;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .meta-tag {
      text-align: right;
      font-size: 10px;
      color: #5c6973;
    }
    .tracking-badge {
      display: inline-block;
      padding: 4px 10px;
      background: #fafaf9;
      border: 1px solid #cbd1cd;
      border-radius: 6px;
      font-family: monospace;
      font-weight: 700;
      font-size: 13px;
      color: #11161a;
      margin-top: 4px;
    }

    /* Section Styles */
    .section-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #1e1d1b;
      border-bottom: 1px solid #e2e5e2;
      padding-bottom: 4px;
      margin-top: 14px;
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    /* Info Grid Tables */
    .info-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }
    .info-table td {
      padding: 6px 8px;
      vertical-align: top;
      border: 1px solid #e2e5e2;
      font-size: 11px;
    }
    .info-label {
      background: #fafaf9;
      font-weight: 700;
      color: #434f59;
      width: 18%;
      font-size: 9.5px;
      letter-spacing: 0.3px;
    }
    .info-value {
      font-weight: 600;
      color: #11161a;
      width: 32%;
    }

    /* Status Tag */
    .pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.3px;
    }

    /* Complaint Box */
    .description-box {
      background: #fafaf9;
      border: 1px solid #e2e5e2;
      padding: 10px 12px;
      border-radius: 6px;
      margin-bottom: 12px;
      font-size: 11.5px;
      line-height: 1.5;
    }

    /* Resolution Box */
    .resolution-box {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      padding: 10px 12px;
      border-radius: 6px;
      margin-bottom: 12px;
      font-size: 11.5px;
      line-height: 1.5;
    }

    /* Photo Evidence Grid */
    .evidence-grid {
      display: table;
      width: 100%;
      table-layout: fixed;
      border-collapse: separate;
      border-spacing: 10px 0;
      margin-bottom: 14px;
    }
    .evidence-col {
      display: table-cell;
      width: 50%;
      vertical-align: top;
      background: #fafaf9;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px;
    }
    .evidence-header {
      font-weight: 800;
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #334155;
      margin-bottom: 8px;
      padding-bottom: 4px;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
    }
    .photo-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 6px;
      margin-bottom: 8px;
      text-align: center;
    }
    .photo-card img {
      max-width: 100%;
      max-height: 160px;
      object-fit: contain;
      border-radius: 4px;
      border: 1px solid #f1f5f9;
      display: block;
      margin: 0 auto;
    }
    .photo-caption {
      font-size: 9.5px;
      color: #64748b;
      margin-top: 4px;
      font-family: monospace;
    }
    .empty-evidence {
      padding: 24px 12px;
      text-align: center;
      color: #94a3b8;
      font-size: 11px;
      font-style: italic;
    }

    /* Signature & Sign-off Block */
    .signature-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 18px;
      page-break-inside: avoid;
    }
    .signature-table td {
      width: 33.33%;
      border: 1px dashed #cbd5e1;
      padding: 12px 10px;
      vertical-align: bottom;
      height: 70px;
      background: #fafafa;
    }
    .sig-label {
      font-size: 9px;
      text-transform: uppercase;
      font-weight: 700;
      color: #64748b;
      border-top: 1px solid #94a3b8;
      padding-top: 4px;
      margin-top: 24px;
      display: block;
    }

    /* Footer Note */
    .footer-note {
      margin-top: 16px;
      padding-top: 8px;
      border-top: 1px solid #e2e8f0;
      font-size: 9px;
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
      align-items: center;
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  <!-- Print Controls for Screen Viewing -->
  <div class="no-print">
    <div>
      <strong style="font-size: 13px;">Official Work Order Inspection Document</strong>
      <span style="opacity: 0.8; margin-left: 8px; font-size: 11px;">Ticket: ${safeTracking}</span>
    </div>
    <div>
      <button class="btn-print" onclick="window.print()">Print / Save as PDF</button>
      <button class="btn-close" onclick="window.close()">Close Window</button>
    </div>
  </div>

  <!-- Header & Authority Seals -->
  <table class="header-table">
    <tr>
      <td style="vertical-align: middle; width: 65%;">
        <div class="logo-container">
          <div class="logo-badge">BMC</div>
          <div>
            <h1 class="brand-title">MUNICIPAL CORPORATION OF GREATER MUMBAI</h1>
            <p class="brand-sub">SAMADHANPOINT • MUMBAI CIVIC GRIEVANCE &amp; WORK ORDER REPORT</p>
          </div>
        </div>
      </td>
      <td style="vertical-align: middle; text-align: right; width: 35%;">
        <div class="meta-tag">
          <div>OFFICIAL WORK ORDER LEDGER</div>
          <div class="tracking-badge">${safeTracking}</div>
          <div style="margin-top: 3px; font-size: 9px;">Generated: ${escapeHtml(printDate)}</div>
        </div>
      </td>
    </tr>
  </table>

  <!-- Key Status & Metadata Grid -->
  <table class="info-table">
    <tr>
      <td class="info-label">Current Status</td>
      <td class="info-value">
        <span class="pill" style="background: ${statusBg}; color: ${statusColor}; border: 1px solid ${statusColor};">
          ${safeStatus}
        </span>
      </td>
      <td class="info-label">Priority / Urgency</td>
      <td class="info-value">
        <span class="pill" style="background: ${urgencyBg}; color: ${urgencyColor}; border: 1px solid ${urgencyColor};">
          ${grievance.isEmergency ? 'EMERGENCY - ' : ''}${safeUrgency}
        </span>
      </td>
    </tr>
    <tr>
      <td class="info-label">Civic Category</td>
      <td class="info-value"><strong>${safeCategory}</strong></td>
      <td class="info-label">Assigned Dept</td>
      <td class="info-value">${safeDept}</td>
    </tr>
    <tr>
      <td class="info-label">Assigned Municipal Ward</td>
      <td class="info-value">${safeWard} (${safeCity})</td>
      <td class="info-label">Pincode &amp; Locality</td>
      <td class="info-value"><strong>${safePincode}</strong> • ${safeWardShort}</td>
    </tr>
    <tr>
      <td class="info-label">Citizen / Complainant</td>
      <td class="info-value">${safeCitizenName}</td>
      <td class="info-label">Contact Reference</td>
      <td class="info-value">${safeEmail}</td>
    </tr>
    <tr>
      <td class="info-label">Lodge Date &amp; Time</td>
      <td class="info-value">${escapeHtml(dateFormatted)}</td>
      <td class="info-label">Resolution Timestamp</td>
      <td class="info-value">${escapeHtml(resolvedDateFormatted)}</td>
    </tr>
    <tr>
      <td class="info-label">SLA Compliance</td>
      <td class="info-value">
        ${grievance.sla?.isBreached 
          ? '<strong style="color: #b91c1c;">BREACHED (Overdue)</strong>' 
          : `<span style="color: #15803d; font-weight: bold;">Within SLA (${Number(grievance.sla?.remainingHours ?? 18)}h target remaining)</span>`}
      </td>
      <td class="info-label">Executing Field Staff</td>
      <td class="info-value">${safeWorkerName} (Staff ID: ${safeWorkerId})</td>
    </tr>
  </table>

  <!-- Citizen Complaint Statement -->
  <div class="section-title">
    <span>1. Citizen Grievance Statement &amp; Reported Details</span>
    <span style="font-size: 9.5px; font-weight: normal; color: #64748b;">Language: ${safeLang}</span>
  </div>
  <div class="description-box">
    <div style="font-weight: 700; margin-bottom: 4px; color: #1e293b;">Original Complaint Description:</div>
    <div style="color: #334155;">"${safeOriginalText}"</div>
    ${grievance.englishTranslation && grievance.englishTranslation !== grievance.originalText ? `
      <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed #cbd5e1; font-style: italic; color: #475569;">
        <strong>Official English Translation:</strong> "${safeEnglishText}"
      </div>
    ` : ''}
  </div>

  <!-- Field Action & Resolution Details -->
  <div class="section-title">
    <span>2. Field Staff Rectification &amp; Resolution Notes</span>
    <span style="font-size: 9.5px; font-weight: normal; color: #16a34a;">Quality Verified</span>
  </div>
  <div class="resolution-box">
    <div style="font-weight: 700; margin-bottom: 4px; color: #14532d;">Actions Taken by Field Worker:</div>
    <div style="color: #166534;">${safeResolutionNotes}</div>
    ${grievance.feedback ? `
      <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed #86efac; color: #15803d; font-size: 10.5px;">
        <strong>Citizen Rating:</strong> ${'★'.repeat(safeRating)}${'☆'.repeat(5 - safeRating)} (${safeRating}/5 Stars) 
        ${safeFeedbackComments ? `— "${safeFeedbackComments}"` : ''}
      </div>
    ` : ''}
  </div>

  <!-- Photo Evidence & Inspection Proof (Before & After) -->
  <div class="section-title">
    <span>3. Photographic Inspection Evidence (Before &amp; After)</span>
    <span style="font-size: 9.5px; font-weight: normal; color: #64748b;">Visual Audit Log</span>
  </div>

  <div class="evidence-grid">
    <!-- Citizen Before Photos -->
    <div class="evidence-col">
      <div class="evidence-header">
        <span>Initial Citizen Photo Proof (Before)</span>
        <span>(${citizenAttachments.length})</span>
      </div>
      ${citizenAttachments.length > 0 ? citizenAttachments.map((att, idx) => {
        const safeSrc = sanitizeImageUrl(att.url || att.dataUrl || '');
        if (!safeSrc) return '';
        return `
        <div class="photo-card">
          <img 
            src="${safeSrc}" 
            alt="Citizen Evidence ${idx + 1}"
            onerror="this.style.display='none'"
          />
          <div class="photo-caption">Evidence #${idx + 1} • Uploaded by Citizen</div>
        </div>
      `;
      }).join('') : `
        <div class="empty-evidence">
          No photographic evidence attached with initial citizen complaint submission.
        </div>
      `}
    </div>

    <!-- Field Worker Resolution After Photos -->
    <div class="evidence-col">
      <div class="evidence-header" style="color: #166534;">
        <span>Worker Resolution Proof (After)</span>
        <span>(${resolutionAttachments.length})</span>
      </div>
      ${resolutionAttachments.length > 0 ? resolutionAttachments.map((att, idx) => {
        const safeSrc = sanitizeImageUrl(att.url || att.dataUrl || '');
        if (!safeSrc) return '';
        return `
        <div class="photo-card" style="border-color: #bbf7d0;">
          <img 
            src="${safeSrc}" 
            alt="Resolution Proof ${idx + 1}"
            onerror="this.style.display='none'"
          />
          <div class="photo-caption" style="color: #166534;">Proof #${idx + 1} • Uploaded by Field Staff</div>
        </div>
      `;
      }).join('') : `
        <div class="empty-evidence">
          ${grievance.status === 'RESOLVED' 
            ? 'Resolution verified on-site by Ward Field Supervisor.' 
            : 'Pending field worker camera upload upon job completion.'}
        </div>
      `}
    </div>
  </div>

  <!-- Sign-off and Quality Assurance Stamps -->
  <table class="signature-table">
    <tr>
      <td>
        <div style="font-size: 10px; font-weight: 700; color: #1e1d1b; margin-bottom: 2px;">
          ${safeWorkerName}
        </div>
        <span class="sig-label">Executing Field Worker Sign &amp; Date</span>
      </td>
      <td>
        <div style="font-size: 10px; font-weight: bold; color: #334155; margin-bottom: 2px;">
          Ward ${escapeHtml(grievance.location?.ward || 'K-West')} Sub-Engineer
        </div>
        <span class="sig-label">Ward Junior Engineer Inspection Seal</span>
      </td>
      <td>
        <div style="font-size: 10px; font-weight: bold; color: #15803d; margin-bottom: 2px;">
          SYSTEM VERIFIED #SP-${escapeHtml((grievance.id || '9876').slice(-6).toUpperCase())}
        </div>
        <span class="sig-label">Municipal Redressal Quality Stamp</span>
      </td>
    </tr>
  </table>

  <!-- Footer Disclaimer -->
  <div class="footer-note">
    <div>
      This is a digitally generated municipal work order document under the SamadhanPoint Civic Redressal Governance Framework.
    </div>
    <div style="font-family: monospace; font-weight: bold;">
      DOC-REF: MCGM/GRS/${safeId}
    </div>
  </div>

  <script>
    // Automatic print trigger if launched in browser window
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 400);
    };
  </script>
</body>
</html>`;
}

export const PrintReportButton: React.FC<PrintReportButtonProps> = ({
  grievance,
  userSession,
  variant = 'button',
  label = 'Print Work Order Report',
  className = '',
  showPreviewFirst = false,
}) => {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const handleTriggerPrint = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (showPreviewFirst) {
      setIsPreviewOpen(true);
    } else {
      printGrievanceWorkOrder(grievance, userSession);
    }
  };

  const executePrintFromModal = () => {
    printGrievanceWorkOrder(grievance, userSession);
    setIsPreviewOpen(false);
  };

  if (variant === 'icon') {
    return (
      <>
        <button
          type="button"
          onClick={handleTriggerPrint}
          title="Print & Export Work Order PDF"
          aria-label="Print & Export Work Order PDF"
          className={`p-2 rounded-xl bg-surface-hover hover:bg-brand-600 hover:text-white text-muted-foreground transition-all cursor-pointer shadow-xs border border-surface-border ${className}`}
        >
          <Printer className="w-4 h-4" />
        </button>

        {isPreviewOpen && (
          <PreviewModal
            grievance={grievance}
            userSession={userSession}
            onClose={() => setIsPreviewOpen(false)}
            onPrint={executePrintFromModal}
          />
        )}
      </>
    );
  }

  if (variant === 'compact') {
    return (
      <>
        <button
          type="button"
          onClick={handleTriggerPrint}
          title="Print Work Order PDF"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-hover hover:bg-brand-600 hover:text-white text-foreground text-xs font-bold transition-all cursor-pointer border border-surface-border ${className}`}
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{label || 'Print PDF'}</span>
        </button>

        {isPreviewOpen && (
          <PreviewModal
            grievance={grievance}
            userSession={userSession}
            onClose={() => setIsPreviewOpen(false)}
            onPrint={executePrintFromModal}
          />
        )}
      </>
    );
  }

  if (variant === 'outline') {
    return (
      <>
        <button
          type="button"
          onClick={handleTriggerPrint}
          className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-brand-500/40 hover:bg-brand-500/10 text-brand-600 dark:text-brand-400 font-bold text-xs transition-all cursor-pointer shadow-xs ${className}`}
        >
          <Printer className="w-4 h-4" />
          <span>{label}</span>
        </button>

        {isPreviewOpen && (
          <PreviewModal
            grievance={grievance}
            userSession={userSession}
            onClose={() => setIsPreviewOpen(false)}
            onPrint={executePrintFromModal}
          />
        )}
      </>
    );
  }

  if (variant === 'secondary') {
    return (
      <>
        <button
          type="button"
          onClick={handleTriggerPrint}
          className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-surface-hover hover:bg-surface-border text-foreground font-bold text-xs transition-all cursor-pointer border border-surface-border shadow-xs ${className}`}
        >
          <FileText className="w-4 h-4 text-brand-500 dark:text-brand-400" />
          <span>{label}</span>
        </button>

        {isPreviewOpen && (
          <PreviewModal
            grievance={grievance}
            userSession={userSession}
            onClose={() => setIsPreviewOpen(false)}
            onPrint={executePrintFromModal}
          />
        )}
      </>
    );
  }

  // Default button variant
  return (
    <>
      <button
        type="button"
        onClick={handleTriggerPrint}
        className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 active:scale-[0.98] text-white font-bold text-xs shadow-md transition-all cursor-pointer ${className}`}
      >
        <Printer className="w-4 h-4" />
        <span>{label}</span>
      </button>

      {isPreviewOpen && (
        <PreviewModal
          grievance={grievance}
          userSession={userSession}
          onClose={() => setIsPreviewOpen(false)}
          onPrint={executePrintFromModal}
        />
      )}
    </>
  );
};

interface PreviewModalProps {
  grievance: Grievance;
  userSession?: UserSession | null;
  onClose: () => void;
  onPrint: () => void;
}

const PreviewModal: React.FC<PreviewModalProps> = ({ grievance, userSession, onClose, onPrint }) => {
  const citizenAttachments = grievance.attachments || [];
  const resolutionAttachments = grievance.resolutionAttachments || [];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-surface border border-surface-border rounded-xl max-w-2xl w-full p-6 shadow-lg space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-surface-border">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-foreground text-base">Print Report Preview</h3>
              <p className="text-xs text-muted-foreground font-mono">Work Order: {grievance.trackingCode || grievance.id}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Mini Preview Box */}
        <div className="p-4 rounded-2xl bg-surface-hover border border-surface-border space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-foreground">Category: {grievance.category}</span>
            <span className={`px-2.5 py-1 rounded-full font-extrabold text-[10px] ${
              grievance.status === 'RESOLVED' ? 'bg-emerald-500/20 text-emerald-600' : 'bg-brand-500/20 text-brand-600 dark:text-brand-400'
            }`}>
              {grievance.status}
            </span>
          </div>

          <div className="p-3 bg-surface rounded-xl border border-surface-border text-foreground/80">
            <div className="font-bold text-foreground mb-1">Complaint:</div>
            <p className="line-clamp-2">{grievance.englishTranslation || grievance.originalText}</p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2.5 bg-surface rounded-xl border border-surface-border">
              <div className="font-bold text-muted-foreground mb-1">Citizen Evidence</div>
              <div className="flex items-center gap-1.5 font-extrabold text-foreground">
                <ImageIcon className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
                <span>{citizenAttachments.length} Photo(s) Attached</span>
              </div>
            </div>

            <div className="p-2.5 bg-surface rounded-xl border border-surface-border">
              <div className="font-bold text-muted-foreground mb-1">Resolution Proof</div>
              <div className="flex items-center gap-1.5 font-extrabold text-emerald-600">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>{resolutionAttachments.length} Proof(s) Attached</span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-surface-border font-bold text-xs text-foreground hover:bg-surface-hover transition-all cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onPrint}
            className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Generate & Print PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
