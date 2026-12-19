import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  FileText,
  HelpCircle,
  Clock,
  Upload,
  MessageSquare,
  ArrowRight,
  Headphones,
  Presentation,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { SkeletonBlock } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';
import { Lecture, Activity } from '../../types';
import { api } from '../../services/api';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      setIsLoading(true);
      try {
        const [lecturesData, activitiesData] = await Promise.all([
          api.get<Lecture[]>('/lectures'),
          api.get<Activity[]>('/stats/activities?limit=6'),
        ]);
        setLectures(lecturesData);
        setActivities(activitiesData);
      } catch (err) {
        console.error('Failed to load dashboard:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const formatDuration = (secs?: number) => {
    if (!secs) return 'Audio attached';
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = Math.floor(secs % 60);
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${rem}s`;
    return `${rem}s`;
  };

  const continueLecture = lectures[0] || null;
  const recentLectures = lectures.slice(0, 5);

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div className="space-y-2">
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="h-8 w-80" />
        </div>
        <SkeletonBlock className="h-56 w-full rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SkeletonBlock className="lg:col-span-7 h-72 rounded-xl" />
          <SkeletonBlock className="lg:col-span-5 h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Editorial Greeting Band */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#DDDAD0]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#66746F]">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#192D35] tracking-tight mt-1">
            {greeting}, {user?.full_name?.split(' ')[0] || 'Student'}
          </h1>
          <p className="text-sm text-[#66746F] mt-1.5 max-w-xl leading-relaxed">
            Your recorded lectures, study notes, and exam practice sessions are ready.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="primary"
            onClick={() => navigate('/upload')}
            leftIcon={<Upload className="w-4 h-4" />}
          >
            Upload Lecture
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate('/assistant')}
            leftIcon={<MessageSquare className="w-4 h-4" />}
          >
            AI Assistant
          </Button>
        </div>
      </section>

      {/* Continue Learning Feature Panel */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-heading text-xs font-bold uppercase tracking-[0.12em] text-[#66746F]">
            Continue Learning
          </h2>
          {continueLecture && (
            <span className="text-xs text-[#66746F]">
              Updated {new Date(continueLecture.updated_at).toLocaleDateString()}
            </span>
          )}
        </div>

        {continueLecture ? (
          <div className="bg-white rounded-xl border border-[#DDDAD0] overflow-hidden">
            <div className="p-6 sm:p-7">
              <div className="flex flex-wrap items-center gap-2 mb-3.5">
                <Badge variant="sage">{continueLecture.subject}</Badge>
                {continueLecture.status === 'completed' ? (
                  <Badge variant="success">Ready for study</Badge>
                ) : continueLecture.status === 'failed' ? (
                  <Badge variant="error">Needs attention</Badge>
                ) : (
                  <Badge variant="amber">Processing {continueLecture.progress}%</Badge>
                )}
              </div>

              <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#192D35] tracking-tight leading-snug">
                {continueLecture.title}
              </h3>

              {continueLecture.description && (
                <p className="text-sm text-[#66746F] mt-2 leading-relaxed line-clamp-2 max-w-2xl">
                  {continueLecture.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-5 pt-5 border-t border-[#EAE7DE] text-xs text-[#66746F]">
                <span className="inline-flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5 text-[#192D35]" />
                  <span>{formatDuration(continueLecture.audio_duration_seconds)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Presentation className="w-3.5 h-3.5 text-[#192D35]" />
                  <span>
                    {continueLecture.slide_page_count > 0
                      ? `${continueLecture.slide_page_count} slides`
                      : 'Audio-only lecture'}
                  </span>
                </span>
                {continueLecture.lecturer_name && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#192D35]" />
                    <span>{continueLecture.lecturer_name}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-[#EEF3F1] border-t border-[#DCE6E2] flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(`/lectures/${continueLecture.id}`)}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Open Workspace
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/lectures/${continueLecture.id}?tab=notes`)}
                leftIcon={<FileText className="w-3.5 h-3.5" />}
              >
                Study Notes
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/lectures/${continueLecture.id}?tab=questions`)}
                leftIcon={<HelpCircle className="w-3.5 h-3.5" />}
              >
                Practice Quiz
              </Button>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title="Begin your first lecture workspace"
            description="Upload a recorded university lecture and optional PDF slides to generate transcripts, structured study notes, and exam questions."
            actionLabel="Upload First Lecture"
            onAction={() => navigate('/upload')}
          />
        )}
      </section>

      {/* Secondary Row: Recently Accessed Lectures (7 cols) + Recent Academic Activity (5 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-heading text-xs font-bold uppercase tracking-[0.12em] text-[#66746F]">
              Recently Accessed Lectures
            </h2>
            <Link
              to="/lectures"
              className="text-xs font-semibold text-[#192D35] hover:text-[#4A6856] inline-flex items-center gap-1 transition-colors"
            >
              <span>View library</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentLectures.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#DDDAD0] p-8 text-center text-sm text-[#66746F]">
              No lectures in your library yet.
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#DDDAD0] divide-y divide-[#EAE7DE] overflow-hidden">
              {recentLectures.map((lec) => (
                <div
                  key={lec.id}
                  onClick={() => navigate(`/lectures/${lec.id}`)}
                  className="px-5 py-4 hover:bg-[#FAF9F5] transition-colors cursor-pointer flex items-center justify-between gap-4 group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] font-semibold text-[#4A6856] uppercase tracking-wide">
                        {lec.subject}
                      </span>
                      <span className="text-[#DDDAD0]">&bull;</span>
                      <span className="text-[11px] text-[#66746F] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDuration(lec.audio_duration_seconds)}
                      </span>
                      {lec.slide_page_count > 0 && (
                        <>
                          <span className="text-[#DDDAD0]">&bull;</span>
                          <span className="text-[11px] text-[#66746F]">
                            {lec.slide_page_count} slides
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-heading text-sm font-bold text-[#192D35] truncate group-hover:underline decoration-[#A9BDAE] underline-offset-2">
                      {lec.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {lec.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#4A6856]" aria-label="Completed" />
                    ) : lec.status === 'failed' ? (
                      <AlertCircle className="w-4 h-4 text-[#A63A3A]" aria-label="Failed" />
                    ) : (
                      <Loader2 className="w-4 h-4 text-[#8A5E2E] animate-spin" aria-label="Processing" />
                    )}
                    <ArrowRight className="w-4 h-4 text-[#A9BDAE] group-hover:text-[#192D35] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-heading text-xs font-bold uppercase tracking-[0.12em] text-[#66746F]">
              Recent Academic Activity
            </h2>
            <span className="text-[11px] text-[#66746F]">Latest actions</span>
          </div>

          <div className="bg-white rounded-xl border border-[#DDDAD0] p-5">
            {activities.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-[#192D35]">No activity recorded yet</p>
                <p className="text-xs text-[#66746F] mt-1">
                  Uploads, generated notes, and practice attempts will appear here.
                </p>
              </div>
            ) : (
              <ol className="relative border-l border-[#E2DFD5] ml-2 space-y-4">
                {activities.map((act) => (
                  <li key={act.id} className="pl-4 relative">
                    <span
                      className={`w-2 h-2 rounded-full absolute -left-[4.5px] top-1.5 ${
                        act.action_type === 'notes_generated'
                          ? 'bg-[#D6A875]'
                          : act.action_type === 'lecture_uploaded'
                          ? 'bg-[#192D35]'
                          : 'bg-[#A9BDAE]'
                      }`}
                    />
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-[#192D35] leading-relaxed">{act.description}</p>
                      {act.lecture_id && (
                        <button
                          onClick={() => navigate(`/lectures/${act.lecture_id}`)}
                          className="text-[11px] font-medium text-[#66746F] hover:text-[#192D35] shrink-0 cursor-pointer"
                        >
                          Open
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[#66746F] mt-0.5">
                      {new Date(act.created_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      &middot;{' '}
                      {new Date(act.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
