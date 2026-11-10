import React, { useState } from 'react';
import { Search, Download, Edit3, Check, X, Play, FileText, Info } from 'lucide-react';
import { Transcript, TranscriptSegment } from '../../types';
import { Button } from '../common/Button';
import { api } from '../../services/api';

interface TranscriptViewerProps {
  transcript: Transcript | null;
  lectureId: number;
  lectureTitle: string;
  onSeek: (seconds: number) => void;
  onTranscriptUpdated?: () => void;
}

export const TranscriptViewer: React.FC<TranscriptViewerProps> = ({
  transcript,
  lectureId,
  lectureTitle,
  onSeek,
  onTranscriptUpdated,
}) => {
  const [searchFilter, setSearchFilter] = useState('');
  const [editingSegmentId, setEditingSegmentId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!transcript || !transcript.segments || transcript.segments.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-[#E2E8F0] p-10 text-center text-[#64748B]">
        <FileText className="w-10 h-10 mx-auto text-[#CBD5E1] mb-2" />
        <p className="text-sm font-semibold text-[#172B4D]">No Transcript Available</p>
        <p className="text-xs text-[#64748B] mt-1">
          Transcription is either currently processing or has not been initiated for this lecture.
        </p>
      </div>
    );
  }

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleStartEdit = (seg: TranscriptSegment) => {
    setEditingSegmentId(seg.id);
    setEditText(seg.text);
    setStatusMsg(null);
  };

  const handleCancelEdit = () => {
    setEditingSegmentId(null);
    setEditText('');
  };

  const handleSaveSegment = async (segmentId: number) => {
    if (!editText.trim()) return;
    setIsSaving(true);
    try {
      await api.put(`/transcripts/segment/${segmentId}`, { text: editText.trim() });
      setStatusMsg({ type: 'success', text: 'Transcript segment updated successfully.' });
      setEditingSegmentId(null);
      if (onTranscriptUpdated) onTranscriptUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update segment.';
      setStatusMsg({ type: 'error', text: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadTranscript = async () => {
    try {
      await api.download(
        `/transcripts/lecture/${lectureId}/download`,
        `${lectureTitle.replace(/\s+/g, '_')}_Transcript.txt`
      );
    } catch (err) {
      console.error(err);
    }
  };

  const filteredSegments = transcript.segments.filter((seg) =>
    seg.text.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      {/* Top action toolbar */}
      <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#F8FAFC]">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Search in transcript */}
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search transcript text..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] focus:border-[#20B8A6]"
            />
          </div>

          <span className="text-[11px] text-[#64748B] whitespace-nowrap bg-white px-2.5 py-1 rounded-md border border-[#E2E8F0]">
            {transcript.word_count} words
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTranscript}
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            Download Text
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`px-5 py-2 text-xs font-medium border-b flex items-center gap-2 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-red-50 text-red-700 border-red-200'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Segments Transcript Body */}
      <div className="p-4 sm:p-6 divide-y divide-[#F1F5F9] max-h-[600px] overflow-y-auto">
        {filteredSegments.length === 0 ? (
          <p className="text-center text-xs text-[#64748B] py-8">
            No matching transcript segments found for &quot;{searchFilter}&quot;.
          </p>
        ) : (
          filteredSegments.map((seg) => {
            const isEditing = editingSegmentId === seg.id;
            return (
              <div key={seg.id} className="py-3.5 first:pt-0 last:pb-0 group">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    {/* Clickable timestamp pill that seeks audio */}
                    <button
                      onClick={() => onSeek(seg.start_time)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EBF1FA] hover:bg-[#20B8A6] text-[#172B4D] hover:text-white font-mono text-xs font-medium transition-colors cursor-pointer group-hover:border-[#20B8A6]"
                      title="Jump audio to this timestamp"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>{formatTime(seg.start_time)}</span>
                    </button>

                    <span className="text-xs font-semibold text-[#172B4D]">
                      {seg.speaker || 'Lecturer'}
                    </span>

                    {seg.slide_reference && (
                      <span className="text-[11px] font-medium text-[#20B8A6] bg-[#E8FAF8] border border-[#B8F0E8] px-2 py-0.2 rounded-full">
                        Slide {seg.slide_reference}
                      </span>
                    )}
                  </div>

                  {!isEditing && (
                    <button
                      onClick={() => handleStartEdit(seg)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[#64748B] hover:text-[#20B8A6] hover:bg-[#F1F5F9] rounded-md transition-all text-xs flex items-center gap-1 cursor-pointer"
                      title="Edit this segment"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span className="hidden sm:inline">Edit</span>
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-2 space-y-2">
                    <textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={3}
                      className="w-full text-xs sm:text-sm p-3 border border-[#20B8A6] rounded-lg focus:outline-none bg-white text-[#1E293B]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleCancelEdit}
                        disabled={isSaving}
                        leftIcon={<X className="w-3.5 h-3.5" />}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleSaveSegment(seg.id)}
                        isLoading={isSaving}
                        leftIcon={<Check className="w-3.5 h-3.5" />}
                      >
                        Save Correction
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-[#334155] leading-relaxed pl-1">
                    {seg.text}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
