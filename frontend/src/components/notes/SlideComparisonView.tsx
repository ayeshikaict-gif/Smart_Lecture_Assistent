import React, { useEffect, useState } from 'react';
import { Presentation, Mic, BookOpen, CheckCircle2, Layers } from 'lucide-react';
import { SlideComparison, SlideComparisonItem } from '../../types';
import { Badge } from '../common/Badge';
import { Loader } from '../common/Loader';
import { MarkdownRenderer } from '../common/MarkdownRenderer';
import { api } from '../../services/api';

interface SlideComparisonViewProps {
  lectureId: number;
  onSeekAudio?: (seconds: number) => void;
}

export const SlideComparisonView: React.FC<SlideComparisonViewProps> = ({ lectureId }) => {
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
        setError(err instanceof Error ? err.message : 'Failed to load slide comparison.');
      } finally {
        setIsLoading(false);
      }
    };
    fetchComparison();
  }, [lectureId]);

  if (isLoading) return <Loader label="Aligning presentation slides with spoken lecture audio..." />;

  if (error || !data || data.items.length === 0) {
    return (
      <div className="bg-[#FAF9F5] rounded-xl border border-dashed border-[#C9C6BC] p-12 text-center">
        <Presentation className="w-8 h-8 mx-auto text-[#8B9792] mb-2.5" />
        <p className="font-heading text-sm font-bold text-[#192D35]">Slide Comparison Unavailable</p>
        <p className="text-xs text-[#66746F] mt-1 max-w-md mx-auto">
          {error || 'Ensure both the lecture audio recording and PDF slide deck are uploaded and processed.'}
        </p>
      </div>
    );
  }

  const activeItem: SlideComparisonItem | undefined =
    data.items.find((it) => it.slide_number === selectedSlide) || data.items[0];

  return (
    <div className="space-y-6">
      {/* Contextual Explanation Strip */}
      <div className="bg-[#EEF3F1] border border-[#D2DFDA] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#192D35] text-[#F4F2EA] flex items-center justify-center shrink-0 mt-0.5">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-bold text-[#192D35]">
              Three-Source Academic Synthesis
            </h3>
            <p className="text-xs text-[#66746F] mt-0.5 leading-relaxed max-w-2xl">
              Compare verbatim slide points against the lecturer&apos;s spoken elaborations, then study from the unified combined notes.
            </p>
          </div>
        </div>

        {/* Source Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#66746F] shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#192D35]" />
            Original Slide
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D6A875]" />
            Spoken Addition
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#4A6856]" />
            AI Synthesis
          </span>
        </div>
      </div>

      {/* Slide Navigation Rail */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {data.items.map((item) => {
          const isSelected = selectedSlide === item.slide_number;
          return (
            <button
              key={item.slide_number}
              type="button"
              onClick={() => setSelectedSlide(item.slide_number)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-2 border ${
                isSelected
                  ? 'bg-[#192D35] text-white border-[#192D35]'
                  : 'bg-white text-[#66746F] border-[#DDDAD0] hover:border-[#A9BDAE] hover:text-[#192D35]'
              }`}
            >
              <span>Slide {item.slide_number}</span>
              {item.has_additional_spoken_detail && (
                <span
                  className="w-2 h-2 rounded-full bg-[#D6A875]"
                  title="Additional spoken explanation detected"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* 3-Source Comparison Workspace */}
      {activeItem && (
        <div className="space-y-5">
          {/* Top Pair: Original Sources Side-by-Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Source 1: Original Slide Content */}
            <section className="bg-white rounded-xl border border-[#DDDAD0] overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 bg-[#FAF9F5] border-b border-[#EAE7DE] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Presentation className="w-4 h-4 text-[#192D35]" />
                  <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#192D35]">
                    1. Original Slide Content
                  </h4>
                </div>
                <Badge variant="neutral" size="sm">Slide {activeItem.slide_number}</Badge>
              </div>

              <div className="p-5 flex-1">
                <h5 className="font-heading text-base font-bold text-[#192D35] mb-3">
                  {activeItem.slide_title}
                </h5>
                <div className="text-sm text-[#26383E] whitespace-pre-line leading-relaxed bg-[#FAF9F5] p-4 rounded-lg border border-[#EAE7DE]">
                  {activeItem.slide_content}
                </div>
              </div>

              <div className="px-5 py-2.5 bg-[#FAF9F5] border-t border-[#EAE7DE] text-[11px] text-[#66746F]">
                Verbatim text extracted directly from the uploaded presentation PDF.
              </div>
            </section>

            {/* Source 2: Lecturer's Spoken Explanation */}
            <section className="bg-white rounded-xl border border-[#E7CFAF] overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 bg-[#FBF4EB] border-b border-[#E7CFAF] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mic className="w-4 h-4 text-[#8A5E2E]" />
                  <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#8A5E2E]">
                    2. Lecturer&apos;s Spoken Explanation
                  </h4>
                </div>
                {activeItem.has_additional_spoken_detail ? (
                  <Badge variant="amber" size="sm">Verbal Elaboration</Badge>
                ) : (
                  <Badge variant="neutral" size="sm">No audio match</Badge>
                )}
              </div>

              <div className="p-5 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A5E2E] mb-2">
                  Spoken during recording
                </p>
                <div className="text-sm text-[#192D35] leading-relaxed bg-[#FBF4EB]/45 p-4 rounded-lg border border-[#E7CFAF]/70 border-l-4 border-l-[#D6A875]">
                  <MarkdownRenderer content={activeItem.spoken_explanation} dense />
                </div>
              </div>

              <div className="px-5 py-2.5 bg-[#FBF4EB]/40 border-t border-[#E7CFAF]/60 text-[11px] text-[#8A5E2E]">
                Verbal examples, definitions, and clarifications not written on the slide.
              </div>
            </section>
          </div>

          {/* Prominent Synthesis Panel: Source 3 — Combined Study Notes */}
          <section className="bg-white rounded-xl border-2 border-[#A9BDAE] overflow-hidden">
            <div className="px-6 py-4 bg-[#EEF3F1] border-b border-[#D2DFDA] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-[#192D35]" />
                <div>
                  <h4 className="font-heading text-sm font-bold text-[#192D35]">
                    3. Combined Study Notes &mdash; {activeItem.slide_title}
                  </h4>
                  <p className="text-[11px] text-[#66746F]">
                    AI-synthesized revision explanation unifying slide points with spoken commentary
                  </p>
                </div>
              </div>
              <Badge variant="sage" size="sm">
                <CheckCircle2 className="w-3 h-3" />
                Unified Revision Note
              </Badge>
            </div>

            <div className="p-6 sm:p-8">
              <MarkdownRenderer content={activeItem.combined_notes} notebook />
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
