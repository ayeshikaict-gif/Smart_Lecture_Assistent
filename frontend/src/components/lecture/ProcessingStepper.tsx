import React from 'react';
import { CheckCircle2, Clock, AlertCircle, RefreshCw, Loader2 } from 'lucide-react';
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

  const getStageIndex = (currentStatus: string) => {
    const idx = STAGES.findIndex((s) => s.key === currentStatus);
    return idx >= 0 ? idx : 0;
  };

  const currentIndex = getStageIndex(status);

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div>
          <h4 className="text-sm font-bold text-[#172B4D] flex items-center gap-2">
            {isFailed ? (
              <span className="text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> Processing Failed
              </span>
            ) : isCompleted ? (
              <span className="text-[#16A34A] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Ready for Study
              </span>
            ) : (
              <span className="text-[#20B8A6] flex items-center gap-1.5">
                <Loader2 className="w-4 h-4 animate-spin" /> Processing Lecture Audio & Slides
              </span>
            )}
          </h4>
          <p className="text-xs text-[#64748B] mt-0.5">
            {isFailed
              ? errorMessage || 'An error occurred during audio processing or transcription.'
              : isCompleted
              ? 'Speech-to-text transcript and study materials have been generated.'
              : `Current Stage: ${STAGES[currentIndex]?.label || 'Processing'} (${progress}%)`}
          </p>
        </div>

        {isFailed && onRetry && (
          <Button
            variant="primary"
            size="sm"
            onClick={onRetry}
            isLoading={isRetrying}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Retry Processing
          </Button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-[#F1F5F9] rounded-full h-2 mb-4 overflow-hidden">
        <div
          className={`h-2 rounded-full transition-all duration-500 ${
            isFailed ? 'bg-red-500' : 'bg-[#20B8A6]'
          }`}
          style={{ width: `${Math.max(5, Math.min(100, progress))}%` }}
        />
      </div>

      {/* Steps List */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {STAGES.map((stage, idx) => {
          let stepStatus: 'done' | 'active' | 'pending' | 'failed' = 'pending';
          if (isFailed && idx === currentIndex) {
            stepStatus = 'failed';
          } else if (idx < currentIndex || isCompleted) {
            stepStatus = 'done';
          } else if (idx === currentIndex) {
            stepStatus = 'active';
          }

          return (
            <div
              key={stage.key}
              className={`p-2.5 rounded-lg border text-xs flex flex-col gap-1 transition-all ${
                stepStatus === 'done'
                  ? 'bg-emerald-50/50 border-emerald-200 text-[#16A34A]'
                  : stepStatus === 'active'
                  ? 'bg-[#E8FAF8] border-[#20B8A6] text-[#172B4D] font-medium'
                  : stepStatus === 'failed'
                  ? 'bg-red-50 border-red-200 text-red-600'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                {stepStatus === 'done' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                ) : stepStatus === 'active' ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#20B8A6] animate-spin shrink-0" />
                ) : stepStatus === 'failed' ? (
                  <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-[#CBD5E1] shrink-0" />
                )}
                <span className="truncate">{stage.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
