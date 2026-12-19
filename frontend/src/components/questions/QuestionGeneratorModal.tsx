import React, { useState } from 'react';
import { Sparkles, AlertCircle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Question, QuestionType, Difficulty } from '../../types';
import { api } from '../../services/api';

interface QuestionGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  lectureId: number;
  lectureTitle: string;
  onQuestionsGenerated: (questions: Question[]) => void;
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
  const [count, setCount] = useState(5);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const created = await api.post<Question[]>(`/questions/generate/${lectureId}`, {
        question_type: questionType,
        difficulty,
        count,
      });
      onQuestionsGenerated(created);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate practice questions.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Generate Practice Questions"
      subtitle={lectureTitle}
      maxWidth="md"
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 bg-[#F9EAEA] border border-[#E8C5C5] rounded-lg flex items-center gap-2 text-xs text-[#9A3434]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
            Question Format
          </label>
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
                    ? 'border-[#192D35] bg-[#EEF3F1] text-[#192D35] font-semibold'
                    : 'border-[#DDDAD0] bg-white text-[#66746F] hover:bg-[#FAF9F5]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
              Difficulty Level
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              className="w-full text-xs font-medium p-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
            >
              <option value="easy">Easy (Recall)</option>
              <option value="medium">Medium (Analysis)</option>
              <option value="hard">Hard (Application)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
              Number of Questions
            </label>
            <select
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value))}
              className="w-full text-xs font-medium p-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
            >
              <option value={3}>3 Questions</option>
              <option value={5}>5 Questions</option>
              <option value={8}>8 Questions</option>
              <option value={10}>10 Questions</option>
            </select>
          </div>
        </div>

        <p className="text-[11px] text-[#66746F]">
          Practice questions are generated strictly from your lecture content for self-assessment.
        </p>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EAE7DE]">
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
