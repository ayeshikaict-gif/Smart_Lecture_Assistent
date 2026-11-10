import React, { useState } from 'react';
import { Download, Edit3, Check, X, Star, FileDown, Sparkles } from 'lucide-react';
import { Note } from '../../types';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { api } from '../../services/api';

interface NoteViewerProps {
  note: Note;
  onNoteUpdated?: (updated: Note) => void;
  onNoteDeleted?: (id: number) => void;
}

export const NoteViewer: React.FC<NoteViewerProps> = ({
  note,
  onNoteUpdated,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [markdown, setMarkdown] = useState(note.content_markdown);
  const [isFavorite, setIsFavorite] = useState(note.is_favorite);
  const [isSaving, setIsSaving] = useState(false);

  const getTypeLabel = (t: string) => {
    switch (t) {
      case 'quick_summary': return 'Quick Summary';
      case 'short_notes': return 'Short Notes';
      case 'detailed_notes': return 'Detailed Notes';
      case 'topic_wise': return 'Topic-Wise Notes';
      case 'revision_notes': return 'Revision Notes';
      default: return 'Study Notes';
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const updated = await api.put<Note>(`/notes/${note.id}`, {
        title: title.trim(),
        content_markdown: markdown,
        is_favorite: isFavorite,
      });
      setIsEditing(false);
      if (onNoteUpdated) onNoteUpdated(updated);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleFavorite = async () => {
    const nextVal = !isFavorite;
    setIsFavorite(nextVal);
    try {
      const updated = await api.put<Note>(`/notes/${note.id}`, { is_favorite: nextVal });
      if (onNoteUpdated) onNoteUpdated(updated);
    } catch {
      setIsFavorite(!nextVal);
    }
  };

  const handleExportPdf = async () => {
    try {
      await api.download(`/notes/${note.id}/export/pdf`, `${note.title.replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportMarkdown = async () => {
    try {
      await api.download(`/notes/${note.id}/export/markdown`, `${note.title.replace(/\s+/g, '_')}.md`);
    } catch (err) {
      console.error(err);
    }
  };

  // Basic markdown rendering to clean HTML elements
  const renderSimpleMarkdown = (md: string) => {
    return md.split('\n').map((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('# ')) {
        return <h1 key={idx} className="text-xl font-bold text-[#172B4D] mt-4 mb-2">{trimmed.slice(2)}</h1>;
      }
      if (trimmed.startsWith('## ')) {
        return <h2 key={idx} className="text-lg font-bold text-[#172B4D] mt-3 mb-2">{trimmed.slice(3)}</h2>;
      }
      if (trimmed.startsWith('### ')) {
        return <h3 key={idx} className="text-base font-bold text-[#20B8A6] mt-3 mb-1">{trimmed.slice(4)}</h3>;
      }
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return (
          <li key={idx} className="ml-4 list-disc text-xs sm:text-sm text-[#334155] mb-1">
            {trimmed.slice(2)}
          </li>
        );
      }
      if (trimmed.startsWith('> ')) {
        return (
          <blockquote key={idx} className="border-l-3 border-[#20B8A6] pl-3 py-1 bg-[#E8FAF8]/40 my-2 text-xs italic text-[#172B4D]">
            {trimmed.slice(2)}
          </blockquote>
        );
      }
      if (!trimmed) {
        return <div key={idx} className="h-2" />;
      }
      return <p key={idx} className="text-xs sm:text-sm text-[#334155] leading-relaxed mb-1.5">{trimmed}</p>;
    });
  };

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      {/* Header bar */}
      <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC]">
        <div className="flex items-center gap-3">
          <Badge variant="teal">{getTypeLabel(note.note_type)}</Badge>
          <button
            onClick={toggleFavorite}
            className={`p-1 rounded-md transition-colors ${
              isFavorite ? 'text-amber-500 fill-amber-500' : 'text-[#94A3B8] hover:text-amber-500'
            }`}
            title={isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
          >
            <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {!isEditing ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
                leftIcon={<Edit3 className="w-3.5 h-3.5" />}
              >
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportMarkdown}
                leftIcon={<FileDown className="w-3.5 h-3.5" />}
              >
                .MD
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleExportPdf}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Export PDF
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(false)}
                disabled={isSaving}
                leftIcon={<X className="w-3.5 h-3.5" />}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSave}
                isLoading={isSaving}
                leftIcon={<Check className="w-3.5 h-3.5" />}
              >
                Save
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Note Content */}
      <div className="p-6">
        {isEditing ? (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Note Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-sm font-semibold p-2.5 border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] focus:border-[#20B8A6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Markdown Content</label>
              <textarea
                value={markdown}
                onChange={(e) => setMarkdown(e.target.value)}
                rows={16}
                className="w-full text-xs font-mono p-3 border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] focus:border-[#20B8A6] leading-relaxed"
              />
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-4 pb-3 border-b border-[#F1F5F9]">
              <h2 className="text-xl font-bold text-[#172B4D]">{note.title}</h2>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Last updated {new Date(note.updated_at).toLocaleDateString()}
              </p>
            </div>
            <div className="prose max-w-none">
              {renderSimpleMarkdown(note.content_markdown)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
