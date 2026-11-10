import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Search, Download, Star, ExternalLink, Sparkles, Filter } from 'lucide-react';
import { Note, NoteType } from '../../types';
import { api } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Card } from '../../components/common/Card';
import { Loader } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';

export const NotesHubPage: React.FC = () => {
  const navigate = useNavigate();
  const [notes, setNotes] = useState<Note[]>([]);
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
    const matchesSearch =
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content_markdown.toLowerCase().includes(search.toLowerCase());
    const matchesType = selectedType === 'all' || n.note_type === selectedType;
    const matchesFav = !onlyFavorites || n.is_favorite;
    return matchesSearch && matchesType && matchesFav;
  });

  const getTypeBadge = (t: string) => {
    switch (t) {
      case 'quick_summary': return <Badge variant="teal">Summary</Badge>;
      case 'short_notes': return <Badge variant="navy">Short Notes</Badge>;
      case 'detailed_notes': return <Badge variant="success">Detailed</Badge>;
      case 'topic_wise': return <Badge variant="warning">Topic-Wise</Badge>;
      case 'revision_notes': return <Badge variant="error">Revision</Badge>;
      default: return <Badge variant="gray">Notes</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] tracking-tight">
            Study Materials & Notes Hub
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Access, review, and export all AI-generated lecture summaries, short notes, and revision guides
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => navigate('/lectures')}
          leftIcon={<Sparkles className="w-4 h-4" />}
        >
          Generate from Lectures
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search within generated notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B]"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="text-xs p-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B] cursor-pointer"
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
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
              onlyFavorites
                ? 'bg-amber-50 border-amber-300 text-amber-700'
                : 'bg-[#F7F9FC] border-[#E2E8F0] text-[#64748B] hover:text-[#172B4D]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            <span>Favorites</span>
          </button>
        </div>
      </div>

      {/* Notes Grid */}
      {isLoading ? (
        <Loader label="Loading all study notes..." />
      ) : filteredNotes.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-8 h-8" />}
          title="No study notes found"
          description={
            notes.length === 0
              ? 'Study notes generated from your lecture recordings and slides will appear here.'
              : 'No notes matched your search filters.'
          }
          actionLabel={notes.length === 0 ? 'Go to My Lectures' : 'Clear Filters'}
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredNotes.map((note) => (
            <Card
              key={note.id}
              hoverable
              className="flex flex-col justify-between group cursor-pointer"
              onClick={() => navigate(`/lectures/${note.lecture_id}`)}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  {getTypeBadge(note.note_type)}
                  {note.is_favorite && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                </div>

                <h3 className="text-base font-bold text-[#172B4D] group-hover:text-[#20B8A6] transition-colors line-clamp-2 leading-snug mb-2">
                  {note.title}
                </h3>

                <p className="text-xs text-[#64748B] line-clamp-3 leading-relaxed mb-4">
                  {note.content_markdown.replace(/[#*`_]/g, '')}
                </p>
              </div>

              <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
                <span className="text-[11px] text-[#94A3B8]">
                  {new Date(note.created_at).toLocaleDateString()}
                </span>

                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => handleExportPdf(note.id, note.title)}
                    className="p-1.5 text-[#64748B] hover:text-[#20B8A6] hover:bg-[#F1F5F9] rounded-md transition-colors cursor-pointer"
                    title="Export as PDF"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => navigate(`/lectures/${note.lecture_id}`)}
                    className="p-1.5 text-[#64748B] hover:text-[#172B4D] hover:bg-[#F1F5F9] rounded-md transition-colors cursor-pointer"
                    title="Open in Lecture Workspace"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
