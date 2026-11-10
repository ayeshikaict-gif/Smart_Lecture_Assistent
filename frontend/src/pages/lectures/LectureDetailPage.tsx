import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Headphones,
  FileText,
  HelpCircle,
  Bot,
  Presentation,
  ArrowLeft,
  Calendar,
  Sparkles,
  Download,
  Share2,
  RefreshCw,
  Edit,
  Clock,
  Layers,
} from 'lucide-react';
import { Lecture, Transcript, Note, Question } from '../../types';
import { api } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Loader } from '../../components/common/Loader';
import { ProcessingStepper } from '../../components/lecture/ProcessingStepper';
import { AudioPlayer, AudioPlayerRef } from '../../components/lecture/AudioPlayer';
import { SlideViewer } from '../../components/lecture/SlideViewer';
import { TranscriptViewer } from '../../components/transcript/TranscriptViewer';
import { NoteViewer } from '../../components/notes/NoteViewer';
import { NoteGeneratorModal } from '../../components/notes/NoteGeneratorModal';
import { SlideComparisonView } from '../../components/notes/SlideComparisonView';
import { QuestionCard } from '../../components/questions/QuestionCard';
import { QuestionGeneratorModal } from '../../components/questions/QuestionGeneratorModal';
import { LectureChat } from '../../components/chat/LectureChat';

type TabType = 'overview' | 'transcript' | 'notes' | 'comparison' | 'questions' | 'assistant';

