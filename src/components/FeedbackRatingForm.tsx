import React, { useState, useRef } from 'react';
import { Star, CheckCircle2, MessageSquare, Send, Heart, Mic, MicOff } from 'lucide-react';
import { Grievance, GrievanceFeedback, LanguageCode } from '../types';
import { saveGrievanceToBackend } from '../lib/dataSync';
import { useLanguage } from '../context/LanguageContext';

interface FeedbackRatingFormProps {
  grievance: Grievance;
  onFeedbackSubmitted?: (updatedGrievance: Grievance) => void;
  currentLanguage?: LanguageCode;
}

export const FeedbackRatingForm: React.FC<FeedbackRatingFormProps> = ({
  grievance,
  onFeedbackSubmitted,
  currentLanguage,
}) => {
  const { language, t } = useLanguage();
  const activeLang = currentLanguage || language;
  const existingFeedback = grievance.feedback;

  const [rating, setRating] = useState<number>(existingFeedback?.rating || 0);
  const [hoverRating, setHoverRating] = useState<number>(0);

  const [timelinessRating, setTimelinessRating] = useState<number>(existingFeedback?.timelinessRating || 0);
  const [qualityRating, setQualityRating] = useState<number>(existingFeedback?.qualityRating || 0);

  const [comments, setComments] = useState<string>(existingFeedback?.comments || '');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<boolean>(!!existingFeedback);
  const [isListening, setIsListening] = useState<boolean>(false);
  const recognitionRef = useRef<any>(null);

  const toggleVoiceComments = () => {
    if (isListening) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      setIsListening(false);
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      return;
    }
    try {
      const recognition = new SpeechRec();
      recognitionRef.current = recognition;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = activeLang === 'mr' ? 'mr-IN' : activeLang === 'hi' || activeLang === 'bho' ? 'hi-IN' : 'en-IN';
      recognition.onresult = (event: any) => {
        let finalTxt = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTxt += event.results[i][0].transcript;
          }
        }
        if (finalTxt) {
          setComments(prev => (prev ? `${prev} ${finalTxt}` : finalTxt));
        }
      };
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  const handleStarClick = (num: number) => {
    setRating(num);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) return;

    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      const feedbackObj: GrievanceFeedback = {
        rating,
        timelinessRating: timelinessRating || rating,
        qualityRating: qualityRating || rating,
        comments: comments.trim(),
        submittedAt: now,
      };

      const updatedGrievance: Grievance = {
        ...grievance,
        feedback: feedbackObj,
      };

      await saveGrievanceToBackend(updatedGrievance);
      setSubmittedSuccess(true);
      if (onFeedbackSubmitted) {
        onFeedbackSubmitted(updatedGrievance);
      }
    } catch (err) {
      console.error('Failed to submit citizen feedback:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStarSelector = (
    currentVal: number,
    hoverVal: number,
    onHover: (n: number) => void,
    onLeave: () => void,
    onClick: (n: number) => void,
    sizeClass = 'w-6 h-6'
  ) => {
    const activeScore = hoverVal || currentVal;
    return (
      <div className="flex items-center gap-1" onMouseLeave={onLeave}>
        {[1, 2, 3, 4, 5].map((starIdx) => {
          const isFilled = starIdx <= activeScore;
          return (
            <button
              key={starIdx}
              type="button"
              onMouseEnter={() => onHover(starIdx)}
              onClick={() => onClick(starIdx)}
              className="p-1 focus:outline-none transition-transform hover:scale-125 cursor-pointer"
            >
              <Star
                className={`${sizeClass} transition-colors ${
                  isFilled
                    ? 'text-amber-400 fill-amber-400 drop-shadow-sm'
                    : 'text-slate-300 hover:text-amber-300'
                }`}
              />
            </button>
          );
        })}
      </div>
    );
  };

  // If already submitted and showing view mode
  if (submittedSuccess && grievance.feedback) {
    const fb = grievance.feedback;
    return (
      <div className="bg-surface border border-surface-border rounded-2xl p-5 space-y-3 shadow-xs animate-in fade-in">
        <div className="flex items-center justify-between border-b border-surface-border pb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60 flex items-center justify-center font-bold text-xs">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            </div>
            <span className="font-semibold text-foreground text-xs sm:text-sm">
              {t("Citizen Feedback & Rating Submitted", activeLang)}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold flex items-center gap-1 border border-emerald-200 dark:border-emerald-900/60">
            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> {t("Recorded", activeLang)}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-5 h-5 ${
                    s <= fb.rating
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-200'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono font-extrabold text-foreground text-sm">
              {fb.rating} / 5 {t("Stars", activeLang)}
            </span>
          </div>

          {fb.comments && (
            <div className="p-3 bg-surface/90 rounded-xl border border-amber-100 text-xs text-foreground/90 italic">
              "{fb.comments}"
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between text-[10px] text-foreground/60 pt-1 font-medium">
            <span>
              {t("Timeliness", activeLang)}: {fb.timelinessRating || fb.rating}/5 • {t("Quality", activeLang)}: {fb.qualityRating || fb.rating}/5
            </span>
            <span>{t("Submitted on", activeLang)} {new Date(fb.submittedAt).toLocaleDateString()}</span>
          </div>
        </div>
      </div>
    );
  }

  // Active form mode for rating
  return (
    <form
      onSubmit={handleSubmit}
      className="bg-surface border border-surface-border rounded-2xl p-5 space-y-4 shadow-xs animate-in fade-in"
    >
      <div className="flex items-center justify-between border-b border-surface-border pb-3">
        <div className="space-y-0.5">
          <h4 className="font-bold text-foreground text-sm flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            {t("Complaint Resolution Feedback Form", activeLang)}
          </h4>
          <p className="text-[11px] text-muted-foreground">
            {t("Please rate your satisfaction with the municipal work resolution and officer action.", activeLang)}
          </p>
        </div>
        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
          {t("Required Feedback", activeLang)}
        </span>
      </div>

      {/* Main Star Rating */}
      <div className="space-y-1.5 bg-surface p-3.5 rounded-xl border border-surface-border">
        <label className="block text-xs font-bold text-foreground/90">
          {t("1. Overall Satisfaction Rating:", activeLang)}
        </label>
        <div className="flex items-center gap-3">
          {renderStarSelector(
            rating,
            hoverRating,
            setHoverRating,
            () => setHoverRating(0),
            handleStarClick,
            'w-7 h-7'
          )}
          <span className="text-xs font-bold font-mono text-amber-700">
            {rating === 5 && `🌟 ${t("Excellent", activeLang)}`}
            {rating === 4 && `👍 ${t("Good Job", activeLang)}`}
            {rating === 3 && `😐 ${t("Satisfactory", activeLang)}`}
            {rating === 2 && `👎 ${t("Needs Improvement", activeLang)}`}
            {rating === 1 && `⚠️ ${t("Poor Service", activeLang)}`}
            {rating === 0 && t("Select Stars (1-5)", activeLang)}
          </span>
        </div>
      </div>

      {/* Sub Ratings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3 bg-surface rounded-xl border border-surface-border space-y-1">
          <label className="block text-[11px] font-semibold text-foreground/80">
            {t("Resolution Speed / Timeliness:", activeLang)}
          </label>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setTimelinessRating(s)}
                className="p-0.5 focus:outline-none cursor-pointer"
              >
                <Star
                  className={`w-4 h-4 ${
                    s <= (timelinessRating || rating)
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-300'
                  }`}
                />
              </button>
            ))}
            <span className="text-[11px] font-mono font-bold text-foreground/80 ml-1">
              {timelinessRating || rating}/5
            </span>
          </div>
        </div>

        <div className="p-3 bg-surface rounded-xl border border-surface-border space-y-1">
          <label className="block text-[11px] font-semibold text-foreground/80">
            {t("Quality of Repair Work:", activeLang)}
          </label>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQualityRating(s)}
                className="p-0.5 focus:outline-none cursor-pointer"
              >
                <Star
                  className={`w-4 h-4 ${
                    s <= (qualityRating || rating)
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-300'
                  }`}
                />
              </button>
            ))}
            <span className="text-[11px] font-mono font-bold text-foreground/80 ml-1">
              {qualityRating || rating}/5
            </span>
          </div>
        </div>
      </div>

      {/* Comments Area with Voice-to-Text */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-bold text-foreground/90">
            {t("2. Citizen Comments & Feedback:", activeLang)}
          </label>
          <button
            type="button"
            onClick={toggleVoiceComments}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs ${
              isListening
                ? 'bg-rose-500 text-white'
                : 'bg-surface-hover hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-surface-border'
            }`}
            title="Click to dictate comments using speech"
          >
            {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-amber-500" />}
            <span>{isListening ? t("Stop Listening", activeLang) : t("Speak Feedback", activeLang)}</span>
          </button>
        </div>
        <textarea
          rows={2}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder={t("Share your experience regarding the repair quality, officer response, or ward cleanliness (or tap Speak Feedback above)...", activeLang)}
          className="w-full text-xs p-2.5 rounded-xl border border-surface-border bg-surface text-foreground focus:ring-2 focus:ring-amber-500 focus:outline-none"
        />
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isSubmitting || rating === 0}
        className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-foreground font-extrabold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-xs cursor-pointer"
      >
        <Send className="w-3.5 h-3.5" />
        <span>{isSubmitting ? t("Submitting Feedback...", activeLang) : t("Submit Resolution Feedback & Rating", activeLang)}</span>
      </button>
    </form>
  );
};
