import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Headphones,
  FileText,
  HelpCircle,
  MessageSquare,
  Layers,
  ArrowLeft,
  Sparkles,
  Download,
  Plus,
} from 'lucide-react';
import { Lecture, Transcript, Note, Question } from '../../types';
import { api, API_BASE } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { SkeletonBlock } from '../../components/common/Loader';
import { ProcessingStepper } from '../../components/lecture/ProcessingStepper';
import { AudioPlayer, AudioPlayerRef } from '../../components/lecture/AudioPlayer';
import { SlideViewer } from '../../components/lecture/SlideViewer';
import { TranscriptViewer } from '../../components/transcript/TranscriptViewer';
import { NoteViewer } from '../../components/notes/NoteViewer';
import { NoteGeneratorModal } from '../../components/notes/NoteGeneratorModal';
import { SlideComparisonView } from '../../components/notes/SlideComparisonView';
import { PracticeSession } from '../../components/questions/PracticeSession';
import { QuestionGeneratorModal } from '../../components/questions/QuestionGeneratorModal';
import { LectureChat } from '../../components/chat/LectureChat';

type TabType = 'overview' | 'transcript' | 'notes' | 'comparison' | 'questions' | 'assistant';

const VALID_TABS: TabType[] = ['overview', 'transcript', 'notes', 'comparison', 'questions', 'assistant'];

