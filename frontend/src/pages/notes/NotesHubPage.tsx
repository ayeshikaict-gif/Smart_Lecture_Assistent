import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Search, Download, Star, ExternalLink, Sparkles, Clock } from 'lucide-react';
import { Note } from '../../types';
import { api } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { SkeletonBlock } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';

export const NotesHubPage: React.FC = () => {
  const navigate = useNavigate();
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  useEffect(() => {
    const fetchNotes = async () => {
      setIsLoading(true);
      try {
        const data = await api.get<Note[]>('/notes/all');
        setNotes(data);
        if (data.length > 0) setSelectedNote(data[0]);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchNotes();
  }, []);

  const handleExportPdf = async (noteId: number, title: string) => {
    try {
      await api.download(`/notes/${noteId}/export/pdf`, `${title.replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error(err);
    }
  };

  const filteredNotes = notes.filter((n) => {
    const q = search.toLowerCase();
    const matchesSearch =
      n.title.toLowerCase().includes(q) || n.content_markdown.toLowerCase().includes(q);
    const matchesType = selectedType === 'all' || n.note_type === selectedType;
    const matchesFav = !onlyFavorites || n.is_favorite;
    return matchesSearch && matchesType && matchesFav;
  });

  const activeNote =
    selectedNote && filteredNotes.some((n) => n.id === selectedNote.id)
      ? selectedNote
      : filteredNotes[0] || null;

  const getTypeLabel = (t: string) => {
    switch (t) {
      case 'quick_summary': return 'Quick Summary';
      case 'short_notes': return 'Short Notes';
      case 'detailed_notes': return 'Detailed Notes';
      case 'topic_wise': return 'Topic-Wise';
      case 'revision_notes': return 'Revision Guide';
      default: return 'Study Notes';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DDDAD0]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#66746F]">
            Digital Academic Notebook
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#192D35] tracking-tight mt-1">
            AI Study Notes
          </h1>
          <p className="text-sm text-[#66746F] mt-1">
            Browse, read, and export structured study notes generated across all your lectures.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => navigate('/lectures')}
          leftIcon={<Sparkles className="w-4 h-4" />}
        >
          Generate From Lecture
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#66746F]" />
          <input
            type="text"
            placeholder="Search across all study notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DDDAD0] rounded-lg focus:outline-none focus:border-[#192D35] text-[#192D35]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            aria-label="Filter by note type"
            className="text-xs font-medium px-3 py-2 bg-white border border-[#DDDAD0] rounded-lg focus:outline-none focus:border-[#192D35] text-[#192D35] cursor-pointer"
          >
            <option value="all">All Note Types</option>
            <option value="quick_summary">Quick Summaries</option>
            <option value="short_notes">Short Notes</option>
            <option value="detailed_notes">Detailed Notes</option>
            <option value="topic_wise">Topic-Wise Notes</option>
            <option value="revision_notes">Revision Guides</option>
          </select>

          <button
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              onlyFavorites
                ? 'bg-[#FBF4EB] border-[#D6A875] text-[#8A5E2E]'
                : 'bg-white border-[#DDDAD0] text-[#66746F] hover:text-[#192D35]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            <span>Favorites</span>
          </button>
        </div>
      </div>

      {/* Notebook Split Layout: Index Column + Comfortable Reading Sheet */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SkeletonBlock className="lg:col-span-4 h-96 rounded-xl" />
          <SkeletonBlock className="lg:col-span-8 h-96 rounded-xl" />
        </div>
      ) : filteredNotes.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="No study notes found"
          description={
            notes.length === 0
              ? 'Study notes generated from your lecture recordings and slides will appear here.'
              : 'No notes matched your search or filter settings.'
          }
          actionLabel={notes.length === 0 ? 'Go to My Lectures' : 'Reset Filters'}
          onAction={() => {
            if (notes.length === 0) navigate('/lectures');
            else {
              setSearch('');
              setSelectedType('all');
              setOnlyFavorites(false);
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Index List */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-[#DDDAD0] divide-y divide-[#EAE7DE] max-h-[680px] overflow-y-auto">
            {filteredNotes.map((note) => {
              const isSelected = activeNote?.id === note.id;
              return (
                <button
                  key={note.id}
                  onClick={() => setSelectedNote(note)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer block ${
                    isSelected
                      ? 'bg-[#EEF3F1] border-l-3 border-l-[#192D35]'
                      : 'hover:bg-[#FAF9F5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-semibold text-[#4A6856] uppercase tracking-wide">
                      {getTypeLabel(note.note_type)}
                    </span>
                    {note.is_favorite && (
                      <Star className="w-3.5 h-3.5 text-[#D6A875] fill-[#D6A875]" />
                    )}
                  </div>
                  <h3 className="font-heading text-sm font-bold text-[#192D35] line-clamp-2 leading-snug">
                    {note.title}
                  </h3>
                  <p className="text-[11px] text-[#66746F] mt-1.5">
                    {new Date(note.updated_at || note.created_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Paper Reading Column */}
          {activeNote && (
            <article className="lg:col-span-8 bg-white rounded-xl border border-[#DDDAD0] overflow-hidden">
              <div className="px-6 py-4 bg-[#FAF9F5] border-b border-[#EAE7DE] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Badge variant="sage" size="sm">{getTypeLabel(activeNote.note_type)}</Badge>
                  <span className="text-xs text-[#66746F] inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {Math.max(1, Math.ceil((activeNote.content_markdown || '').split(/\s+/).length / 180))} min read
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExportPdf(activeNote.id, activeNote.title)}
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                  >
                    Export PDF
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate(`/lectures/${activeNote.lecture_id}?tab=notes`)}
                    leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                  >
                    Open in Lecture
                  </Button>
                </div>
              </div>

              <div className="p-6 sm:p-9 max-h-[620px] overflow-y-auto">
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#192D35] tracking-tight mb-2">
                  {activeNote.title}
                </h2>
                <p className="text-xs text-[#66746F] pb-5 mb-6 border-b border-[#EAE7DE]">
                  Last updated {new Date(activeNote.updated_at).toLocaleDateString()}
                </p>
                <MarkdownRenderer content={activeNote.content_markdown} notebook />
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
};
