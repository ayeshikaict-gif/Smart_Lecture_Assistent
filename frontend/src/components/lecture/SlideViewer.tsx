import React, { useState } from 'react';
import { Presentation, ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react';

interface SlidePage {
  page: number;
  title: string;
  text: string;
  bullet_points: string[];
}

interface SlideViewerProps {
  slidesJson?: string;
  pdfUrl?: string;
  filename?: string;
  pageCount?: number;
}

export const SlideViewer: React.FC<SlideViewerProps> = ({
  slidesJson,
  pdfUrl,
  filename,
  pageCount = 0,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);

  let pages: SlidePage[] = [];
  if (slidesJson) {
    try {
      pages = JSON.parse(slidesJson);
    } catch {
      pages = [];
    }
  }

  const total = pages.length || pageCount;
  const currentSlide = pages[currentIdx];

  if (!filename && pages.length === 0) {
    return (
      <div className="bg-[#FAF9F5] rounded-xl border border-dashed border-[#C9C6BC] p-10 text-center flex flex-col items-center justify-center min-h-[260px]">
        <Presentation className="w-8 h-8 text-[#8B9792] mb-2.5" />
        <p className="font-heading text-sm font-bold text-[#192D35]">No Slide Deck Attached</p>
        <p className="text-xs text-[#66746F] mt-1 max-w-xs leading-relaxed">
          Upload a PDF slide deck alongside your recording to browse slides here and unlock Slide vs. Speech comparison.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-[#DDDAD0] overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[#EAE7DE] flex items-center justify-between gap-3 bg-[#FAF9F5]">
        <div className="flex items-center gap-2 min-w-0">
          <Presentation className="w-4 h-4 text-[#8A5E2E] shrink-0" />
          <span className="text-xs font-semibold text-[#192D35] truncate">
            {filename || 'Lecture Slides'}
          </span>
          <span className="text-[11px] text-[#66746F] shrink-0">
            ({total} {total === 1 ? 'slide' : 'slides'})
          </span>
        </div>

        {pdfUrl && (
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            download={filename}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#192D35] hover:text-[#4A6856] transition-colors shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </a>
        )}
      </div>

      {/* Slide Content Sheet */}
      <div className="p-6 min-h-[260px] bg-white flex-1 flex flex-col justify-between">
        {currentSlide ? (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A5E2E] mb-2">
              Slide {currentSlide.page} of {total}
            </p>
            <h3 className="font-heading text-lg font-bold text-[#192D35] mb-4 leading-snug">
              {currentSlide.title}
            </h3>

            {currentSlide.bullet_points && currentSlide.bullet_points.length > 0 ? (
              <ul className="space-y-2.5 text-sm text-[#26383E]">
                {currentSlide.bullet_points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#A9BDAE] mt-2 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#66746F] whitespace-pre-wrap leading-relaxed">
                {currentSlide.text || 'Slide contains visual or diagrammatic content.'}
              </p>
            )}
          </div>
        ) : (
          <div className="text-center py-8 text-[#66746F]">
            <FileText className="w-7 h-7 mx-auto text-[#8B9792] mb-2" />
            <p className="text-xs">Preview available in the downloadable PDF file.</p>
          </div>
        )}

        {pages.length > 1 && (
          <div className="flex items-center justify-between pt-4 mt-6 border-t border-[#EAE7DE]">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[#192D35] bg-[#FAF9F5] border border-[#DDDAD0] hover:bg-[#EEF3F1] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <span className="text-xs font-mono text-[#66746F]">
              {currentIdx + 1} / {pages.length}
            </span>
            <button
              type="button"
              disabled={currentIdx >= pages.length - 1}
              onClick={() => setCurrentIdx((p) => Math.min(pages.length - 1, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[#192D35] bg-[#FAF9F5] border border-[#DDDAD0] hover:bg-[#EEF3F1] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