export const LectureDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const lectureId = parseInt(id || '0');
  const navigate = useNavigate();

  const initialTabParam = searchParams.get('tab') as TabType | null;
  const initialTab: TabType =
    initialTabParam && VALID_TABS.includes(initialTabParam) ? initialTabParam : 'overview';

  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState<number>(-1);

  const [isLoading, setIsLoading] = useState(true);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);

  const audioPlayerRef = useRef<AudioPlayerRef | null>(null);
  const hasTriggeredProcessRef = useRef<boolean>(false);
  const pendingSeekRef = useRef<number | null>(
    searchParams.get('t') ? Number(searchParams.get('t')) : null
  );

  const fetchLectureData = useCallback(async () => {
    if (!lectureId) return;
    try {
      const lec = await api.get<Lecture>(`/lectures/${lectureId}`);
      setLecture(lec);

      if (lec.status === 'completed' || lec.progress > 50) {
        try {
          const t = await api.get<Transcript>(`/transcripts/lecture/${lectureId}`);
          setTranscript(t);
        } catch {
          // transcript may still be generating
        }
      }

      const [notesList, qList] = await Promise.all([
        api.get<Note[]>(`/notes/lecture/${lectureId}`),
        api.get<Question[]>(`/questions/lecture/${lectureId}`),
      ]);

      setNotes(notesList);
      setSelectedNote((prev) => {
        if (prev && notesList.some((n) => n.id === prev.id)) {
          return notesList.find((n) => n.id === prev.id) || notesList[0] || null;
        }
        return notesList[0] || null;
      });
      setQuestions(qList);
    } catch (err) {
      console.error('Failed to load lecture:', err);
    } finally {
      setIsLoading(false);
    }
  }, [lectureId]);

  useEffect(() => {
    fetchLectureData();
  }, [fetchLectureData]);

  // Apply deep-linked timestamp seek once audio player mounts
  useEffect(() => {
    if (!isLoading && pendingSeekRef.current !== null && audioPlayerRef.current) {
      const target = pendingSeekRef.current;
      pendingSeekRef.current = null;
      setTimeout(() => audioPlayerRef.current?.seekTo(target), 250);
    }
  }, [isLoading, activeTab]);

  // Trigger serverless processing if lecture is still sitting in initial "uploaded" stage
  useEffect(() => {
    if (!lecture || lecture.status !== 'uploaded' || hasTriggeredProcessRef.current) return;
    hasTriggeredProcessRef.current = true;

    api
      .post<Lecture>(`/lectures/${lectureId}/process`)
      .then((processed) => {
        setLecture(processed);
        fetchLectureData();
      })
      .catch((err) => {
        console.error('Lecture processing trigger warning:', err);
      });
  }, [lecture?.status, lectureId, fetchLectureData]);

  // Poll while processing
  useEffect(() => {
    if (!lecture || lecture.status === 'completed' || lecture.status === 'failed') return;

    const interval = setInterval(async () => {
      try {
        const updated = await api.get<Lecture>(`/lectures/${lectureId}`);
        setLecture(updated);
        if (updated.status === 'completed') {
          fetchLectureData();
          clearInterval(interval);
        } else if (updated.status === 'failed') {
          clearInterval(interval);
        }
      } catch {
        clearInterval(interval);
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [lecture?.status, lectureId, fetchLectureData]);

  const handleTabChange = (nextTab: TabType) => {
    setActiveTab(nextTab);
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      const updated = await api.post<Lecture>(`/lectures/${lectureId}/retry`);
      setLecture(updated);
    } catch (err) {
      console.error('Retry failed:', err);
    } finally {
      setIsRetrying(false);
    }
  };

  const handleSeek = useCallback((seconds: number) => {
    if (activeTab !== 'transcript' && activeTab !== 'overview') {
      pendingSeekRef.current = seconds;
      setActiveTab('transcript');
      setSearchParams({ tab: 'transcript' }, { replace: true });
      return;
    }
    audioPlayerRef.current?.seekTo(seconds);
  }, [activeTab, setSearchParams]);

  const handleExportQuestionsPdf = async () => {
    if (!lecture) return;
    try {
      await api.download(
        `/questions/lecture/${lecture.id}/export/pdf`,
        `${lecture.title.replace(/\s+/g, '_')}_questions.pdf`
      );
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  const getNoteTypeLabel = (t: string) => {
    switch (t) {
      case 'quick_summary': return 'Quick Summary';
      case 'short_notes': return 'Short Notes';
      case 'detailed_notes': return 'Detailed Notes';
      case 'topic_wise': return 'Topic-Wise';
      case 'revision_notes': return 'Revision Notes';
      default: return 'Study Notes';
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-14 w-96" />
        <SkeletonBlock className="h-12 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonBlock className="h-72 rounded-xl" />
          <SkeletonBlock className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!lecture) {
    return (
      <div className="py-16 text-center space-y-4">
        <h2 className="font-heading text-xl font-bold text-[#192D35]">Lecture Not Found</h2>
        <p className="text-sm text-[#66746F]">
          The requested lecture does not exist or you do not have permission to view it.
        </p>
        <Button variant="primary" onClick={() => navigate('/lectures')}>
          Return to Lecture Library
        </Button>
      </div>
    );
  }

  const tabs: { id: TabType; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: BookOpen },
    { id: 'transcript', label: 'Transcript', icon: Headphones, count: transcript?.segments?.length },
    { id: 'notes', label: 'Study Notes', icon: FileText, count: notes.length },
    { id: 'comparison', label: 'Slide Comparison', icon: Layers },
    { id: 'questions', label: 'Practice Questions', icon: HelpCircle, count: questions.length },
    { id: 'assistant', label: 'AI Study Assistant', icon: MessageSquare },
  ];

  const userToken = localStorage.getItem('sla_token') || '';
  const audioStreamUrl = `${API_BASE}/lectures/${lecture.id}/audio?token=${encodeURIComponent(userToken)}`;
  const slidesPdfUrl = lecture.slide_filename
    ? `${API_BASE}/lectures/${lecture.id}/slides?token=${encodeURIComponent(userToken)}`
    : undefined;

  return (
    <div className="space-y-6">
      {/* Cohesive Lecture Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#DDDAD0]">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/lectures')}
            aria-label="Back to lecture library"
            className="mt-1 p-2 rounded-lg text-[#66746F] hover:text-[#192D35] hover:bg-white border border-transparent hover:border-[#DDDAD0] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <Badge variant="sage" size="sm">{lecture.subject}</Badge>
              {lecture.lecturer_name && (
                <span className="text-xs text-[#66746F]">{lecture.lecturer_name}</span>
              )}
              {lecture.lecture_date && (
                <span className="text-xs text-[#66746F]">
                  &middot; {new Date(lecture.lecture_date).toLocaleDateString()}
                </span>
              )}
            </div>
            <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#192D35] tracking-tight leading-snug">
              {lecture.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsNoteModalOpen(true)}
            leftIcon={<Sparkles className="w-3.5 h-3.5" />}
          >
            Generate Notes
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsQuestionModalOpen(true)}
            leftIcon={<HelpCircle className="w-3.5 h-3.5" />}
          >
            Create Questions
          </Button>
        </div>
      </header>

      {/* Processing Workflow Timeline */}
      <ProcessingStepper
        status={lecture.status}
        progress={lecture.progress}
        errorMessage={lecture.error_message}
        onRetry={handleRetry}
        isRetrying={isRetrying}
      />

      {/* Secondary Workspace Navigation */}
      <nav
        aria-label="Lecture workspace sections"
        className="border-b border-[#DDDAD0] flex items-center gap-0.5 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`relative flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#192D35] font-semibold'
                  : 'text-[#66746F] hover:text-[#192D35]'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#192D35]' : 'text-[#8B9792]'}`} />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                    isActive
                      ? 'bg-[#DCE6E2] text-[#192D35]'
                      : 'bg-[#EAE7DE] text-[#66746F]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
              {isActive && (
                <span className="absolute left-2 right-2 bottom-0 h-[2px] bg-[#192D35] rounded-t-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Workspace Content Views */}
      <div>
        {/* 1. OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 space-y-5">
              <AudioPlayer
                ref={audioPlayerRef}
                audioUrl={audioStreamUrl}
                lectureTitle={lecture.title}
                durationSeconds={lecture.audio_duration_seconds}
                onTimeUpdate={setAudioCurrentTime}
              />

              {/* Lecture Record Details */}
              <div className="bg-white rounded-xl border border-[#DDDAD0] p-5">
                <h3 className="font-heading text-xs font-bold uppercase tracking-[0.12em] text-[#66746F] mb-4">
                  Lecture Record
                </h3>
                <dl className="divide-y divide-[#EAE7DE] text-xs">
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#66746F]">Subject / Module</dt>
                    <dd className="font-semibold text-[#192D35] text-right">{lecture.subject}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#66746F]">Lecturer</dt>
                    <dd className="font-semibold text-[#192D35] text-right">
                      {lecture.lecturer_name || 'Not specified'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#66746F]">Session Date</dt>
                    <dd className="font-semibold text-[#192D35] text-right">
                      {lecture.lecture_date ? new Date(lecture.lecture_date).toLocaleDateString() : 'N/A'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#66746F]">Audio File</dt>
                    <dd className="font-medium text-[#192D35] truncate max-w-[240px]">
                      {lecture.audio_filename || 'Attached'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#66746F]">Slide Deck</dt>
                    <dd className="font-semibold text-[#192D35] text-right">
                      {lecture.slide_filename ? `${lecture.slide_page_count} slides` : 'None uploaded'}
                    </dd>
                  </div>
                </dl>

                {lecture.description && (
                  <div className="mt-4 pt-4 border-t border-[#EAE7DE]">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#66746F] mb-1">
                      Session Notes
                    </p>
                    <p className="text-xs text-[#26383E] leading-relaxed">{lecture.description}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <SlideViewer
                slidesJson={lecture.slide_extracted_text}
                pdfUrl={slidesPdfUrl}
                filename={lecture.slide_filename}
                pageCount={lecture.slide_page_count}
              />
            </div>
          </div>
        )}

        {/* 2. TRANSCRIPT (Reading + Listening Synced) */}
        {activeTab === 'transcript' && (
          <div className="space-y-5 max-w-4xl">
            <AudioPlayer
              ref={audioPlayerRef}
              audioUrl={audioStreamUrl}
              lectureTitle={lecture.title}
              durationSeconds={lecture.audio_duration_seconds}
              onTimeUpdate={setAudioCurrentTime}
            />
            <TranscriptViewer
              transcript={transcript}
              lectureId={lecture.id}
              lectureTitle={lecture.title}
              currentTime={audioCurrentTime}
              onSeek={handleSeek}
              onTranscriptUpdated={fetchLectureData}
            />
          </div>
        )}

        {/* 3. STUDY NOTES (Digital Academic Notebook) */}
        {activeTab === 'notes' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Note-Type & Notebook Navigation Rail */}
            <aside className="lg:col-span-3 space-y-3">
              <div className="bg-white rounded-xl border border-[#DDDAD0] overflow-hidden">
                <div className="px-4 py-3 bg-[#FAF9F5] border-b border-[#EAE7DE] flex items-center justify-between">
                  <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#192D35]">
                    Notebooks
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsNoteModalOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#192D35] hover:text-[#4A6856] cursor-pointer"
                    title="Generate new note format"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New</span>
                  </button>
                </div>

                {notes.length === 0 ? (
                  <p className="p-4 text-xs text-[#66746F]">No notebooks yet.</p>
                ) : (
                  <div className="divide-y divide-[#EAE7DE]">
                    {notes.map((n) => {
                      const isSelected = selectedNote?.id === n.id;
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => setSelectedNote(n)}
                          className={`w-full text-left px-4 py-3 transition-colors cursor-pointer block ${
                            isSelected
                              ? 'bg-[#EEF3F1] border-l-3 border-l-[#192D35]'
                              : 'hover:bg-[#FAF9F5]'
                          }`}
                        >
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4A6856] block">
                            {getNoteTypeLabel(n.note_type)}
                          </span>
                          <span className="text-xs font-semibold text-[#192D35] line-clamp-2 mt-0.5 block leading-snug">
                            {n.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setIsNoteModalOpen(true)}
                leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              >
                Generate Another Format
              </Button>
            </aside>

            {/* Main Notebook Reading Sheet */}
            <div className="lg:col-span-9">
              {selectedNote ? (
                <NoteViewer
                  note={selectedNote}
                  onNoteUpdated={(updated) => {
                    setSelectedNote(updated);
                    setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
                  }}
                  onNoteDeleted={(deletedId) => {
                    setNotes((prev) => {
                      const remaining = prev.filter((n) => n.id !== deletedId);
                      setSelectedNote(remaining[0] || null);
                      return remaining;
                    });
                  }}
                />
              ) : (
                <div className="bg-[#FAF9F5] rounded-xl border border-dashed border-[#C9C6BC] p-12 text-center">
                  <FileText className="w-8 h-8 mx-auto text-[#8B9792] mb-2.5" />
                  <p className="font-heading text-sm font-bold text-[#192D35]">No Study Notes Yet</p>
                  <p className="text-xs text-[#66746F] mt-1 mb-4 max-w-sm mx-auto">
                    Generate a Quick Summary, Short Notes, Detailed Notes, Topic-Wise Analysis, or Exam Revision Guide.
                  </p>
                  <Button variant="primary" size="sm" onClick={() => setIsNoteModalOpen(true)}>
                    Generate Study Notes
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. SLIDE COMPARISON (3-Source Synthesis) */}
        {activeTab === 'comparison' && (
          <SlideComparisonView lectureId={lecture.id} onSeekAudio={handleSeek} />
        )}

        {/* 5. PRACTICE QUESTIONS (Interactive Exam Practice) */}
        {activeTab === 'questions' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-base font-bold text-[#192D35]">
                  Examination Practice
                </h2>
                <p className="text-xs text-[#66746F]">
                  Work through questions one at a time or switch to the full review sheet.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {questions.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportQuestionsPdf}
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                  >
                    Export PDF
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsQuestionModalOpen(true)}
                  leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                >
                  Generate Questions
                </Button>
              </div>
            </div>

            {questions.length === 0 ? (
              <div className="bg-[#FAF9F5] rounded-xl border border-dashed border-[#C9C6BC] p-12 text-center">
                <HelpCircle className="w-8 h-8 mx-auto text-[#8B9792] mb-2.5" />
                <p className="font-heading text-sm font-bold text-[#192D35]">
                  No Practice Questions Yet
                </p>
                <p className="text-xs text-[#66746F] mt-1 mb-4 max-w-sm mx-auto">
                  Create multiple-choice, true/false, short-answer, or essay questions from this lecture.
                </p>
                <Button variant="primary" size="sm" onClick={() => setIsQuestionModalOpen(true)}>
                  Generate Questions
                </Button>
              </div>
            ) : (
              <PracticeSession
                questions={questions}
                onQuestionDeleted={(deletedId) =>
                  setQuestions((prev) => prev.filter((q) => q.id !== deletedId))
                }
                onAttempted={(qId, isCorrect, ans) => {
                  setQuestions((prev) =>
                    prev.map((q) =>
                      q.id === qId
                        ? { ...q, user_attempted_answer: ans, is_user_correct: isCorrect ? 1 : 0 }
                        : q
                    )
                  );
                }}
                onAttemptReset={(qId) => {
                  setQuestions((prev) =>
                    prev.map((q) =>
                      q.id === qId
                        ? { ...q, user_attempted_answer: undefined, is_user_correct: undefined }
                        : q
                    )
                  );
                }}
              />
            )}
          </div>
        )}

        {/* 6. AI STUDY ASSISTANT */}
        {activeTab === 'assistant' && (
          <div className="max-w-4xl">
            <LectureChat
              lectureId={lecture.id}
              lectureTitle={lecture.title}
            />
          </div>
        )}
      </div>

      {/* Modals */}
      <NoteGeneratorModal
        isOpen={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        lectureId={lecture.id}
        lectureTitle={lecture.title}
        onNoteGenerated={(newNote) => {
          setNotes((prev) => [newNote, ...prev]);
          setSelectedNote(newNote);
          handleTabChange('notes');
        }}
      />

      <QuestionGeneratorModal
        isOpen={isQuestionModalOpen}
        onClose={() => setIsQuestionModalOpen(false)}
        lectureId={lecture.id}
        lectureTitle={lecture.title}
        onQuestionsGenerated={(newQs) => {
          setQuestions((prev) => [...newQs, ...prev]);
          handleTabChange('questions');
        }}
      />
    </div>
  );
};
