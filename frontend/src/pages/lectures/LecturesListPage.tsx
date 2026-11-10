import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Search,
  Filter,
  Upload,
  Calendar,
  Clock,
  Trash2,
  ArrowRight,
  Presentation,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { Lecture } from '../../types';
import { api } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Card } from '../../components/common/Card';
import { Loader } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

export const LecturesListPage: React.FC = () => {
  const navigate = useNavigate();
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Delete modal state
  const [lectureToDelete, setLectureToDelete] = useState<Lecture | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchLectures = async () => {
    setIsLoading(true);
    try {
      const data = await api.get<Lecture[]>('/lectures');
      setLectures(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLectures();
  }, []);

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

  // Derive unique subjects for filter dropdown
  const subjects = Array.from(new Set(lectures.map((l) => l.subject).filter(Boolean)));

  const filteredLectures = lectures.filter((lec) => {
    const matchesSearch =
      lec.title.toLowerCase().includes(search.toLowerCase()) ||
      lec.subject.toLowerCase().includes(search.toLowerCase()) ||
      (lec.lecturer_name && lec.lecturer_name.toLowerCase().includes(search.toLowerCase()));

    const matchesSubject = selectedSubject === 'all' || lec.subject === selectedSubject;
    const matchesStatus = selectedStatus === 'all' || lec.status === selectedStatus;

    return matchesSearch && matchesSubject && matchesStatus;
  });

  const getStatusBadge = (status: string, progress: number) => {
    switch (status) {
      case 'completed':
        return <Badge variant="success">Completed</Badge>;
      case 'failed':
        return <Badge variant="error">Failed</Badge>;
      default:
        return <Badge variant="teal">Processing {progress}%</Badge>;
    }
  };

  const formatDuration = (secs?: number) => {
    if (!secs) return 'N/A';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}m ${s}s`;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] tracking-tight">
            My Lectures
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Manage your uploaded university lectures, recordings, and generated study notes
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

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search lectures, subjects, lecturer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B]"
          />
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          {/* Subject Filter */}
          <div className="flex items-center gap-1.5 flex-1 md:flex-initial">
            <span className="text-xs text-[#64748B] font-medium hidden sm:inline">Subject:</span>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="text-xs p-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B] cursor-pointer"
            >
              <option value="all">All Subjects</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 flex-1 md:flex-initial">
            <span className="text-xs text-[#64748B] font-medium hidden sm:inline">Status:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs p-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B] cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="transcribing">Transcribing</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Lectures Grid */}
      {isLoading ? (
        <Loader label="Loading your lectures..." />
      ) : filteredLectures.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-8 h-8" />}
          title={lectures.length === 0 ? 'No lectures uploaded yet' : 'No matching lectures'}
          description={
            lectures.length === 0
              ? 'Upload your first audio recording and presentation slides to begin studying smarter.'
              : 'Try clearing your search query or filters to find lectures.'
          }
          actionLabel={lectures.length === 0 ? 'Upload Lecture' : 'Clear Filters'}
          onAction={() => {
            if (lectures.length === 0) navigate('/upload');
            else {
              setSearch('');
              setSelectedSubject('all');
              setSelectedStatus('all');
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredLectures.map((lecture) => (
            <Card
              key={lecture.id}
              hoverable
              className="flex flex-col justify-between group cursor-pointer"
              onClick={() => navigate(`/lectures/${lecture.id}`)}
            >
              <div>
                {/* Header tag and status */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-bold text-[#20B8A6] bg-[#E8FAF8] border border-[#B8F0E8] px-2.5 py-0.5 rounded-md truncate max-w-[160px]">
                    {lecture.subject}
                  </span>
                  {getStatusBadge(lecture.status, lecture.progress)}
                </div>

                {/* Title */}
                <h3 className="text-base font-bold text-[#172B4D] group-hover:text-[#20B8A6] transition-colors line-clamp-2 leading-snug mb-2">
                  {lecture.title}
                </h3>

                {/* Description snippet */}
                {lecture.description && (
                  <p className="text-xs text-[#64748B] line-clamp-2 mb-4">
                    {lecture.description}
                  </p>
                )}
              </div>

              {/* Metadata details footer */}
              <div className="pt-3 border-t border-[#F1F5F9] mt-3">
                <div className="flex items-center justify-between text-[11px] text-[#64748B] mb-3">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {lecture.lecture_date ? new Date(lecture.lecture_date).toLocaleDateString() : 'N/A'}
                  </span>

                  {lecture.audio_duration_seconds ? (
                    <span className="flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      {formatDuration(lecture.audio_duration_seconds)}
                    </span>
                  ) : null}

                  {lecture.slide_page_count > 0 && (
                    <span className="flex items-center gap-1">
                      <Presentation className="w-3 h-3 text-[#20B8A6]" />
                      {lecture.slide_page_count} Slides
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-[#172B4D] group-hover:text-[#20B8A6] flex items-center gap-1">
                    Open Workspace <ArrowRight className="w-3.5 h-3.5" />
                  </span>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setLectureToDelete(lecture);
                    }}
                    className="p-1.5 text-[#94A3B8] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    title="Delete Lecture"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Confirmation Dialog for deletion */}
      <ConfirmDialog
        isOpen={!!lectureToDelete}
        onClose={() => setLectureToDelete(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Lecture"
        message={`Are you sure you want to delete "${lectureToDelete?.title}"? All associated recordings, transcripts, notes, and questions will be permanently removed.`}
        confirmText="Delete Lecture"
        isDangerous
        isLoading={isDeleting}
      />
    </div>
  );
};
