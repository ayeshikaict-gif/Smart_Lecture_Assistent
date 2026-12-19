import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Upload,
  Search,
  LayoutGrid,
  List as ListIcon,
  Headphones,
  Presentation,
  Trash2,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Lecture } from '../../types';
import { api } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { SkeletonBlock } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

type ViewMode = 'list' | 'grid';
type SortOption = 'updated_desc' | 'created_desc' | 'title_asc' | 'duration_desc';

export const LecturesListPage: React.FC = () => {
  const navigate = useNavigate();
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters, search, sorting, view mode
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated_desc');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Delete modal
  const [lectureToDelete, setLectureToDelete] = useState<Lecture | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchLectures = async () => {
    setIsLoading(true);
    try {
      const data = await api.get<Lecture[]>('/lectures');
      setLectures(data);
    } catch (err) {
      console.error('Failed to load lectures:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLectures();
  }, []);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    lectures.forEach((l) => {
      if (l.subject?.trim()) set.add(l.subject.trim());
    });
    return Array.from(set).sort();
  }, [lectures]);

  const filteredLectures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = lectures.filter((l) => {
      const matchesSearch =
        !q ||
        l.title.toLowerCase().includes(q) ||
        l.subject.toLowerCase().includes(q) ||
        (l.lecturer_name && l.lecturer_name.toLowerCase().includes(q)) ||
        (l.description && l.description.toLowerCase().includes(q));
      const matchesSubject = selectedSubject === 'all' || l.subject.trim() === selectedSubject;
      const matchesStatus =
        selectedStatus === 'all' ||
        (selectedStatus === 'completed' && l.status === 'completed') ||
        (selectedStatus === 'processing' && l.status !== 'completed' && l.status !== 'failed') ||
        (selectedStatus === 'failed' && l.status === 'failed');
      return matchesSearch && matchesSubject && matchesStatus;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'title_asc') return a.title.localeCompare(b.title);
      if (sortBy === 'duration_desc') {
        return (b.audio_duration_seconds || 0) - (a.audio_duration_seconds || 0);
      }
      if (sortBy === 'created_desc') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      return new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime();
    });
  }, [lectures, searchQuery, selectedSubject, selectedStatus, sortBy]);

  const handleDeleteConfirm = async () => {
    if (!lectureToDelete) return;
    setIsDeleting(true);
    try {
      await api.delete(`/lectures/${lectureToDelete.id}`);
      setLectures((prev) => prev.filter((l) => l.id !== lectureToDelete.id));
      setLectureToDelete(null);
    } catch (err) {
      console.error('Failed to delete lecture:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const formatDuration = (secs?: number) => {
    if (!secs) return '—';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.floor(secs % 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const renderStatus = (lec: Lecture) => {
    if (lec.status === 'completed') {
      return (
        <Badge variant="success" size="sm">
          <CheckCircle2 className="w-3 h-3" />
          Ready
        </Badge>
      );
    }
    if (lec.status === 'failed') {
      return (
        <Badge variant="error" size="sm">
          <AlertCircle className="w-3 h-3" />
          Failed
        </Badge>
      );
    }
    return (
      <Badge variant="amber" size="sm">
        <Loader2 className="w-3 h-3 animate-spin" />
        {lec.progress}%
      </Badge>
    );
  };

  const hasActiveFilters = searchQuery.trim() !== '' || selectedSubject !== 'all' || selectedStatus !== 'all';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DDDAD0]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#66746F]">
            Lecture Library
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#192D35] tracking-tight mt-1">
            My Lectures
          </h1>
          <p className="text-sm text-[#66746F] mt-1">
            {lectures.length} recorded {lectures.length === 1 ? 'lecture' : 'lectures'} across{' '}
            {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'}.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => navigate('/upload')}
          leftIcon={<Upload className="w-4 h-4" />}
        >
          Upload Lecture
        </Button>
      </div>

      {/* Controls Toolbar: Search, Sort, Status, View Toggle */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#66746F]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by title, subject, or lecturer..."
              aria-label="Filter lectures"
              className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-[#DDDAD0] rounded-lg text-[#192D35] placeholder:text-[#8B9792] focus:outline-none focus:border-[#192D35]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#66746F] hover:text-[#192D35] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right Controls: Status + Sort + View Mode */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 bg-white border border-[#DDDAD0] rounded-lg px-2.5 py-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#66746F]" />
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                aria-label="Filter by status"
                className="text-xs font-medium text-[#192D35] bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="completed">Ready</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort lectures"
              className="text-xs font-medium text-[#192D35] bg-white border border-[#DDDAD0] rounded-lg px-3 py-2 focus:outline-none focus:border-[#192D35] cursor-pointer"
            >
              <option value="updated_desc">Recently Updated</option>
              <option value="created_desc">Newest Uploaded</option>
              <option value="title_asc">Title (A–Z)</option>
              <option value="duration_desc">Longest Duration</option>
            </select>

            {/* Grid / List View Switcher */}
            <div
              className="inline-flex items-center bg-white border border-[#DDDAD0] rounded-lg p-0.5"
              role="group"
              aria-label="Layout view"
            >
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#192D35] text-white'
                    : 'text-[#66746F] hover:text-[#192D35]'
                }`}
                title="List view"
                aria-label="List view"
              >
                <ListIcon className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#192D35] text-white'
                    : 'text-[#66746F] hover:text-[#192D35]'
                }`}
                title="Grid view"
                aria-label="Grid view"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Subject Filter Strip */}
        {subjects.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setSelectedSubject('all')}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                selectedSubject === 'all'
                  ? 'bg-[#192D35] text-white border-[#192D35]'
                  : 'bg-white text-[#66746F] border-[#DDDAD0] hover:border-[#A9BDAE] hover:text-[#192D35]'
              }`}
            >
              All Subjects ({lectures.length})
            </button>
            {subjects.map((sub) => (
              <button
                key={sub}
                onClick={() => setSelectedSubject(sub)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                  selectedSubject === sub
                    ? 'bg-[#DCE6E2] text-[#192D35] border-[#A9BDAE] font-semibold'
                    : 'bg-white text-[#66746F] border-[#DDDAD0] hover:border-[#A9BDAE] hover:text-[#192D35]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Library Content */}
      {isLoading ? (
        <div className="space-y-3">
          <SkeletonBlock className="h-20 w-full rounded-xl" />
          <SkeletonBlock className="h-20 w-full rounded-xl" />
          <SkeletonBlock className="h-20 w-full rounded-xl" />
        </div>
      ) : filteredLectures.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title={hasActiveFilters ? 'No matching lectures found' : 'Your lecture library is empty'}
          description={
            hasActiveFilters
              ? 'Try adjusting your search keywords, subject tag, or status filter.'
              : 'Upload a recorded lecture audio file and optional PDF slides to begin.'
          }
          actionLabel={hasActiveFilters ? 'Reset Filters' : 'Upload First Lecture'}
          onAction={() => {
            if (hasActiveFilters) {
              setSearchQuery('');
              setSelectedSubject('all');
              setSelectedStatus('all');
            } else {
              navigate('/upload');
            }
          }}
        />
      ) : viewMode === 'list' ? (
        /* Editorial List View */
        <div className="bg-white rounded-xl border border-[#DDDAD0] overflow-hidden">
          <div className="hidden md:grid grid-cols-12 gap-4 px-5 py-2.5 bg-[#FAF9F5] border-b border-[#E8E5DC] text-[11px] font-semibold uppercase tracking-wider text-[#66746F]">
            <div className="col-span-5">Lecture &amp; Subject</div>
            <div className="col-span-2">Media</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-2">Last Updated</div>
            <div className="col-span-1 text-right">Actions</div>
          </div>

          <div className="divide-y divide-[#EAE7DE]">
            {filteredLectures.map((lecture) => (
              <div
                key={lecture.id}
                onClick={() => navigate(`/lectures/${lecture.id}`)}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 px-5 py-4 items-center hover:bg-[#FAF9F5] transition-colors cursor-pointer group"
              >
                {/* Title & Subject */}
                <div className="md:col-span-5 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[11px] font-semibold text-[#4A6856] uppercase tracking-wide truncate">
                      {lecture.subject}
                    </span>
                    {lecture.lecturer_name && (
                      <span className="text-[11px] text-[#66746F] truncate">
                        &middot; {lecture.lecturer_name}
                      </span>
                    )}
                  </div>
                  <h3 className="font-heading text-sm font-bold text-[#192D35] truncate group-hover:underline decoration-[#A9BDAE] underline-offset-2">
                    {lecture.title}
                  </h3>
                  {lecture.description && (
                    <p className="text-xs text-[#66746F] truncate mt-0.5">{lecture.description}</p>
                  )}
                </div>

                {/* Audio + Slides */}
                <div className="md:col-span-2 flex flex-wrap items-center gap-3 text-xs text-[#66746F]">
                  <span className="inline-flex items-center gap-1" title="Audio duration">
                    <Headphones className="w-3.5 h-3.5 text-[#192D35]" />
                    <span>{formatDuration(lecture.audio_duration_seconds)}</span>
                  </span>
                  {lecture.slide_page_count > 0 && (
                    <span className="inline-flex items-center gap-1" title="Slides attached">
                      <Presentation className="w-3.5 h-3.5 text-[#8A5E2E]" />
                      <span>{lecture.slide_page_count}p</span>
                    </span>
                  )}
                </div>

                {/* Processing Status */}
                <div className="md:col-span-2">{renderStatus(lecture)}</div>

                {/* Last Accessed / Updated */}
                <div className="md:col-span-2 text-xs text-[#66746F] flex items-center gap-1.5">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>
                    {new Date(lecture.updated_at || lecture.created_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                {/* Actions */}
                <div
                  className="md:col-span-1 flex items-center justify-end gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => navigate(`/lectures/${lecture.id}`)}
                    className="p-1.5 rounded-lg text-[#66746F] hover:text-[#192D35] hover:bg-[#DCE6E2]/60 transition-colors cursor-pointer"
                    title="Open lecture workspace"
                    aria-label={`Open ${lecture.title}`}
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setLectureToDelete(lecture)}
                    className="p-1.5 rounded-lg text-[#8B9792] hover:text-[#A63A3A] hover:bg-[#F9EAEA] transition-colors cursor-pointer"
                    title="Delete lecture"
                    aria-label={`Delete ${lecture.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Editorial Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredLectures.map((lecture) => (
            <article
              key={lecture.id}
              onClick={() => navigate(`/lectures/${lecture.id}`)}
              className="bg-white rounded-xl border border-[#DDDAD0] hover:border-[#A9BDAE] p-5 flex flex-col justify-between transition-colors cursor-pointer group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#4A6856] bg-[#EEF3F1] border border-[#D5E1DC] px-2.5 py-0.5 rounded-md truncate max-w-[170px]">
                    {lecture.subject}
                  </span>
                  {renderStatus(lecture)}
                </div>

                <h3 className="font-heading text-base font-bold text-[#192D35] leading-snug line-clamp-2 group-hover:underline decoration-[#A9BDAE] underline-offset-2 mb-2">
                  {lecture.title}
                </h3>

                {lecture.description && (
                  <p className="text-xs text-[#66746F] line-clamp-2 leading-relaxed mb-4">
                    {lecture.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#66746F] mb-5">
                  <span className="inline-flex items-center gap-1.5 bg-[#FAF9F5] border border-[#EAE7DE] px-2.5 py-1 rounded-md">
                    <Headphones className="w-3.5 h-3.5 text-[#192D35]" />
                    <span>{formatDuration(lecture.audio_duration_seconds)}</span>
                  </span>
                  {lecture.slide_page_count > 0 && (
                    <span className="inline-flex items-center gap-1.5 bg-[#FBF4EB] border border-[#E7CFAF] text-[#8A5E2E] px-2.5 py-1 rounded-md">
                      <Presentation className="w-3.5 h-3.5" />
                      <span>{lecture.slide_page_count} slides</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3.5 border-t border-[#EAE7DE] flex items-center justify-between">
                <span className="text-[11px] text-[#66746F] truncate max-w-[150px]">
                  {lecture.lecturer_name ||
                    new Date(lecture.updated_at || lecture.created_at).toLocaleDateString()}
                </span>

                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => navigate(`/lectures/${lecture.id}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#192D35] hover:bg-[#DCE6E2]/60 rounded-md transition-colors cursor-pointer"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setLectureToDelete(lecture)}
                    className="p-1.5 text-[#8B9792] hover:text-[#A63A3A] hover:bg-[#F9EAEA] rounded-md transition-colors cursor-pointer"
                    title="Delete lecture"
                    aria-label={`Delete ${lecture.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={!!lectureToDelete}
        onClose={() => setLectureToDelete(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Lecture"
        message={`Are you sure you want to permanently delete "${lectureToDelete?.title}" along with its audio recording, transcript, notes, and practice questions?`}
        confirmText="Delete Permanently"
        isDangerous
        isLoading={isDeleting}
      />
    </div>
  );
};
