import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HelpCircle, Sparkles } from 'lucide-react';
import { Question } from '../../types';
import { api } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Loader } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';
import { PracticeSession } from '../../components/questions/PracticeSession';

export const QuestionsHubPage: React.FC = () => {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAllQuestions = async () => {
      setIsLoading(true);
      try {
        const data = await api.get<Question[]>('/questions/all');
        setQuestions(data);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAllQuestions();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DDDAD0]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#66746F]">
            Exam Preparation
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#192D35] tracking-tight mt-1">
            Practice Questions
          </h1>
          <p className="text-sm text-[#66746F] mt-1">
            Self-test with focused one-question-at-a-time practice and immediate academic explanations.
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

      {isLoading ? (
        <Loader label="Loading your practice bank..." />
      ) : questions.length === 0 ? (
        <EmptyState
          icon={<HelpCircle className="w-6 h-6" />}
          title="No practice questions generated yet"
          description="Open any lecture workspace to generate multiple-choice, true/false, short-answer, or essay practice questions."
          actionLabel="Open Lecture Library"
          onAction={() => navigate('/lectures')}
        />
      ) : (
        <PracticeSession
          questions={questions}
          onQuestionDeleted={(deletedId) =>
            setQuestions((prev) => prev.filter((item) => item.id !== deletedId))
          }
          onAttempted={(id, isCorrect, ans) => {
            setQuestions((prev) =>
              prev.map((item) =>
                item.id === id
                  ? { ...item, user_attempted_answer: ans, is_user_correct: isCorrect ? 1 : 0 }
                  : item
              )
            );
          }}
          onAttemptReset={(id) => {
            setQuestions((prev) =>
              prev.map((item) =>
                item.id === id
                  ? { ...item, user_attempted_answer: undefined, is_user_correct: undefined }
                  : item
              )
            );
          }}
        />
      )}
    </div>
  );
};
