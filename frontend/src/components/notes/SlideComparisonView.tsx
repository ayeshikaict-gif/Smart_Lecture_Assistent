import React, { useEffect, useState } from 'react';
import { Presentation, Mic, BookOpen, AlertCircle, CheckCircle, Sparkles } from 'lucide-react';
import { SlideComparison, SlideComparisonItem } from '../../types';
import { Badge } from '../common/Badge';
import { Loader } from '../common/Loader';
import { api } from '../../services/api';

interface SlideComparisonViewProps {
  lectureId: number;
  onSeekAudio?: (seconds: number) => void;
}

export const SlideComparisonView: React.FC<SlideComparisonViewProps> = ({
  lectureId,
  onSeekAudio,
}) => {
  const [data, setData] = useState<SlideComparison | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlide, setSelectedSlide] = useState<number>(1);

  useEffect(() => {
    const fetchComparison = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await api.get<SlideComparison>(`/comparison/lecture/${lectureId}`);
        setData(res);
        if (res.items.length > 0) {
          setSelectedSlide(res.items[0].slide_number);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to load comparison.';
        setError(msg);
      } finally {
        setIsLoading(false);
      }
    };
    fetchComparison();
  }, [lectureId]);

  if (isLoading) return <Loader label="Analyzing slide content and spoken lecture audio..." />;

  if (error || !data || data.items.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-[#E2E8F0] p-10 text-center text-[#64748B]">
        <Presentation className="w-10 h-10 mx-auto text-[#CBD5E1] mb-2" />
        <p className="text-sm font-semibold text-[#172B4D]">Comparison Unavailable</p>
        <p className="text-xs text-[#64748B] mt-1">
          {error || 'Make sure both lecture audio and slide PDF are uploaded and processed.'}
        </p>
      </div>
    );
  }

  const activeItem: SlideComparisonItem | undefined = data.items.find(
    (it) => it.slide_number === selectedSlide
  ) || data.items[0];

  return (
    <div className="space-y-6">
      {/* Intro Explanation Banner */}
      <div className="bg-[#E8FAF8] border border-[#B8F0E8] rounded-xl p-4 sm:p-5 flex items-start gap-3.5">
        <div className="p-2 rounded-lg bg-[#20B8A6] text-white shrink-0 mt-0.5">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-[#172B4D]">
            Integrated Knowledge Synthesis (Slides + Spoken Lecture)
          </h4>
          <p className="text-xs text-[#334155] mt-1 leading-relaxed">
            University lecture slides often contain only bullet points, while professors give the crucial definitions, edge-case explanations, and exam warnings verbally.
            This module compares both sources side-by-side and clearly highlights additional verbal explanations.
          </p>
        </div>
      </div>

      {/* Slide Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
        {data.items.map((item) => (
          <button
            key={item.slide_number}
            onClick={() => setSelectedSlide(item.slide_number)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 border ${
              selectedSlide === item.slide_number
                ? 'bg-[#172B4D] text-white border-[#172B4D] shadow-xs'
                : 'bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            <span>Slide {item.slide_number}</span>
            {item.has_additional_spoken_detail && (
              <span className={`w-2 h-2 rounded-full ${selectedSlide === item.slide_number ? 'bg-[#20B8A6]' : 'bg-[#20B8A6]'}`} title="Verbal additions detected" />
            )}
          </button>
        ))}
      </div>

      {/* Main 3-Column Comparative Layout */}
      {activeItem && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Column 1: Slide Content */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#F1F5F9]">
              <div className="flex items-center gap-2">
                <Presentation className="w-4 h-4 text-[#172B4D]" />
                <h4 className="text-sm font-bold text-[#172B4D]">Slide Content</h4>
              </div>
              <Badge variant="navy">Slide {activeItem.slide_number}</Badge>
            </div>
            <div className="flex-1">
              <h5 className="text-xs font-bold text-[#64748B] mb-2 uppercase tracking-wider">
                {activeItem.slide_title}
              </h5>
              <div className="text-xs sm:text-sm text-[#1E293B] whitespace-pre-line leading-relaxed bg-[#F8FAFC] p-3.5 rounded-lg border border-[#E2E8F0]">
                {activeItem.slide_content}
              </div>
            </div>
            <p className="text-[11px] text-[#64748B] mt-3 italic">
              Exact text extracted from the presentation PDF.
            </p>
          </div>

          {/* Column 2: Lecturer's Spoken Explanation */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#F1F5F9]">
              <div className="flex items-center gap-2">
                <Mic className="w-4 h-4 text-[#20B8A6]" />
                <h4 className="text-sm font-bold text-[#172B4D]">Lecturer&apos;s Explanation</h4>
              </div>
              {activeItem.has_additional_spoken_detail ? (
                <Badge variant="teal">Verbal Extra</Badge>
              ) : (
                <Badge variant="gray">No audio match</Badge>
              )}
            </div>
            <div className="flex-1">
              <h5 className="text-xs font-bold text-[#64748B] mb-2 uppercase tracking-wider">
                Spoken During Lecture
              </h5>
              <div className="text-xs sm:text-sm text-[#1E293B] whitespace-pre-line leading-relaxed bg-[#E8FAF8]/40 p-3.5 rounded-lg border border-[#B8F0E8]">
                {activeItem.spoken_explanation}
              </div>
            </div>
            <p className="text-[11px] text-[#64748B] mt-3 italic">
              Verbal insights, examples, and definitions spoken in the recording.
            </p>
          </div>

          {/* Column 3: Combined Study Notes */}
          <div className="bg-white rounded-xl border border-[#20B8A6] p-5 shadow-sm flex flex-col bg-gradient-to-b from-white to-[#F7FDFC]">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#B8F0E8]">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#20B8A6]" />
                <h4 className="text-sm font-bold text-[#172B4D]">Combined Study Notes</h4>
              </div>
              <Badge variant="success">Synthesized</Badge>
            </div>
            <div className="flex-1 text-xs sm:text-sm text-[#1E293B] whitespace-pre-line leading-relaxed bg-white p-3.5 rounded-lg border border-[#E2E8F0] shadow-2xs">
              {activeItem.combined_notes}
            </div>
            <p className="text-[11px] text-[#159C8C] mt-3 font-medium">
              &check; Unified revision material ready for examination prep.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
