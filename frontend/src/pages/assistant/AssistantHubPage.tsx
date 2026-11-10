import React, { useEffect, useState } from 'react';
import { Bot, BookOpen, Sparkles, ArrowRight } from 'lucide-react';
import { Lecture } from '../../types';
import { api } from '../../services/api';
import { LectureChat } from '../../components/chat/LectureChat';
import { Loader } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';
import { Card } from '../../components/common/Card';
import { useNavigate } from 'react-router-dom';

export const AssistantHubPage: React.FC = () => {
  const navigate = useNavigate();
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [selectedLectureId, setSelectedLectureId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchLectures = async () => {
      setIsLoading(true);
      try {
        const data = await api.get<Lecture[]>('/lectures');
        setLectures(data);
        if (data.length > 0) {
          setSelectedLectureId(data[0].id);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchLectures();
  }, []);

  if (isLoading) {
    return <Loader label="Loading AI Study Assistant..." />;
  }

  if (lectures.length === 0) {
    return (
      <EmptyState
        icon={<Bot className="w-8 h-8" />}
        title="No lectures found"
        description="Upload a university lecture audio recording and slides first to chat with the AI Study Assistant."
        actionLabel="Upload Lecture"
        onAction={() => navigate('/upload')}
      />
    );
  }

  const currentLecture = lectures.find((l) => l.id === selectedLectureId) || lectures[0];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] tracking-tight flex items-center gap-2">
            <Bot className="w-6 h-6 text-[#20B8A6]" />
            <span>AI Study Assistant</span>
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Personalized academic tutor grounded strictly in your selected lecture recording & slides
          </p>
        </div>

        {/* Lecture Switcher Dropdown */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#172B4D] whitespace-nowrap">Active Lecture:</span>
          <select
            value={selectedLectureId || ''}
            onChange={(e) => setSelectedLectureId(parseInt(e.target.value))}
            className="text-xs font-semibold p-2.5 bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#172B4D] shadow-xs cursor-pointer max-w-xs truncate"
          >
            {lectures.map((lec) => (
              <option key={lec.id} value={lec.id}>
                {lec.title} ({lec.subject})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Chat Interface */}
      {currentLecture && (
        <LectureChat
          lectureId={currentLecture.id}
          lectureTitle={currentLecture.title}
        />
      )}
    </div>
  );
};
