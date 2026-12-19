import React, { useState } from 'react';
import { Search, Edit3, Check, X, Download, Play, Info, FileText } from 'lucide-react';
import { Transcript, TranscriptSegment } from '../../types';
import { Button } from '../common/Button';
import { api } from '../../services/api';

interface TranscriptViewerProps {
  transcript: Transcript | null;
  lectureId: number;
  lectureTitle: string;
  currentTime?: number;
  onSeek: (seconds: number) => void;
  onTranscriptUpdated: () => void;
}

export const TranscriptViewer: React.FC<TranscriptViewerProps> = ({
  transcript,
  lectureId,
  lectureTitle,
  currentTime = -1,
  onSeek,
  onTranscriptUpdated,
}) => {
  const [searchFilter, setSearchFilter] = useState('');
  const [editingSegmentId, setEditingSegmentId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!transcript) {
    return (
      <div className="bg-[#FAF9F5] rounded-xl border border-dashed border-[#C9C6BC] p-12 text-center">
        <FileText className="w-8 h-8 mx-auto text-[#8B9792] mb-2.5" />
        <p className="font-heading text-sm font-bold text-[#192D35]">No Transcript Available</p>
        <p className="text-xs text-[#66746F] mt-1">
          The transcript will appear automatically once audio processing completes.
        </p>
      </div>
    );
  }

  const formatTime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    if (h > 0) return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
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
      setEditingSegmentId(null);
      setStatusMsg({ type: 'success', text: 'Transcript segment updated.' });
      onTranscriptUpdated();
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update segment.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadTranscript = async () => {
    try {
      await api.download(
        `/transcripts/lecture/${lectureId}/download`,
        `${lectureTitle.replace(/\s+/g, '_')}_transcript.txt`
      );
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  const filteredSegments = transcript.segments.filter((seg) =>
    seg.text.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <div className="bg-white rounded-xl border border-[#DDDAD0] overflow-hidden">
      {/* Toolbar */}
      <div className="px-5 py-3.5 border-b border-[#EAE7DE] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF9F5]">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#66746F]" />
            <input
              type="text"
              placeholder="Search spoken words..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              aria-label="Search transcript"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#DDDAD0] rounded-lg focus:outline-none focus:border-[#192D35] text-[#192D35]"
            />
          </div>
          <span className="text-[11px] font-medium text-[#66746F] whitespace-nowrap">
            {searchFilter
              ? `${filteredSegments.length} matches`
              : `${transcript.word_count} words`}
          </span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleDownloadTranscript}
          leftIcon={<Download className="w-3.5 h-3.5" />}
        >
          Export .TXT
        </Button>
      </div>

      {statusMsg && (
        <div
          className={`px-5 py-2.5 text-xs font-medium border-b flex items-center gap-2 ${
            statusMsg.type === 'success'
              ? 'bg-[#E6EFEA] text-[#2B5D42] border-[#C5DBC8]'
              : 'bg-[#F9EAEA] text-[#9A3434] border-[#E8C5C5]'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Comfortable Reading Transcript Feed */}
      <div className="divide-y divide-[#EAE7DE] max-h-[620px] overflow-y-auto">
        {filteredSegments.length === 0 ? (
          <p className="text-center text-sm text-[#66746F] py-12">
            No transcript segments matched &ldquo;{searchFilter}&rdquo;.
          </p>
        ) : (
          filteredSegments.map((seg) => {
            const isEditing = editingSegmentId === seg.id;
            const isActive =
              currentTime >= 0 && currentTime >= seg.start_time && currentTime < seg.end_time;

            return (
              <div
                key={seg.id}
                className={`px-5 sm:px-6 py-4 transition-colors group ${
                  isActive
                    ? 'bg-[#EEF3F1] border-l-3 border-l-[#192D35]'
                    : 'hover:bg-[#FAF9F5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSeek(seg.start_time)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-mono text-xs font-medium transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-[#192D35] text-white border-[#192D35]'
                          : 'bg-[#FAF9F5] hover:bg-[#192D35] text-[#192D35] hover:text-white border-[#DDDAD0] hover:border-[#192D35]'
                      }`}
                      title="Jump audio to this timestamp"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>{formatTime(seg.start_time)}</span>
                    </button>

                    <span className="text-xs font-semibold text-[#192D35]">
                      {seg.speaker || 'Lecturer'}
                    </span>

                    {seg.slide_reference && (
                      <span className="text-[11px] font-medium text-[#8A5E2E] bg-[#FBF4EB] border border-[#E7CFAF] px-2 py-0.5 rounded">
                        Slide {seg.slide_reference}
                      </span>
                    )}
                  </div>

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(seg)}
                      className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#66746F] hover:text-[#192D35] hover:bg-[#DCE6E2]/60 rounded-md transition-all cursor-pointer"
                      title="Correct transcription text"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-2 space-y-2.5">
                    <textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={3}
                      className="w-full text-sm p-3 border border-[#192D35] rounded-lg focus:outline-none bg-white text-[#192D35] leading-relaxed"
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
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[14.5px] text-[#26383E] leading-[1.75] reading-column">
                    {seg.text}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Transparent Accuracy Note */}
      <div className="px-5 py-2.5 bg-[#FAF9F5] border-t border-[#EAE7DE] text-[11px] text-[#66746F]">
        Automated speech recognition may occasionally mishear domain terminology. Click Edit on any paragraph to refine your notes.
      </div>
    </div>
  );
};
