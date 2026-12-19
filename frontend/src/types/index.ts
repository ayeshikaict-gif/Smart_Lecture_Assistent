export interface User {
  id: number;
  email: string;
  full_name: string;
  university?: string;
  faculty_or_major?: string;
  is_active: boolean;
  created_at: string;
}

export interface ProcessingJob {
  id: number;
  stage: string;
  status: string;
  progress_percent: number;
  details?: string;
  created_at: string;
}

export interface Lecture {
  id: number;
  user_id: number;
  title: string;
  subject: string;
  lecturer_name?: string;
  lecture_date?: string;
  description?: string;
  audio_filename?: string;
  audio_size_bytes?: number;
  audio_duration_seconds?: number;
  slide_filename?: string;
  slide_page_count: number;
  slide_extracted_text?: string;
  status: string;
  progress: number;
  error_message?: string;
  created_at: string;
  updated_at: string;
  processing_jobs?: ProcessingJob[];
}

export interface TranscriptSegment {
  id: number;
  transcript_id: number;
  segment_index: number;
  start_time: number;
  end_time: number;
  speaker: string;
  text: string;
  slide_reference?: number;
}

export interface Transcript {
  id: number;
  lecture_id: number;
  full_text: string;
  language: string;
  word_count: number;
  created_at: string;
  updated_at: string;
  segments: TranscriptSegment[];
}

export type NoteType = 'quick_summary' | 'short_notes' | 'detailed_notes' | 'topic_wise' | 'revision_notes' | 'slide_comparison';

export interface Note {
  id: number;
  lecture_id: number;
  user_id: number;
  note_type: NoteType;
  title: string;
  content_markdown: string;
  slide_content?: string;
  spoken_content?: string;
  combined_content?: string;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export interface SlideComparisonItem {
  slide_number: number;
  slide_title: string;
  slide_content: string;
  spoken_explanation: string;
  combined_notes: string;
  has_additional_spoken_detail: boolean;
}

export interface SlideComparison {
  lecture_id: number;
  title: string;
  items: SlideComparisonItem[];
}

export type QuestionType = 'multiple_choice' | 'short_answer' | 'long_answer' | 'true_false';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Question {
  id: number;
  lecture_id: number;
  question_type: QuestionType;
  difficulty: Difficulty;
  question: string;
  options?: string[];
  correct_answer: string;
  explanation?: string;
  user_attempted_answer?: string;
  is_user_correct?: number; // 1 = correct, 0 = wrong, undefined = unattempted
  created_at: string;
}

export interface Citation {
  source_type: 'transcript' | 'slide';
  label: string;
  timestamp_seconds?: number;
  slide_page?: number;
  snippet: string;
}

export interface ChatMessage {
  id: number;
  lecture_id?: number | null;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
  created_at: string;
}

export interface DashboardStats {
  total_lectures: number;
  processed_lectures: number;
  total_study_notes: number;
  generated_questions: number;
  total_study_hours: number;
  total_subjects: number;
}

export interface Activity {
  id: number;
  action_type: string;
  description: string;
  lecture_id?: number;
  created_at: string;
}

export interface SearchResultItem {
  result_type: 'lecture' | 'transcript' | 'note';
  lecture_id: number;
  lecture_title: string;
  subject: string;
  snippet: string;
  timestamp_seconds?: number;
  timestamp_formatted?: string;
  match_field: string;
}

export interface SearchResponse {
  query: string;
  count: number;
  results: SearchResultItem[];
}
