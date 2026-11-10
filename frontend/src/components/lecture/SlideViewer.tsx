import React, { useState } from 'react';
import { Presentation, ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react';
import { Button } from '../common/Button';

interface SlidePage {
  page: number;
  title: string;
  text: string;
  bullet_points?: string[];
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
  filename = 'lecture_slides.pdf',
  pageCount = 0,
}) => {
  let pages: SlidePage[] = [];
  if (slidesJson) {
    try {
      pages = JSON.parse(slidesJson);
    } catch {
      pages = [];
    }
  }

  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const total = pages.length || pageCount;
  const currentSlide = pages[currentPageIndex];

  if (!slidesJson && !pdfUrl) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-[#E2E8F0] p-8 text-center text-[#64748B]">
        <Presentation className="w-10 h-10 mx-auto text-[#CBD5E1] mb-2" />
        <p className="text-sm font-medium text-[#1E293B]">No Lecture Slides Uploaded</p>
        <p className="text-xs text-[#64748B] mt-1">
          You can still generate full transcripts and notes from the audio recording.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      {/* Header bar */}
      <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
        <div className="flex items-center gap-2">
          <Presentation className="w-4 h-4 text-[#20B8A6]" />
          <span className="text-xs font-semibold text-[#172B4D] truncate max-w-[200px] sm:max-w-xs">
            {filename}
          </span>
          <span className="text-[11px] text-[#64748B] bg-white px-2 py-0.5 rounded-full border border-[#E2E8F0]">
            {total} {total === 1 ? 'Slide' : 'Slides'}
          </span>
        </div>

        {pdfUrl && (
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            download={filename}
            className="inline-flex items-center gap-1.5 text-xs text-[#20B8A6] hover:text-[#159C8C] font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </a>
        )}
      </div>

      {/* Slide Presentation Canvas */}
      <div className="p-6 min-h-[220px] bg-[#F7F9FC] flex flex-col justify-between">
        {currentSlide ? (
          <div>
            <div className="flex items-center justify-between mb-3 border-b border-[#E2E8F0] pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#20B8A6]">
                Slide {currentSlide.page}
              </span>
              <span className="text-xs text-[#64748B]">{currentSlide.title}</span>
            </div>

            <h3 className="text-base font-bold text-[#172B4D] mb-3">
              {currentSlide.title}
            </h3>

            {currentSlide.bullet_points && currentSlide.bullet_points.length > 0 ? (
              <ul className="space-y-2 text-xs sm:text-sm text-[#1E293B]">
                {currentSlide.bullet_points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-[#20B8A6] font-bold">&bull;</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs sm:text-sm text-[#475569] whitespace-pre-wrap leading-relaxed">
                {currentSlide.text || 'Slide contains graphical or diagrammatic content.'}
              </p>
            )}
          </div>
        ) : (
          <div className="text-center py-8 text-[#64748B]">
            <FileText className="w-8 h-8 mx-auto text-[#CBD5E1] mb-2" />
            <p className="text-xs">Slide preview available in original PDF.</p>
          </div>
        )}

        {/* Slide pagination controls */}
        {pages.length > 1 && (
          <div className="flex items-center justify-between mt-6 pt-3 border-t border-[#E2E8F0]">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPageIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentPageIndex === 0}
              leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
            >
              Previous
            </Button>
            <span className="text-xs font-medium text-[#64748B]">
              Slide {currentPageIndex + 1} of {pages.length}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPageIndex((prev) => Math.min(pages.length - 1, prev + 1))}
              disabled={currentPageIndex === pages.length - 1}
              rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
