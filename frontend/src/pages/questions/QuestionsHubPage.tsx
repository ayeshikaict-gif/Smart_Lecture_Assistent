import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HelpCircle, Sparkles, Filter, CheckCircle2, Award } from 'lucide-react';
import { Question, QuestionType } from '../../types';
import { api } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Loader } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';
import { QuestionCard } from '../../components/questions/QuestionCard';

export const QuestionsHubPage: React.FC = () => {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<string>('all');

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

  const filteredQuestions = questions.filter((q) => {
    if (selectedType === 'all') return true;
    return q.question_type === selectedType;
  });

  const attemptedCount = questions.filter((q) => q.user_attempted_answer).length;
  const correctCount = questions.filter((q) => q.is_user_correct === 1).length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] tracking-tight">
            Questions & Exam Preparation Hub
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Test and reinforce your understanding with AI-generated university exam practice questions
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

      {/* Quiz Progress & Stats Banner */}
      {questions.length > 0 && (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#172B4D]">Self-Assessment Progress</p>
              <p className="text-[11px] text-[#64748B]">
                {attemptedCount} of {questions.length} questions attempted &bull; {correctCount} correct answers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[#64748B]">Filter Type:</span>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="text-xs p-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B] cursor-pointer"
            >
              <option value="all">All Formats</option>
              <option value="multiple_choice">Multiple Choice (MCQ)</option>
              <option value="true_false">True / False</option>
              <option value="short_answer">Short Answer</option>
              <option value="long_answer">Long Answer</option>
            </select>
          </div>
        </div>
      )}

      {/* Questions List */}
      {isLoading ? (
        <Loader label="Loading practice questions..." />
      ) : filteredQuestions.length === 0 ? (
        <EmptyState
          icon={<HelpCircle className="w-8 h-8" />}
          title="No practice questions available"
          description={
            questions.length === 0
              ? 'Generate exam questions from your lectures to practice and self-assess.'
              : 'No questions matched the selected filter.'
          }
          actionLabel="View Lectures"
          onAction={() => navigate('/lectures')}
        />
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((q, idx) => (
            <QuestionCard
              key={q.id}
              question={q}
              index={idx}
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
            />
          ))}
        </div>
      )}
    </div>
  );
};