export const LectureDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const lectureId = parseInt(id || '0');
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);

  // Audio player ref for timestamp seeks
  const audioPlayerRef = useRef<AudioPlayerRef | null>(null);

  const fetchLectureData = async () => {
    if (!lectureId) return;
    try {
      const lec = await api.get<Lecture>(`/lectures/${lectureId}`);
      setLecture(lec);

      // Fetch transcript if completed
      if (lec.status === 'completed' || lec.progress > 50) {
        try {
          const t = await api.get<Transcript>(`/transcripts/lecture/${lectureId}`);
          setTranscript(t);
        } catch {
          // Transcript might still be processing
        }
      }

      // Fetch notes
      const notesList = await api.get<Note[]>(`/notes/lecture/${lectureId}`);
      setNotes(notesList);
      if (notesList.length > 0 && !selectedNote) {
        setSelectedNote(notesList[0]);
      }

      // Fetch questions
      const qList = await api.get<Question[]>(`/questions/lecture/${lectureId}`);
      setQuestions(qList);
    } catch (err) {
      console.error('Failed to load lecture:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLectureData();
  }, [lectureId]);

  // Polling for processing updates if lecture is in progress
  useEffect(() => {
    if (!lecture || lecture.status === 'completed' || lecture.status === 'failed') return;

    const interval = setInterval(async () => {
      try {
        const statusRes = await api.get<{ status: string; progress: number; error_message?: string }>(
          `/lectures/${lectureId}/status`
        );
        setLecture((prev) => (prev ? { ...prev, ...statusRes } : null));

        if (statusRes.status === 'completed') {
          clearInterval(interval);
          fetchLectureData();
        }
      } catch (err) {
        console.error(err);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [lecture?.status, lectureId]);

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      await api.post(`/lectures/${lectureId}/retry`);
      fetchLectureData();
    } catch (err) {
      console.error(err);
    } finally {
      setIsRetrying(false);
    }
  };

  const handleSeek = (seconds: number) => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.seekTo(seconds);
    }
  };

  const handleExportQuestionsPdf = async () => {
    try {
      await api.download(
        `/questions/lecture/${lectureId}/export/pdf`,
        `${lecture?.title.replace(/\s+/g, '_')}_Questions.pdf`
      );
    } catch (err) {
      console.error(err);
    }
  };

  if (isLoading) {
    return <Loader label="Loading lecture workspace..." />;
  }

  if (!lecture) {
    return (
      <div className="p-8 text-center text-[#64748B]">
        <h3 className="text-lg font-bold text-[#172B4D]">Lecture not found</h3>
        <Button variant="outline" className="mt-4" onClick={() => navigate('/lectures')}>
          Back to Lectures
        </Button>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview & Media', icon: Headphones },
    { id: 'transcript', label: 'Transcript', icon: FileText, count: transcript?.segments.length },
    { id: 'notes', label: 'AI Study Notes', icon: BookOpen, count: notes.length },
    { id: 'comparison', label: 'Slide vs Speech', icon: Layers, count: lecture.slide_page_count || undefined },
    { id: 'questions', label: 'Exam Q&A', icon: HelpCircle, count: questions.length },
    { id: 'assistant', label: 'AI Study Assistant', icon: Bot },
  ];

  const audioStreamUrl = `/api/lectures/${lecture.id}/audio`;
  const slidesPdfUrl = lecture.slide_filename ? `/api/lectures/${lecture.id}/slides` : undefined;

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/lectures')}
            className="p-2 rounded-lg text-[#64748B] hover:text-[#172B4D] hover:bg-white border border-transparent hover:border-[#E2E8F0] transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-[#20B8A6] bg-[#E8FAF8] border border-[#B8F0E8] px-2.5 py-0.5 rounded-md">
                {lecture.subject}
              </span>
              {lecture.lecturer_name && (
                <span className="text-xs text-[#64748B]">Prof. {lecture.lecturer_name}</span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] truncate">
              {lecture.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsNoteModalOpen(true)}
            leftIcon={<Sparkles className="w-3.5 h-3.5 text-[#20B8A6]" />}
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
      </div>

      {/* Processing State Stepper */}
      <ProcessingStepper
        status={lecture.status}
        progress={lecture.progress}
        errorMessage={lecture.error_message}
        onRetry={handleRetry}
        isRetrying={isRetrying}
      />

      {/* Tab Navigation Navigation Bar */}
      <div className="border-b border-[#E2E8F0] flex items-center gap-1 overflow-x-auto scrollbar-thin">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'border-[#20B8A6] text-[#20B8A6]'
                  : 'border-transparent text-[#64748B] hover:text-[#172B4D] hover:border-[#CBD5E1]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isActive ? 'bg-[#E8FAF8] text-[#20B8A6]' : 'bg-[#F1F5F9] text-[#64748B]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content Display */}
      <div>
        {/* TAB 1: OVERVIEW & MEDIA */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Audio Recording Player */}
              <div className="space-y-4">
                <AudioPlayer
                  ref={audioPlayerRef}
                  audioUrl={audioStreamUrl}
                  lectureTitle={lecture.title}
                  durationSeconds={lecture.audio_duration_seconds}
                />

                {/* Lecture Details Card */}
                <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
                  <h4 className="text-xs font-bold text-[#64748B] uppercase tracking-wider mb-3">
                    Lecture Information
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1.5 border-b border-[#F8FAFC]">
                      <span className="text-[#64748B]">Subject / Module</span>
                      <span className="font-semibold text-[#172B4D]">{lecture.subject}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[#F8FAFC]">
                      <span className="text-[#64748B]">Lecturer</span>
                      <span className="font-semibold text-[#172B4D]">{lecture.lecturer_name || 'Not provided'}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[#F8FAFC]">
                      <span className="text-[#64748B]">Date</span>
                      <span className="font-semibold text-[#172B4D]">
                        {lecture.lecture_date ? new Date(lecture.lecture_date).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[#F8FAFC]">
                      <span className="text-[#64748B]">Audio File</span>
                      <span className="font-semibold text-[#172B4D] truncate max-w-xs">{lecture.audio_filename}</span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-[#64748B]">Slide Deck</span>
                      <span className="font-semibold text-[#172B4D]">
                        {lecture.slide_filename ? `${lecture.slide_page_count} Pages` : 'None uploaded'}
                      </span>
                    </div>
                  </div>

                  {lecture.description && (
                    <div className="mt-4 pt-3 border-t border-[#F1F5F9]">
                      <h5 className="text-[11px] font-semibold text-[#64748B] mb-1">Description</h5>
                      <p className="text-xs text-[#334155] leading-relaxed">{lecture.description}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Lecture Slides Viewer */}
              <div>
                <SlideViewer
                  slidesJson={lecture.slide_extracted_text}
                  pdfUrl={slidesPdfUrl}
                  filename={lecture.slide_filename}
                  pageCount={lecture.slide_page_count}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TRANSCRIPT */}
        {activeTab === 'transcript' && (
          <div className="space-y-4">
            <AudioPlayer
              ref={audioPlayerRef}
              audioUrl={audioStreamUrl}
              lectureTitle={lecture.title}
              durationSeconds={lecture.audio_duration_seconds}
            />
            <TranscriptViewer
              transcript={transcript}
              lectureId={lecture.id}
              lectureTitle={lecture.title}
              onSeek={handleSeek}
              onTranscriptUpdated={fetchLectureData}
            />
          </div>
        )}

        {/* TAB 3: AI STUDY NOTES */}
        {activeTab === 'notes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 overflow-x-auto">
                {notes.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => setSelectedNote(n)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                      selectedNote?.id === n.id
                        ? 'bg-[#172B4D] text-white border-[#172B4D]'
                        : 'bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {n.title}
                  </button>
                ))}
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsNoteModalOpen(true)}
                leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              >
                New Notes
              </Button>
            </div>

            {selectedNote ? (
              <NoteViewer
                note={selectedNote}
                onNoteUpdated={(updated) => {
                  setSelectedNote(updated);
                  setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
                }}
              />
            ) : (
              <div className="bg-white rounded-xl border border-dashed border-[#E2E8F0] p-10 text-center text-[#64748B]">
                <FileText className="w-10 h-10 mx-auto text-[#CBD5E1] mb-2" />
                <p className="text-sm font-semibold text-[#172B4D]">No Notes Created Yet</p>
                <p className="text-xs text-[#64748B] mt-1 mb-4">
                  Generate summaries, detailed notes, topic-wise guides, or exam revision sheets.
                </p>
                <Button variant="primary" size="sm" onClick={() => setIsNoteModalOpen(true)}>
                  Generate Notes Now
                </Button>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SLIDE VS SPOKEN INTEGRATION (MAIN DIFFERENTIATING FEATURE) */}
        {activeTab === 'comparison' && (
          <SlideComparisonView lectureId={lecture.id} onSeekAudio={handleSeek} />
        )}

        {/* TAB 5: EXAM QUESTIONS & PRACTICE */}
        {activeTab === 'questions' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#172B4D]">Exam Practice Questions</h3>
                <p className="text-xs text-[#64748B]">
                  Test your knowledge with multiple choice, short-answer, and exam essay questions.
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
                    Download PDF
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsQuestionModalOpen(true)}
                  leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                >
                  Generate More
                </Button>
              </div>
            </div>

            {questions.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-[#E2E8F0] p-10 text-center text-[#64748B]">
                <HelpCircle className="w-10 h-10 mx-auto text-[#CBD5E1] mb-2" />
                <p className="text-sm font-semibold text-[#172B4D]">No Questions Generated</p>
                <p className="text-xs text-[#64748B] mt-1 mb-4">
                  Generate multiple choice, true/false, or written answer questions from your lecture.
                </p>
                <Button variant="primary" size="sm" onClick={() => setIsQuestionModalOpen(true)}>
                  Generate Questions Now
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {questions.map((q, idx) => (
                  <QuestionCard
                    key={q.id}
                    question={q}
                    index={idx}
                    onQuestionDeleted={(deletedId) =>
                      setQuestions((prev) => prev.filter((item) => item.id !== deletedId))
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: AI STUDY ASSISTANT (CHATBOT) */}
        {activeTab === 'assistant' && (
          <div className="space-y-4">
            <AudioPlayer
              ref={audioPlayerRef}
              audioUrl={audioStreamUrl}
              lectureTitle={lecture.title}
              durationSeconds={lecture.audio_duration_seconds}
            />
            <LectureChat
              lectureId={lecture.id}
              lectureTitle={lecture.title}
              onSeekAudio={handleSeek}
            />
          </div>
        )}
      </div>

      {/* Note Generation Modal */}
      <NoteGeneratorModal
        isOpen={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        lectureId={lecture.id}
        lectureTitle={lecture.title}
        onNoteGenerated={(newNote) => {
          setNotes((prev) => [newNote, ...prev]);
          setSelectedNote(newNote);
          setActiveTab('notes');
        }}
      />

      {/* Question Generation Modal */}
      <QuestionGeneratorModal
        isOpen={isQuestionModalOpen}
        onClose={() => setIsQuestionModalOpen(false)}
        lectureId={lecture.id}
        lectureTitle={lecture.title}
        onQuestionsGenerated={(newQuestions) => {
          setQuestions((prev) => [...newQuestions, ...prev]);
          setActiveTab('questions');
        }}
      />
    </div>
  );
};
