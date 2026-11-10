import React, { useState } from 'react';
import { CheckCircle2, XCircle, HelpCircle, Eye, EyeOff, Trash2 } from 'lucide-react';
import { Question } from '../../types';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { api } from '../../services/api';

interface QuestionCardProps {
  question: Question;
  index: number;
  onQuestionDeleted?: (id: number) => void;
  onAttempted?: (id: number, isCorrect: boolean, chosenAnswer: string) => void;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  index,
  onQuestionDeleted,
  onAttempted,
}) => {
  const [selectedOption, setSelectedOption] = useState<string>(question.user_attempted_answer || '');
  const [showAnswer, setShowAnswer] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [attemptResult, setAttemptResult] = useState<{ isCorrect: boolean; answer: string; explanation?: string } | null>(
    question.user_attempted_answer
      ? {
          isCorrect: question.is_user_correct === 1,
          answer: question.correct_answer,
          explanation: question.explanation,
        }
      : null
  );

  const handleSubmitAnswer = async (ansToSubmit: string) => {
    if (!ansToSubmit) return;
    setIsSubmitting(true);
    try {
      const res = await api.post<{ question_id: number; is_correct: boolean; correct_answer: string; explanation?: string }>(
        '/questions/attempt',
        {
          question_id: question.id,
          user_answer: ansToSubmit,
        }
      );
      setAttemptResult({
        isCorrect: res.is_correct,
        answer: res.correct_answer,
        explanation: res.explanation,
      });
      setShowAnswer(true);
      if (onAttempted) onAttempted(question.id, res.is_correct, ansToSubmit);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/questions/${question.id}`);
      if (onQuestionDeleted) onQuestionDeleted(question.id);
    } catch (err) {
      console.error(err);
    }
  };

  const getDifficultyBadge = (diff: string) => {
    switch (diff) {
      case 'easy': return <Badge variant="success">Easy</Badge>;
      case 'hard': return <Badge variant="error">Hard</Badge>;
      default: return <Badge variant="warning">Medium</Badge>;
    }
  };

  const getTypeLabel = (t: string) => {
    switch (t) {
      case 'multiple_choice': return 'MCQ';
      case 'true_false': return 'True/False';
      case 'short_answer': return 'Short Answer';
      case 'long_answer': return 'Long Answer';
      default: return 'Practice';
    }
  };

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs transition-all hover:border-[#CBD5E1]">
      {/* Question Header */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#F1F5F9]">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-[#172B4D] text-white text-xs font-bold flex items-center justify-center">
            {index + 1}
          </span>
          <Badge variant="navy">{getTypeLabel(question.question_type)}</Badge>
          {getDifficultyBadge(question.difficulty)}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAnswer(!showAnswer)}
            className="text-xs text-[#64748B] hover:text-[#172B4D] flex items-center gap-1 p-1 rounded-md transition-colors cursor-pointer"
            title={showAnswer ? 'Hide Solution' : 'Reveal Solution'}
          >
            {showAnswer ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showAnswer ? 'Hide Answer' : 'Show Answer'}</span>
          </button>
          {onQuestionDeleted && (
            <button
              onClick={handleDelete}
              className="text-[#94A3B8] hover:text-red-600 p-1 rounded-md transition-colors cursor-pointer"
              title="Delete question"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Question Text */}
      <h4 className="text-sm font-semibold text-[#172B4D] mb-4 leading-relaxed">
        {question.question}
      </h4>

      {/* Multiple Choice Options / Interactive mode */}
      {question.options && question.options.length > 0 && (
        <div className="space-y-2 mb-4">
          {question.options.map((opt, optIdx) => {
            const isSelected = selectedOption === opt;
            const isCorrectOption = attemptResult && (opt === question.correct_answer || question.correct_answer.startsWith(opt.charAt(0)));
            const isSelectedWrong = attemptResult && isSelected && !attemptResult.isCorrect;

            let borderStyle = 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]';
            if (isCorrectOption && showAnswer) {
              borderStyle = 'border-emerald-500 bg-emerald-50/60 text-emerald-900';
            } else if (isSelectedWrong) {
              borderStyle = 'border-red-400 bg-red-50 text-red-900';
            } else if (isSelected) {
              borderStyle = 'border-[#20B8A6] bg-[#E8FAF8]';
            }

            return (
              <label
                key={optIdx}
                className={`flex items-start gap-3 p-3 rounded-lg border text-xs sm:text-sm transition-all cursor-pointer ${borderStyle}`}
              >
                <input
                  type="radio"
                  name={`q_${question.id}`}
                  checked={isSelected}
                  onChange={() => {
                    setSelectedOption(opt);
                    handleSubmitAnswer(opt);
                  }}
                  disabled={isSubmitting}
                  className="mt-0.5 accent-[#20B8A6]"
                />
                <span className="flex-1 leading-snug">{opt}</span>
                {isCorrectOption && showAnswer && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                {isSelectedWrong && (
                  <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
              </label>
            );
          })}
        </div>
      )}

      {/* Text answer input for short/long answer */}
      {(!question.options || question.options.length === 0) && (
        <div className="space-y-2 mb-4">
          <textarea
            placeholder="Type your study answer here to practice..."
            value={selectedOption}
            onChange={(e) => setSelectedOption(e.target.value)}
            rows={2}
            className="w-full text-xs sm:text-sm p-3 border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] focus:border-[#20B8A6]"
          />
          {!showAnswer && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSubmitAnswer(selectedOption)}
              disabled={!selectedOption.trim() || isSubmitting}
            >
              Verify Answer
            </Button>
          )}
        </div>
      )}

      {/* Answer & Explanation Box */}
      {showAnswer && (
        <div className="mt-3 p-3.5 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] text-xs space-y-1.5 animate-fadeIn">
          <div className="flex items-center gap-1.5 text-[#16A34A] font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>Correct Answer: {question.correct_answer}</span>
          </div>
          {question.explanation && (
            <p className="text-[#475569] leading-relaxed pt-1">
              <strong>Explanation:</strong> {question.explanation}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
