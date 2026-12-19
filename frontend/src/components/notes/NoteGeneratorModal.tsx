import React, { useState } from 'react';
import { Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Note, NoteType } from '../../types';
import { api } from '../../services/api';

interface NoteGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  lectureId: number;
  lectureTitle: string;
  onNoteGenerated: (note: Note) => void;
}

const NOTE_TYPES: { id: NoteType; title: string; desc: string }[] = [
  { id: 'quick_summary', title: 'Quick Summary', desc: 'Concise executive overview and key takeaways.' },
  { id: 'short_notes', title: 'Short Notes', desc: 'High-yield bullet points for fast revision.' },
  { id: 'detailed_notes', title: 'Detailed Notes', desc: 'In-depth structured study guide with definitions & examples.' },
  { id: 'topic_wise', title: 'Topic-Wise Notes', desc: 'Modular breakdown organized by academic concept.' },
  { id: 'revision_notes', title: 'Revision Notes', desc: 'Exam cheat sheet, pitfalls, and review checklist.' },
];

export const NoteGeneratorModal: React.FC<NoteGeneratorModalProps> = ({
  isOpen,
  onClose,
  lectureId,
  lectureTitle,
  onNoteGenerated,
}) => {
  const [selectedType, setSelectedType] = useState<NoteType>('detailed_notes');
  const [instructions, setInstructions] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const created = await api.post<Note>(`/notes/generate/${lectureId}`, {
        note_type: selectedType,
        custom_instructions: instructions.trim() || undefined,
      });
      onNoteGenerated(created);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate study notes.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Generate Study Notes"
      subtitle={lectureTitle}
      maxWidth="lg"
    >
      <div className="space-y-5">
        {error && (
          <div className="p-3 bg-[#F9EAEA] border border-[#E8C5C5] rounded-lg flex items-center gap-2 text-xs text-[#9A3434]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {NOTE_TYPES.map((type) => {
            const isSelected = selectedType === type.id;
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => setSelectedType(type.id)}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#192D35] bg-[#EEF3F1]'
                    : 'border-[#DDDAD0] bg-white hover:bg-[#FAF9F5]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-heading text-xs font-bold text-[#192D35]">{type.title}</span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-[#2B5D42]" />}
                </div>
                <p className="text-[11px] text-[#66746F] leading-snug">{type.desc}</p>
              </button>
            );
          })}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
            Custom Focus or Instructions (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Emphasize definitions and spoken real-world examples"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            className="w-full text-sm px-3.5 py-2 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
          />
        </div>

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
            Generate Notes
          </Button>
        </div>
      </div>
    </Modal>
  );
};
