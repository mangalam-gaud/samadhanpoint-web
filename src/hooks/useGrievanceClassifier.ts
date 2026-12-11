import { useState, useEffect, useRef } from 'react';
import { CategoryType, UrgencyLevel, TriageAnalysisResult } from '../types';
import { csrfFetch, safeResponseJson } from '../lib/csrf';

import { Grievance } from '../types';
interface UseGrievanceClassifierOptions {
  text: string;
  ward?: string;
  debounceMs?: number;
  minTextLength?: number;
  grievances?: Grievance[];
}

export interface UseGrievanceClassifierReturn {
  isClassifying: boolean;
  suggestedCategory: CategoryType | null;
  categoryConfidence: number | null;
  suggestedDepartment: string | null;
  suggestedUrgency: UrgencyLevel | null;
  analysisResult: TriageAnalysisResult | null;
  error: string | null;
}

/**
 * Custom React hook that triggers an AI-based classification API call to automatically
 * classify and suggest a category, department, and urgency level for a grievance description as the user types.
 */
export function useGrievanceClassifier({
  text,
  ward,
  debounceMs = 400,
  minTextLength = 8,
  grievances = [],
}: UseGrievanceClassifierOptions): UseGrievanceClassifierReturn {
  const [isClassifying, setIsClassifying] = useState(false);
  const [suggestedCategory, setSuggestedCategory] = useState<CategoryType | null>(null);
  const [categoryConfidence, setCategoryConfidence] = useState<number | null>(null);
  const [suggestedDepartment, setSuggestedDepartment] = useState<string | null>(null);
  const [suggestedUrgency, setSuggestedUrgency] = useState<UrgencyLevel | null>(null);
  const [analysisResult, setAnalysisResult] = useState<TriageAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Keep a stable ref of grievances to prevent infinite re-renders
  const grievancesRef = useRef(grievances);
  useEffect(() => {
    grievancesRef.current = grievances;
  }, [grievances]);

  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed.length < minTextLength) {
      setIsClassifying(false);
      setSuggestedCategory(null);
      setCategoryConfidence(null);
      setSuggestedDepartment(null);
      setSuggestedUrgency(null);
      setAnalysisResult(null);
      setError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsClassifying(true);
      setError(null);

      try {
        const sessionStr = sessionStorage.getItem('NAGRIK_MITRA_JWT_SESSION') || sessionStorage.getItem('MANGAUD_JWT_SESSION');
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (sessionStr) {
          try {
            const session = JSON.parse(sessionStr);
            if (session.token) {
              headers['Authorization'] = `Bearer ${session.token}`;
            }
          } catch (e) {
            // Ignore token parse error
          }
        }

        const recentGrievances = grievancesRef.current.slice(0, 100).map(g => ({
          id: g.id,
          trackingCode: g.trackingCode,
          originalText: g.originalText,
          englishTranslation: g.englishTranslation,
          category: g.category,
          location: g.location
        }));
        
        const res = await csrfFetch('/api/triage/analyze', {
          method: 'POST',
          headers,
          body: JSON.stringify({ text: trimmed, ward, recentGrievances }),
        });

        const json = await safeResponseJson(res);
        if (json?.success && json?.data) {
          const result = json.data as TriageAnalysisResult;
          setAnalysisResult(result);
          setSuggestedCategory(result.suggestedCategory);
          setCategoryConfidence(result.categoryConfidence);
          setSuggestedDepartment(result.assignedDepartment);
          setSuggestedUrgency(result.urgency);
        } else {
          setError(json?.error || 'Failed to classify grievance text.');
        }
      } catch (err: any) {
        console.error('Error in useGrievanceClassifier hook:', err);
        setError('Network error while classifying grievance.');
      } finally {
        setIsClassifying(false);
      }
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [text, ward, debounceMs, minTextLength]);

  return {
    isClassifying,
    suggestedCategory,
    categoryConfidence,
    suggestedDepartment,
    suggestedUrgency,
    analysisResult,
    error,
  };
}
