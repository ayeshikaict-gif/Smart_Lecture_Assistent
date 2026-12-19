import React, { useState } from 'react';
import { CheckCircle2, Clock, AlertCircle, RefreshCw, Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '../common/Button';

interface ProcessingStepperProps {
  status: string;
  progress: number;
  errorMessage?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
}

const STAGES = [
  { key: 'uploaded', label: 'File Uploaded' },
  { key: 'preparing_audio', label: 'Preparing Audio' },
  { key: 'transcribing', label: 'Transcribing Audio' },
  { key: 'creating_transcript', label: 'Creating Transcript' },
  { key: 'generating_study_materials', label: 'Generating Study Materials' },
  { key: 'completed', label: 'Completed' },
];

export const ProcessingStepper: React.FC<ProcessingStepperProps> = ({
  status,
  progress,
  errorMessage,
  onRetry,
  isRetrying = false,
}) => {
  const isFailed = status === 'failed';
  const isCompleted = status === 'completed';
  const [expandedWhenDone, setExpandedWhenDone] = useState(false);

  const getStageIndex = (currentStatus: string) => {
    const idx = STAGES.findIndex((s) => s.key === currentStatus);
    return idx >= 0 ? idx : 0;
  };

  const currentIndex = getStageIndex(status);

  // Compact calm status bar once processing is complete (expandable to inspect all 6 stages)
  if (isCompleted && !expandedWhenDone) {
    return (
      <div className="bg-[#EEF3F1] border border-[#D2DFDA] rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-[#192D35]">
          <CheckCircle2 className="w-4 h-4 text-[#2B5D42] shrink-0" />
          <span>All 6 academic processing stages completed &mdash; transcript and study materials are ready.</span>
        </div>
        <button
          type="button"
          onClick={() => setExpandedWhenDone(true)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#66746F] hover:text-[#192D35] cursor-pointer shrink-0"
        >
          <span>Pipeline details</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-[#DDDAD0] p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            {isFailed ? (
              <AlertCircle className="w-4 h-4 text-[#A63A3A]" />
            ) : isCompleted ? (
              <CheckCircle2 className="w-4 h-4 text-[#2B5D42]" />
            ) : (
              <Loader2 className="w-4 h-4 text-[#192D35] animate-spin" />
            )}
            <h3 className="font-heading text-sm font-bold text-[#192D35]">
              {isFailed
                ? 'Processing Interrupted'
                : isCompleted
                ? 'Academic Pipeline Completed'
                : `Processing Lecture — ${STAGES[currentIndex]?.label || 'Working'}`}
            </h3>
            {!isFailed && (
              <span className="text-xs font-semibold text-[#4A6856] bg-[#EEF3F1] px-2 py-0.5 rounded">
                {progress}%
              </span>
            )}
          </div>
          <p className="text-xs text-[#66746F] mt-1">
            {isFailed
              ? errorMessage || 'An error occurred during audio processing or transcription.'
              : isCompleted
              ? 'Audio normalization, timestamped transcription, and study material generation succeeded.'
              : 'You can keep this workspace open; stages advance automatically as the backend finishes each step.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isFailed && onRetry && (
            <Button
              variant="primary"
              size="sm"
              onClick={onRetry}
              isLoading={isRetrying}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Retry Pipeline
            </Button>
          )}
          {isCompleted && (
            <button
              type="button"
              onClick={() => setExpandedWhenDone(false)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#66746F] hover:text-[#192D35] cursor-pointer"
            >
              <span>Collapse</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Progress Track */}
      <div className="w-full bg-[#EAE7DE] rounded-full h-1.5 mb-4 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isFailed ? 'bg-[#A63A3A]' : isCompleted ? 'bg-[#4A6856]' : 'bg-[#192D35]'
          }`}
          style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
        />
      </div>

      {/* 6-Stage Timeline Grid */}
      <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {STAGES.map((stage, idx) => {
          let stepStatus: 'done' | 'active' | 'pending' | 'failed' = 'pending';
          if (isFailed && idx === currentIndex) stepStatus = 'failed';
          else if (idx < currentIndex || isCompleted) stepStatus = 'done';
          else if (idx === currentIndex) stepStatus = 'active';

          return (
            <li
              key={stage.key}
              className={`px-3 py-2.5 rounded-lg border text-xs transition-colors ${
                stepStatus === 'done'
                  ? 'bg-[#EEF3F1] border-[#C6D5CF] text-[#192D35]'
                  : stepStatus === 'active'
                  ? 'bg-[#FBF4EB] border-[#D6A875] text-[#192D35] font-semibold'
                  : stepStatus === 'failed'
                  ? 'bg-[#F9EAEA] border-[#E8C5C5] text-[#9A3434]'
                  : 'bg-[#FAF9F5] border-[#EAE7DE] text-[#8B9792]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                {stepStatus === 'done' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2B5D42] shrink-0" />
                ) : stepStatus === 'active' ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#8A5E2E] animate-spin shrink-0" />
                ) : stepStatus === 'failed' ? (
                  <AlertCircle className="w-3.5 h-3.5 text-[#A63A3A] shrink-0" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-[#B8B4A8] shrink-0" />
                )}
                <span className="truncate">{stage.label}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
