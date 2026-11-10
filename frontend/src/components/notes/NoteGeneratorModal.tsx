import React, { useState } from 'react';
import { Sparkles, FileText, CheckCircle2 } from 'lucide-react';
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
  { id: 'quick_summary', title: 'Quick Summary', desc: 'High-level executive overview and 5 bullet takeaways.' },
  { id: 'short_notes', title: 'Short Notes', desc: 'Concise review notes for rapid scanning before labs or tutorials.' },
  { id: 'detailed_notes', title: 'Detailed Notes', desc: 'Comprehensive academic study notes with full concepts and lecturer examples.' },
  { id: 'topic_wise', title: 'Topic-Wise Notes', desc: 'Modular breakdown analyzing each individual lecture topic sequentially.' },
  { id: 'revision_notes', title: 'Revision Notes', desc: 'Final exam revision guide with definitions, warnings, and checklists.' },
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
      const newNote = await api.post<Note>(`/notes/generate/${lectureId}`, {
        note_type: selectedType,
        custom_instructions: instructions.trim() || undefined,
      });
      onNoteGenerated(newNote);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate note.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Generate AI Study Notes" maxWidth="lg">
      <div className="space-y-5">
        <p className="text-xs text-[#64748B]">
          Select the type of study notes you wish to generate for <strong className="text-[#172B4D]">{lectureTitle}</strong>:
        </p>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {NOTE_TYPES.map((type) => {
            const isSelected = selectedType === type.id;
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => setSelectedType(type.id)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'border-[#20B8A6] bg-[#E8FAF8] ring-2 ring-[#20B8A6]/20'
                    : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#172B4D]">{type.title}</span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-[#20B8A6]" />}
                  </div>
                  <p className="text-[11px] text-[#64748B] leading-snug">{type.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#172B4D] mb-1">
            Custom Focus or Instructions (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Focus particularly on the real-world examples and trade-offs"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            className="w-full text-xs p-2.5 border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] focus:border-[#20B8A6]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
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
            Generate Study Notes
          </Button>
        </div>
      </div>
    </Modal>
  );
};
