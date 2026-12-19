import React, { useState } from 'react';
import { CheckCircle2, XCircle, Eye, EyeOff, Trash2 } from 'lucide-react';
import { Question } from '../../types';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { MarkdownRenderer } from '../common/MarkdownRenderer';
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
  const [showAnswer, setShowAnswer] = useState(!!question.user_attempted_answer);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attemptResult, setAttemptResult] = useState<{
    isCorrect: boolean;
    explanation: string;
  } | null>(
    question.user_attempted_answer
      ? {
          isCorrect: question.is_user_correct === 1,
          explanation: question.explanation || '',
        }
      : null
  );

  const handleSubmitAnswer = async (ans: string) => {
    if (!ans.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await api.post<{ is_correct: boolean; correct_answer: string; explanation: string }>(
        `/questions/${question.id}/attempt`,
        { answer: ans }
      );
      setAttemptResult({
        isCorrect: res.is_correct,
        explanation: res.explanation || question.explanation || '',
      });
      setShowAnswer(true);
      if (onAttempted) onAttempted(question.id, res.is_correct, ans);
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
      case 'easy': return <Badge variant="success" size="sm">Easy</Badge>;
      case 'hard': return <Badge variant="error" size="sm">Hard</Badge>;
      default: return <Badge variant="amber" size="sm">Medium</Badge>;
    }
  };

  const getTypeLabel = (t: string) => {
    switch (t) {
      case 'multiple_choice': return 'MCQ';
      case 'true_false': return 'True / False';
      case 'short_answer': return 'Short Answer';
      case 'long_answer': return 'Long Answer';
      default: return 'Practice';
    }
  };

  return (
    <div className="bg-white rounded-xl border border-[#DDDAD0] p-5 sm:p-6">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#EAE7DE]">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-md bg-[#192D35] text-white text-xs font-bold flex items-center justify-center">
            {index + 1}
          </span>
          <Badge variant="neutral" size="sm">{getTypeLabel(question.question_type)}</Badge>
          {getDifficultyBadge(question.difficulty)}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAnswer(!showAnswer)}
            className="text-xs text-[#66746F] hover:text-[#192D35] inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[#EEF3F1] transition-colors cursor-pointer"
          >
            {showAnswer ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showAnswer ? 'Hide Answer' : 'Show Answer'}</span>
          </button>
          {onQuestionDeleted && (
            <button
              type="button"
              onClick={handleDelete}
              className="text-[#8B9792] hover:text-[#A63A3A] p-1 rounded-md transition-colors cursor-pointer"
              title="Delete question"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="font-heading text-sm sm:text-base font-bold text-[#192D35] mb-4 leading-relaxed">
        <MarkdownRenderer content={question.question} dense />
      </div>

      {question.options && question.options.length > 0 ? (
        <div className="space-y-2 mb-4">
          {question.options.map((opt, optIdx) => {
            const isSelected = selectedOption === opt;
            const isCorrectOption =
              attemptResult &&
              (opt === question.correct_answer || question.correct_answer.startsWith(opt.charAt(0)));
            const isSelectedWrong = attemptResult && isSelected && !attemptResult.isCorrect;

            let borderStyle = 'border-[#DDDAD0] bg-white hover:bg-[#FAF9F5]';
            if (isCorrectOption && showAnswer) {
              borderStyle = 'border-[#4A6856] bg-[#E6EFEA] text-[#192D35] font-medium';
            } else if (isSelectedWrong) {
              borderStyle = 'border-[#A63A3A] bg-[#F9EAEA] text-[#9A3434]';
            } else if (isSelected) {
              borderStyle = 'border-[#192D35] bg-[#EEF3F1] text-[#192D35] font-medium';
            }

            return (
              <label
                key={optIdx}
                className={`flex items-start gap-3 p-3 rounded-lg border text-sm transition-colors cursor-pointer ${borderStyle}`}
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
                  className="mt-1 accent-[#192D35]"
                />
                <span className="flex-1 leading-snug">{opt}</span>
                {isCorrectOption && showAnswer && (
                  <CheckCircle2 className="w-4 h-4 text-[#2B5D42] shrink-0" />
                )}
                {isSelectedWrong && <XCircle className="w-4 h-4 text-[#A63A3A] shrink-0" />}
              </label>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2 mb-4">
          <textarea
            placeholder="Write your study answer here..."
            value={selectedOption}
            onChange={(e) => setSelectedOption(e.target.value)}
            rows={2}
            className="w-full text-sm p-3 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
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

      {showAnswer && (
        <div className="mt-3 p-4 bg-[#FAF9F5] rounded-lg border border-[#DDDAD0] border-l-4 border-l-[#A9BDAE] text-xs space-y-2">
          <div className="flex items-center gap-1.5 text-[#2B5D42] font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>Reference Answer: {question.correct_answer}</span>
          </div>
          {question.explanation && (
            <div className="text-[#26383E] leading-relaxed pt-1">
              <MarkdownRenderer content={question.explanation} dense />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
