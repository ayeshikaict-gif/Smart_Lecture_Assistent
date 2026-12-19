import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Award,
  ListChecks,
  Layers,
  Eye,
  EyeOff,
  Trash2,
} from 'lucide-react';
import { Question } from '../../types';
import { api } from '../../services/api';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { MarkdownRenderer } from '../common/MarkdownRenderer';

interface PracticeSessionProps {
  questions: Question[];
  onQuestionDeleted?: (id: number) => void;
  onAttempted?: (id: number, isCorrect: boolean, chosenAnswer: string) => void;
  onAttemptReset?: (id: number) => void;
}

export const PracticeSession: React.FC<PracticeSessionProps> = ({
  questions,
  onQuestionDeleted,
  onAttempted,
  onAttemptReset,
}) => {
  const [mode, setMode] = useState<'focus' | 'list'>('focus');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [draftAnswers, setDraftAnswers] = useState<Record<number, string>>({});
  const [editingIds, setEditingIds] = useState<Record<number, boolean>>({});
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<Record<number, string>>({});
  const [showSummary, setShowSummary] = useState(false);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const matchType = typeFilter === 'all' || q.question_type === typeFilter;
      const matchDiff = difficultyFilter === 'all' || q.difficulty === difficultyFilter;
      return matchType && matchDiff;
    });
  }, [questions, typeFilter, difficultyFilter]);

  const safeIndex = Math.min(currentIndex, Math.max(0, filteredQuestions.length - 1));
  const activeQuestion = filteredQuestions[safeIndex];

  const attemptedInFilter = filteredQuestions.filter((q) => q.user_attempted_answer).length;
  const correctInFilter = filteredQuestions.filter((q) => q.is_user_correct === 1).length;

  const getTypeLabel = (t: string) => {
    switch (t) {
      case 'multiple_choice': return 'Multiple Choice';
      case 'true_false': return 'True / False';
      case 'short_answer': return 'Short Answer';
      case 'long_answer': return 'Long Answer';
      default: return 'Practice';
    }
  };

  const getDifficultyBadge = (diff: string) => {
    if (diff === 'easy') return <Badge variant="success" size="sm">Easy</Badge>;
    if (diff === 'hard') return <Badge variant="error" size="sm">Hard</Badge>;
    return <Badge variant="amber" size="sm">Medium</Badge>;
  };

  const handleSubmitAnswer = async (q: Question, answerOverride?: string) => {
    const answer = (answerOverride ?? draftAnswers[q.id] ?? q.user_attempted_answer ?? '').trim();
    if (!answer) return;

    setSubmittingId(q.id);
    setSubmitError((prev) => ({ ...prev, [q.id]: '' }));
    try {
      const res = await api.post<{ is_correct: boolean; correct_answer: string; explanation: string }>(
        `/questions/${q.id}/attempt`,
        { answer }
      );
      setEditingIds((prev) => ({ ...prev, [q.id]: false }));
      setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
      if (onAttempted) onAttempted(q.id, res.is_correct, answer);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit answer.';
      setSubmitError((prev) => ({ ...prev, [q.id]: msg }));
      console.error('Failed to submit answer:', err);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleResetAttempt = async (q: Question) => {
    setSubmittingId(q.id);
    setSubmitError((prev) => ({ ...prev, [q.id]: '' }));
    // Clear UI state immediately so previous selection, verdict, and answer box vanish cleanly
    setDraftAnswers((prev) => ({ ...prev, [q.id]: '' }));
    setEditingIds((prev) => ({ ...prev, [q.id]: true }));
    setRevealedIds((prev) => ({ ...prev, [q.id]: false }));
    try {
      await api.delete(`/questions/${q.id}/attempt`);
      if (onAttemptReset) onAttemptReset(q.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reset attempt.';
      setSubmitError((prev) => ({ ...prev, [q.id]: msg }));
      console.error('Failed to reset attempt:', err);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDelete = async (qId: number) => {
    try {
      await api.delete(`/questions/${qId}`);
      if (onQuestionDeleted) onQuestionDeleted(qId);
    } catch (err) {
      console.error('Failed to delete question:', err);
    }
  };

  const handleResetFilters = () => {
    setTypeFilter('all');
    setDifficultyFilter('all');
    setCurrentIndex(0);
    setShowSummary(false);
  };

  const renderInteractiveQuestion = (q: Question, displayIdx: number) => {
    const isEditing = !!editingIds[q.id];
    const hasDraft = Object.prototype.hasOwnProperty.call(draftAnswers, q.id);
    const chosen = hasDraft ? draftAnswers[q.id] : (q.user_attempted_answer ?? '');
    const isSubmitted = !!q.user_attempted_answer && !isEditing;
    const isCorrect = q.is_user_correct === 1;
    const isRevealed =
      Object.prototype.hasOwnProperty.call(revealedIds, q.id)
        ? revealedIds[q.id]
        : isSubmitted;
    const isBusy = submittingId === q.id;

    // Build effective options for True/False if backend didn't attach options array
    const options =
      q.options && q.options.length > 0
        ? q.options
        : q.question_type === 'true_false'
        ? ['True', 'False']
        : [];

    const isChoiceQuestion = options.length > 0;

    return (
      <div key={q.id} className="bg-white rounded-xl border border-[#DDDAD0] overflow-hidden">
        {/* Question Header */}
        <div className="px-6 py-4 bg-[#FAF9F5] border-b border-[#EAE7DE] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-heading text-xs font-bold text-[#192D35] bg-[#DCE6E2] px-2.5 py-1 rounded-md">
              Question {displayIdx + 1}
              {mode === 'focus' ? ` of ${filteredQuestions.length}` : ''}
            </span>
            <Badge variant="neutral" size="sm">{getTypeLabel(q.question_type)}</Badge>
            {getDifficultyBadge(q.difficulty)}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRevealedIds((prev) => ({ ...prev, [q.id]: !isRevealed }))}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#66746F] hover:text-[#192D35] px-2 py-1 rounded-md hover:bg-[#DCE6E2]/50 transition-colors cursor-pointer"
            >
              {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{isRevealed ? 'Hide Solution' : 'Reveal Answer'}</span>
            </button>
            {onQuestionDeleted && (
              <button
                type="button"
                onClick={() => handleDelete(q.id)}
                className="p-1.5 rounded-md text-[#8B9792] hover:text-[#A63A3A] hover:bg-[#F9EAEA] transition-colors cursor-pointer"
                title="Delete question"
                aria-label="Delete question"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Question Body */}
        <div className="p-6 sm:p-7 space-y-5">
          <div className="font-heading text-base sm:text-lg font-bold text-[#192D35] leading-relaxed">
            <MarkdownRenderer content={q.question} />
          </div>

          {/* Choice Input (MCQ / True-False) */}
          {isChoiceQuestion ? (
            <div className="space-y-2.5">
              {options.map((opt, idx) => {
                const isSelected = chosen === opt;
                const matchesCorrect =
                  opt.toLowerCase() === q.correct_answer.toLowerCase() ||
                  q.correct_answer.toLowerCase().startsWith(opt.charAt(0).toLowerCase() + ')') ||
                  q.correct_answer.toLowerCase().startsWith(opt.charAt(0).toLowerCase() + '.');

                let stateClasses = 'border-[#DDDAD0] bg-white hover:bg-[#FAF9F5] hover:border-[#A9BDAE]';
                if (isRevealed && matchesCorrect) {
                  stateClasses = 'border-[#4A6856] bg-[#E6EFEA] text-[#192D35]';
                } else if (isSubmitted && isSelected && !isCorrect) {
                  stateClasses = 'border-[#A63A3A] bg-[#F9EAEA] text-[#9A3434]';
                } else if (isSelected) {
                  stateClasses = 'border-[#192D35] bg-[#EEF3F1] text-[#192D35]';
                }

                return (
                  <label
                    key={idx}
                    className={`flex items-start gap-3 p-3.5 rounded-lg border text-sm transition-colors cursor-pointer ${stateClasses}`}
                  >
                    <input
                      type="radio"
                      name={`practice_q_${q.id}`}
                      checked={isSelected}
                      onChange={() => {
                        setDraftAnswers((prev) => ({ ...prev, [q.id]: opt }));
                        setEditingIds((prev) => ({ ...prev, [q.id]: true }));
                        setRevealedIds((prev) => ({ ...prev, [q.id]: false }));
                      }}
                      disabled={isBusy}
                      className="mt-1 accent-[#192D35]"
                    />
                    <span className="flex-1 leading-relaxed">{opt}</span>
                    {isRevealed && matchesCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-[#2B5D42] shrink-0 mt-0.5" />
                    )}
                    {isSubmitted && isSelected && !isCorrect && (
                      <XCircle className="w-4 h-4 text-[#A63A3A] shrink-0 mt-0.5" />
                    )}
                  </label>
                );
              })}

              <div className="pt-2 flex flex-wrap items-center gap-3">
                {!isSubmitted ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={!chosen || isBusy}
                    isLoading={isBusy}
                    onClick={() => handleSubmitAnswer(q, chosen)}
                  >
                    Submit Answer
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    isLoading={isBusy}
                    onClick={() => handleResetAttempt(q)}
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  >
                    Try Again (Clear Answer)
                  </Button>
                )}
                {submitError[q.id] && (
                  <span className="text-xs font-medium text-[#A63A3A]">{submitError[q.id]}</span>
                )}
              </div>

              {isSubmitted && (
                <div
                  className={`mt-2 px-4 py-3 rounded-lg border text-sm font-semibold flex items-center gap-2 ${
                    isCorrect
                      ? 'bg-[#E6EFEA] border-[#B6D2C0] text-[#2B5D42]'
                      : 'bg-[#F9EAEA] border-[#E6BFBF] text-[#9A3434]'
                  }`}
                >
                  {isCorrect ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Correct! Great job.</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Incorrect — check the correct answer and explanation below.</span>
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Short / Long Answer Composer */
            <div className="space-y-3">
              <textarea
                rows={q.question_type === 'long_answer' ? 5 : 3}
                value={chosen}
                onChange={(e) => {
                  setDraftAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                  if (isSubmitted) {
                    setEditingIds((prev) => ({ ...prev, [q.id]: true }));
                    setRevealedIds((prev) => ({ ...prev, [q.id]: false }));
                  }
                }}
                placeholder={
                  q.question_type === 'long_answer'
                    ? 'Write a structured academic response covering definitions, mechanisms, and examples...'
                    : 'Write your concise study answer here...'
                }
                className="w-full text-sm p-3.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35] leading-relaxed"
              />
              <div className="flex flex-wrap items-center gap-3">
                {!isSubmitted ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={!chosen.trim() || isBusy}
                    isLoading={isBusy}
                    onClick={() => handleSubmitAnswer(q, chosen)}
                  >
                    Submit Answer
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    isLoading={isBusy}
                    onClick={() => handleResetAttempt(q)}
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  >
                    Try Again (Clear Answer)
                  </Button>
                )}
                {submitError[q.id] && (
                  <span className="text-xs font-medium text-[#A63A3A]">{submitError[q.id]}</span>
                )}
              </div>

              {isSubmitted && (
                <div
                  className={`mt-2 px-4 py-3 rounded-lg border text-sm font-semibold flex items-center gap-2 ${
                    isCorrect
                      ? 'bg-[#E6EFEA] border-[#B6D2C0] text-[#2B5D42]'
                      : 'bg-[#FBF4EB] border-[#E7CFAF] text-[#8A5E2E]'
                  }`}
                >
                  {isCorrect ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Correct! Your answer matches the key points.</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Needs review — compare your response with the reference answer below.</span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Solution & Academic Explanation Box */}
          {isRevealed && (
            <div className="mt-4 p-4 rounded-lg bg-[#FAF9F5] border border-[#DDDAD0] border-l-4 border-l-[#A9BDAE] space-y-2">
              <div className="flex items-start gap-2 text-xs font-bold text-[#192D35]">
                <CheckCircle2 className="w-4 h-4 text-[#2B5D42] shrink-0 mt-0.5" />
                <div>
                  <span className="uppercase tracking-wider text-[11px] text-[#4A6856] block">
                    Reference Answer
                  </span>
                  <span className="text-sm font-semibold text-[#192D35]">{q.correct_answer}</span>
                </div>
              </div>

              {q.explanation && (
                <div className="pt-2 border-t border-[#EAE7DE] text-xs sm:text-sm text-[#26383E] leading-relaxed">
                  <span className="font-semibold text-[#192D35] block mb-1 text-xs uppercase tracking-wider">
                    Explanation
                  </span>
                  <MarkdownRenderer content={q.explanation} dense />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Practice Controls Bar: Filters + Progress + Mode Switcher */}
      <div className="bg-white rounded-xl border border-[#DDDAD0] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCurrentIndex(0);
              setShowSummary(false);
            }}
            aria-label="Filter by question type"
            className="text-xs font-medium text-[#192D35] bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg px-3 py-1.5 focus:outline-none focus:border-[#192D35] cursor-pointer"
          >
            <option value="all">All Question Types</option>
            <option value="multiple_choice">Multiple Choice (MCQ)</option>
            <option value="true_false">True / False</option>
            <option value="short_answer">Short Answer</option>
            <option value="long_answer">Long Answer</option>
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => {
              setDifficultyFilter(e.target.value);
              setCurrentIndex(0);
              setShowSummary(false);
            }}
            aria-label="Filter by difficulty"
            className="text-xs font-medium text-[#192D35] bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg px-3 py-1.5 focus:outline-none focus:border-[#192D35] cursor-pointer"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <span className="text-xs text-[#66746F] pl-1">
            <strong className="text-[#192D35]">{attemptedInFilter}</strong>/{filteredQuestions.length} attempted
            {attemptedInFilter > 0 && (
              <>
                {' '}&middot; <strong className="text-[#2B5D42]">{correctInFilter}</strong> correct
              </>
            )}
          </span>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex items-center bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg p-0.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => {
              setMode('focus');
              setShowSummary(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              mode === 'focus' ? 'bg-[#192D35] text-white' : 'text-[#66746F] hover:text-[#192D35]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Focus Mode
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('list');
              setShowSummary(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              mode === 'list' ? 'bg-[#192D35] text-white' : 'text-[#66746F] hover:text-[#192D35]'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            All Questions
          </button>
        </div>
      </div>

      {/* Empty Filter Match */}
      {filteredQuestions.length === 0 ? (
        <div className="bg-[#FAF9F5] rounded-xl border border-dashed border-[#C9C6BC] p-10 text-center">
          <p className="font-heading text-sm font-bold text-[#192D35]">
            No questions match the selected filters
          </p>
          <p className="text-xs text-[#66746F] mt-1 mb-4">
            Try switching back to all formats or generating additional practice questions.
          </p>
          <Button variant="outline" size="sm" onClick={handleResetFilters}>
            Reset Filters
          </Button>
        </div>
      ) : mode === 'focus' && showSummary ? (
        /* Practice Completion Summary */
        <div className="bg-white rounded-xl border border-[#DDDAD0] p-8 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-xl bg-[#EEF3F1] border border-[#C6D5CF] text-[#192D35] flex items-center justify-center mx-auto mb-4">
            <Award className="w-6 h-6" />
          </div>
          <h3 className="font-heading text-xl font-bold text-[#192D35]">
            Practice Session Summary
          </h3>
          <p className="text-sm text-[#66746F] mt-1">
            You reviewed {filteredQuestions.length} practice {filteredQuestions.length === 1 ? 'question' : 'questions'}.
          </p>

          <div className="grid grid-cols-3 gap-3 my-6 text-left">
            <div className="p-3.5 rounded-lg bg-[#FAF9F5] border border-[#EAE7DE]">
              <p className="text-[11px] text-[#66746F]">Attempted</p>
              <p className="font-heading text-xl font-bold text-[#192D35] mt-0.5">
                {attemptedInFilter}/{filteredQuestions.length}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#E6EFEA] border border-[#C5DBC8]">
              <p className="text-[11px] text-[#2B5D42]">Correct</p>
              <p className="font-heading text-xl font-bold text-[#2B5D42] mt-0.5">
                {correctInFilter}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#FBF4EB] border border-[#E7CFAF]">
              <p className="text-[11px] text-[#8A5E2E]">Accuracy</p>
              <p className="font-heading text-xl font-bold text-[#8A5E2E] mt-0.5">
                {attemptedInFilter > 0 ? Math.round((correctInFilter / attemptedInFilter) * 100) : 0}%
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setShowSummary(false);
                setCurrentIndex(0);
              }}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Review From Question 1
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setShowSummary(false);
                setMode('list');
              }}
            >
              View All With Answers
            </Button>
          </div>
        </div>
      ) : mode === 'focus' && activeQuestion ? (
        /* One-Question-at-a-Time Focus View */
        <div className="space-y-4">
          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#66746F]">
              <span>
                Progress: Question <strong className="text-[#192D35]">{safeIndex + 1}</strong> of{' '}
                {filteredQuestions.length}
              </span>
              <span>
                {Math.round(((safeIndex + 1) / filteredQuestions.length) * 100)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#E4E1D8] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#A9BDAE] rounded-full transition-all duration-200"
                style={{ width: `${((safeIndex + 1) / filteredQuestions.length) * 100}%` }}
              />
            </div>
          </div>

          {renderInteractiveQuestion(activeQuestion, safeIndex)}

          {/* Stepper Footer */}
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={safeIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              leftIcon={<ChevronLeft className="w-4 h-4" />}
            >
              Previous
            </Button>

            {/* Quick question number dots */}
            <div className="hidden sm:flex items-center gap-1.5 flex-wrap justify-center">
              {filteredQuestions.slice(0, 12).map((qItem, idx) => {
                const isCurrent = idx === safeIndex;
                const answered = !!qItem.user_attempted_answer;
                const right = qItem.is_user_correct === 1;
                return (
                  <button
                    key={qItem.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`w-7 h-7 rounded-md text-xs font-semibold transition-colors cursor-pointer border ${
                      isCurrent
                        ? 'bg-[#192D35] text-white border-[#192D35]'
                        : answered && right
                        ? 'bg-[#E6EFEA] text-[#2B5D42] border-[#C5DBC8]'
                        : answered
                        ? 'bg-[#F9EAEA] text-[#9A3434] border-[#E8C5C5]'
                        : 'bg-white text-[#66746F] border-[#DDDAD0] hover:border-[#A9BDAE]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {safeIndex < filteredQuestions.length - 1 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1))}
                rightIcon={<ChevronRight className="w-4 h-4" />}
              >
                Next Question
              </Button>
            ) : (
              <Button
                variant="sage"
                size="sm"
                onClick={() => setShowSummary(true)}
                rightIcon={<Award className="w-4 h-4" />}
              >
                Finish &amp; Summary
              </Button>
            )}
          </div>
        </div>
      ) : (
        /* List View */
        <div className="space-y-4">
          {filteredQuestions.map((q, idx) => renderInteractiveQuestion(q, idx))}
        </div>
      )}
    </div>
  );
};
