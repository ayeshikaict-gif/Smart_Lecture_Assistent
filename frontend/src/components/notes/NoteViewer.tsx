import React, { useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  Check,
  X,
  Star,
  FileDown,
  Copy,
  Eye,
  Clock,
  BookOpen,
  Trash2,
} from 'lucide-react';
import { Note } from '../../types';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MarkdownRenderer } from '../common/MarkdownRenderer';
import { api } from '../../services/api';

interface NoteViewerProps {
  note: Note;
  onNoteUpdated?: (updated: Note) => void;
  onNoteDeleted?: (id: number) => void;
}

export const NoteViewer: React.FC<NoteViewerProps> = ({
  note,
  onNoteUpdated,
  onNoteDeleted,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<'write' | 'preview'>('write');
  const [title, setTitle] = useState(note.title);
  const [markdown, setMarkdown] = useState(note.content_markdown);
  const [isFavorite, setIsFavorite] = useState(note.is_favorite);
  const [isSaving, setIsSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setTitle(note.title);
    setMarkdown(note.content_markdown);
    setIsFavorite(note.is_favorite);
    setIsEditing(false);
  }, [note.id, note.title, note.content_markdown, note.is_favorite]);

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

  const wordCount = (markdown || '').trim().split(/\s+/).filter(Boolean).length;
  const readTimeMin = Math.max(1, Math.ceil(wordCount / 180));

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
      console.error('Failed to save note:', err);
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

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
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

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${note.title}"?`)) return;
    setIsDeleting(true);
    try {
      await api.delete(`/notes/${note.id}`);
      if (onNoteDeleted) onNoteDeleted(note.id);
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <article className="bg-white rounded-xl border border-[#DDDAD0] overflow-hidden">
      {/* Notebook Utility Bar */}
      <div className="px-6 py-3.5 border-b border-[#EAE7DE] flex flex-wrap items-center justify-between gap-3 bg-[#FAF9F5]">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="sage" size="sm">{getTypeLabel(note.note_type)}</Badge>

          <button
            type="button"
            onClick={toggleFavorite}
            className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
              isFavorite
                ? 'bg-[#FBF4EB] border-[#D6A875] text-[#8A5E2E]'
                : 'bg-white border-[#DDDAD0] text-[#8B9792] hover:text-[#8A5E2E]'
            }`}
            title={isFavorite ? 'Remove favorite' : 'Bookmark note'}
            aria-label={isFavorite ? 'Remove favorite' : 'Bookmark note'}
          >
            <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>

          <div className="hidden sm:flex items-center gap-3 text-xs text-[#66746F] pl-2 border-l border-[#DDDAD0]">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#4A6856]" />
              {readTimeMin} min read
            </span>
            <span className="inline-flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5 text-[#66746F]" />
              {wordCount} words
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isEditing ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopy}
                leftIcon={copied ? <Check className="w-3.5 h-3.5 text-[#2B5D42]" /> : <Copy className="w-3.5 h-3.5" />}
              >
                {copied ? 'Copied' : 'Copy'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsEditing(true);
                  setActiveTab('write');
                }}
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
              {onNoteDeleted && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="p-1.5 rounded-lg text-[#8B9792] hover:text-[#A63A3A] hover:bg-[#F9EAEA] transition-colors cursor-pointer"
                  title="Delete note"
                  aria-label="Delete note"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTitle(note.title);
                  setMarkdown(note.content_markdown);
                  setIsEditing(false);
                }}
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
                Save Notebook
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Paper Reading / Editing Area */}
      <div className="px-6 py-8 sm:px-10 sm:py-10">
        {isEditing ? (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
                Notebook Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-base font-heading font-bold px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
              />
            </div>

            <div className="flex items-center justify-between border-b border-[#EAE7DE] pb-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('write')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'write'
                      ? 'bg-[#192D35] text-white'
                      : 'text-[#66746F] hover:text-[#192D35]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Write Markdown
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'preview'
                      ? 'bg-[#192D35] text-white'
                      : 'text-[#66746F] hover:text-[#192D35]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Notebook Preview
                </button>
              </div>
              <span className="text-[11px] text-[#66746F] hidden sm:inline">
                Markdown headings, lists, blockquotes &amp; tables supported
              </span>
            </div>

            {activeTab === 'write' ? (
              <textarea
                value={markdown}
                onChange={(e) => setMarkdown(e.target.value)}
                rows={18}
                className="w-full text-xs sm:text-sm font-mono p-4 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35] leading-relaxed"
              />
            ) : (
              <div className="p-6 border border-[#EAE7DE] rounded-lg bg-white min-h-[380px]">
                <MarkdownRenderer content={markdown} notebook />
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto reading-column">
            <header className="pb-6 mb-7 border-b border-[#EAE7DE]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4A6856] mb-2">
                {getTypeLabel(note.note_type)}
              </p>
              <h2 className="font-heading text-2xl sm:text-[26px] font-bold text-[#192D35] tracking-tight leading-snug">
                {note.title}
              </h2>
              <p className="text-xs text-[#66746F] mt-2">
                Synthesized from lecture transcript &amp; slides &middot; Updated{' '}
                {new Date(note.updated_at).toLocaleDateString(undefined, {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </p>
            </header>

            <MarkdownRenderer content={note.content_markdown} notebook />
          </div>
        )}
      </div>
    </article>
  );
};
