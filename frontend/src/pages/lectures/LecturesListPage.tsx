import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Upload,
  Calendar,
  Clock,
  Trash2,
  ArrowRight,
  Presentation,
  Headphones,
  CheckCircle2,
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

  const formatDuration = (secs?: number) => {
    if (!secs) return 'Audio recording';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}m ${s}s audio`;
  };

  return (
    <div className="space-y-6">
      {/* Clean Header Bar */}
      <div className="bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold text-[#20B8A6] uppercase tracking-wider bg-[#E8FAF8] px-2.5 py-1 rounded-full border border-[#B8F0E8]">
            Study Portal
          </span>
          <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight mt-1.5">
            My Lecture Lessons
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Select any lesson card to play the audio recording, view slide explanations, or test your knowledge.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => navigate('/upload')}
          leftIcon={<Upload className="w-4 h-4" />}
        >
          Upload New Lecture
        </Button>
      </div>

      {/* Lectures Grid */}
      {isLoading ? (
        <Loader label="Loading your lecture lessons..." />
      ) : lectures.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-8 h-8" />}
          title="No lectures uploaded yet"
          description="Upload an audio recording and lecture slides to get started."
          actionLabel="Upload First Lecture"
          onAction={() => navigate('/upload')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {lectures.map((lecture) => (
            <Card
              key={lecture.id}
              hoverable
              className="flex flex-col justify-between group cursor-pointer border border-[#E2E8F0] hover:border-[#20B8A6] hover:shadow-md transition-all"
              onClick={() => navigate(`/lectures/${lecture.id}`)}
            >
              <div>
                {/* Subject & Status */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold text-[#20B8A6] bg-[#E8FAF8] border border-[#B8F0E8] px-2.5 py-1 rounded-md truncate max-w-[170px]">
                    {lecture.subject}
                  </span>
                  <Badge variant="success">Ready</Badge>
                </div>

                {/* Title */}
                <h3 className="text-base font-bold text-[#172B4D] group-hover:text-[#20B8A6] transition-colors line-clamp-2 leading-snug mb-2">
                  {lecture.title}
                </h3>

                {/* Description */}
                {lecture.description && (
                  <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed mb-4">
                    {lecture.description}
                  </p>
                )}

                {/* Media Badges (Audio + Slides) */}
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#EBF1FA] text-[#172B4D] rounded-md text-[11px] font-medium border border-[#D1DFFA]">
                    <Headphones className="w-3.5 h-3.5 text-[#20B8A6]" />
                    <span>{formatDuration(lecture.audio_duration_seconds)}</span>
                  </div>

                  {lecture.slide_page_count > 0 && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F1F5F9] text-[#475569] rounded-md text-[11px] font-medium border border-[#E2E8F0]">
                      <Presentation className="w-3.5 h-3.5 text-[#172B4D]" />
                      <span>{lecture.slide_page_count} Slides</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between">
                <div className="text-[11px] text-[#64748B]">
                  {lecture.lecturer_name && (
                    <span className="font-medium text-[#1E293B]">By {lecture.lecturer_name}</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => navigate(`/lectures/${lecture.id}`)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#20B8A6] hover:bg-[#159C8C] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
                  >
                    <span>Open Lesson</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setLectureToDelete(lecture)}
                    className="p-1.5 text-[#94A3B8] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer ml-1"
                    title="Delete Lesson"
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
        title="Delete Lesson"
        message={`Are you sure you want to delete "${lectureToDelete?.title}"?`}
        confirmText="Delete"
        isDangerous
        isLoading={isDeleting}
      />
    </div>
  );
};
