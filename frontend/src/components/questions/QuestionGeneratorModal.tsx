import React, { useState } from 'react';
import { HelpCircle, Sparkles } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Question, QuestionType, Difficulty } from '../../types';
import { api } from '../../services/api';

interface QuestionGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  lectureId: number;
  lectureTitle: string;
  onQuestionsGenerated: (newQuestions: Question[]) => void;
}

export const QuestionGeneratorModal: React.FC<QuestionGeneratorModalProps> = ({
  isOpen,
  onClose,
  lectureId,
  lectureTitle,
  onQuestionsGenerated,
}) => {
  const [questionType, setQuestionType] = useState<QuestionType>('multiple_choice');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [count, setCount] = useState<number>(5);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const questions = await api.post<Question[]>(`/questions/generate/${lectureId}`, {
        question_type: questionType,
        count,
        difficulty,
      });
      onQuestionsGenerated(questions);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate questions.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Generate Practice Questions" maxWidth="md">
      <div className="space-y-4">
        <p className="text-xs text-[#64748B]">
          Generate exam preparation questions for <strong className="text-[#172B4D]">{lectureTitle}</strong>:
        </p>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Question Format</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'multiple_choice', label: 'Multiple Choice (MCQ)' },
              { id: 'true_false', label: 'True or False' },
              { id: 'short_answer', label: 'Short Answer' },
              { id: 'long_answer', label: 'Long Answer / Essay' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setQuestionType(t.id as QuestionType)}
                className={`p-2.5 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                  questionType === t.id
                    ? 'border-[#20B8A6] bg-[#E8FAF8] text-[#172B4D]'
                    : 'border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Difficulty Level</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              className="w-full text-xs p-2.5 border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] focus:border-[#20B8A6] bg-white text-[#1E293B]"
            >
              <option value="easy">Easy (Definitions & Recall)</option>
              <option value="medium">Medium (Concepts & Analysis)</option>
              <option value="hard">Hard (Trade-offs & Edge cases)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Number of Questions</label>
            <select
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value))}
              className="w-full text-xs p-2.5 border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] focus:border-[#20B8A6] bg-white text-[#1E293B]"
            >
              <option value={3}>3 Questions</option>
              <option value={5}>5 Questions</option>
              <option value={8}>8 Questions</option>
              <option value={10}>10 Questions</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleGenerate}
            isLoading={isLoading}
            leftIcon={<Sparkles className="w-3.5 h-3.5" />}
          >
            Generate Questions
          </Button>
        </div>
      </div>
    </Modal>
  );
};
