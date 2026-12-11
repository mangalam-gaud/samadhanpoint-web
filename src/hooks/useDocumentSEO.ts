import { useEffect } from 'react';
import { UserSession } from '../types';

interface PageMeta {
  title: string;
  description: string;
  indexable: boolean;
  canonicalQuery?: string;
}

const DEFAULT_META: PageMeta = {
  title: 'SamadhanPoint – Mumbai Civic Services',
  description:
    "Report neighborhood civic issues and track repairs across Mumbai's 24 wards in your language.",
  indexable: true,
};

const TAB_SEO_MAP: Record<string, PageMeta> = {
  CITIZEN: {
    title: 'Citizen Grievance Desk – SamadhanPoint',
    description:
      'Submit municipal grievances with multilingual voice dictation, GPS ward lock, and photo evidence, and track live SLA status.',
    indexable: true,
    canonicalQuery: '?tab=CITIZEN',
  },
  OFFICER: {
    title: 'Officer Triage Queue – SamadhanPoint',
    description:
      'Review incoming ward grievances, deduplicate clusters, and dispatch field engineers under statutory SLA timers.',
    indexable: false,
  },
  WORKER: {
    title: 'Field Engineer Operations – SamadhanPoint',
    description:
      'Manage assigned municipal repair orders, upload geo-verified completion proof, and close SLA tickets on-site.',
    indexable: false,
  },
  WARD_HEAD: {
    title: 'Ward Command Console – SamadhanPoint',
    description:
      'Monitor ward-level SLA adherence, dispatch escalations, and track department turnaround across Mumbai wards.',
    indexable: false,
  },
  DEPARTMENT_HEAD: {
    title: 'Department Command Center – SamadhanPoint',
    description:
      'Oversee citywide departmental grievance backlogs, breach forecasts, and field workforce capacity.',
    indexable: false,
  },
  ZONAL_ADMIN: {
    title: 'Zonal Administration – SamadhanPoint',
    description:
      'Coordinate multi-ward municipal performance, SLA compliance rates, and inter-ward escalation workflows.',
    indexable: false,
  },
  AUTHORITY: {
    title: 'Commissioner Oversight – SamadhanPoint',
    description:
      'Executive citywide visibility into municipal SLA compliance, hotspot forecasts, and bulk resolution operations.',
    indexable: false,
  },
  ADMIN: {
    title: 'Central Municipal Administration – SamadhanPoint',
    description:
      'Manage 8-tier RBAC governance, 24-ward authority guardrails, audit trails, and citywide civic infrastructure.',
    indexable: false,
  },
  AUDITOR: {
    title: 'Compliance & Audit Desk – SamadhanPoint',
    description:
      'Verify tamper-evident audit logs, statutory SLA adherence, and municipal resolution proof records.',
    indexable: false,
  },
  ANALYTICS: {
    title: 'SLA Analytics & Breach Forecasting – SamadhanPoint',
    description:
      'Explore live SLA compliance trends, ward risk matrices, and predictive grievance hotspot analytics.',
    indexable: false,
  },
  PROFILE: {
    title: 'Account & Preferences – SamadhanPoint',
    description:
      'Manage your SamadhanPoint civic profile, notification channels, and offline app settings.',
    indexable: false,
  },
  HELP: {
    title: 'Help & User Manual – SamadhanPoint',
    description:
      'Guides for lodging municipal grievances, tracking ticket IDs, SLA charter timelines, and officer workflows.',
    indexable: true,
    canonicalQuery: '?tab=HELP',
  },
  TERMS: {
    title: 'Citizen Charter & Terms – SamadhanPoint',
    description:
      'Statutory service charter, DPDPA 2023 privacy protections, and municipal redressal terms for SamadhanPoint.',
    indexable: true,
    canonicalQuery: '?tab=TERMS',
  },
};

function setMetaTag(selector: string, attr: 'name' | 'property', key: string, value: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

export function useDocumentSEO(activeTab: string, userSession: UserSession | null) {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const meta = !userSession ? DEFAULT_META : (TAB_SEO_MAP[activeTab] || DEFAULT_META);
    const origin = window.location.origin;
    const baseUrl = `${origin}${window.location.pathname}`;
    const canonicalUrl = meta.canonicalQuery ? `${baseUrl}${meta.canonicalQuery}` : baseUrl;
    const ogImageUrl = `${origin}/og-share.jpg`;
    const robotsValue = meta.indexable
      ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
      : 'noindex, nofollow';

    document.title = meta.title;

    setMetaTag('meta[name="description"]', 'name', 'description', meta.description);
    setMetaTag('meta[name="robots"]', 'name', 'robots', robotsValue);
    setMetaTag('meta[name="googlebot"]', 'name', 'googlebot', robotsValue);
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', meta.title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', meta.description);
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImageUrl);
    setMetaTag('meta[property="og:image:secure_url"]', 'property', 'og:image:secure_url', ogImageUrl);
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', meta.title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', meta.description);
    setMetaTag('meta[name="twitter:url"]', 'name', 'twitter:url', canonicalUrl);
    setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImageUrl);

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);
  }, [activeTab, userSession]);
}
