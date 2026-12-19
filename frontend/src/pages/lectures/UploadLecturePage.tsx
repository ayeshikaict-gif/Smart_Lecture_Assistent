import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  Mic,
  Presentation,
  FileText,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  X,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../../components/common/Button';
import { api, API_BASE } from '../../services/api';
import { Lecture } from '../../types';

export const UploadLecturePage: React.FC = () => {
  const navigate = useNavigate();

  // Form states
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [lecturerName, setLecturerName] = useState('');
  const [lectureDate, setLectureDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');

  // Existing subjects for quick selection
  const [knownSubjects, setKnownSubjects] = useState<string[]>([]);

  // Files & drag states
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [slideFile, setSlideFile] = useState<File | null>(null);
  const [isDraggingAudio, setIsDraggingAudio] = useState(false);
  const [isDraggingSlide, setIsDraggingSlide] = useState(false);

  // Submission status
  const [isLoading, setIsLoading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Lecture[]>('/lectures')
      .then((list) => {
        const subs = Array.from(new Set(list.map((l) => l.subject).filter(Boolean))).slice(0, 6);
        setKnownSubjects(subs);
      })
      .catch(() => {
        // optional helper list
      });
  }, []);

  const validateAndSetAudio = (file: File) => {
    const validExts = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.webm', '.flac', '.mp4', '.mpeg', '.mpga', '.3gp'];
    const fileExt = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!validExts.includes(fileExt)) {
      setError(`Unsupported audio format (${fileExt}). Please upload MP3, WAV, M4A, AAC, OGG, OPUS, WEBM, or FLAC.`);
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      setError('Audio file size exceeds the 500 MB limit.');
      return;
    }
    setError(null);
    setAudioFile(file);
    if (!title.trim()) {
      const suggested = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      if (suggested.length >= 3) setTitle(suggested);
    }
  };

  const validateAndSetSlide = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Lecture slides must be in PDF format (.pdf).');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError('Slide PDF exceeds the 50 MB limit.');
      return;
    }
    setError(null);
    setSlideFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a clear title for this lecture.');
      return;
    }
    if (!subject.trim()) {
      setError('Please specify the subject or course module.');
      return;
    }
    if (!audioFile) {
      setError('Please attach the lecture audio recording.');
      return;
    }

    setIsLoading(true);
    setUploadPercent(0);
    setError(null);

    try {
      const token = localStorage.getItem('sla_token');
      const totalPayloadBytes = audioFile.size + (slideFile?.size || 0);
      const CHUNK_SIZE = 2 * 1024 * 1024; // 2 MB chunks (stays safely under Vercel's 4.5 MB limit)

      const extractXhrError = (xhr: XMLHttpRequest): string => {
        let detail = `Upload failed (HTTP ${xhr.status}).`;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (typeof parsed.detail === 'string' && parsed.detail) {
            detail = parsed.detail;
          } else if (Array.isArray(parsed.detail) && parsed.detail.length > 0) {
            detail = parsed.detail.map((d: { msg?: string }) => d.msg || 'Invalid input').join('; ');
          }
        } catch {
          const plain = (xhr.responseText || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
          if (plain) detail = `Upload failed (HTTP ${xhr.status}): ${plain.slice(0, 180)}`;
        }
        return detail;
      };

      let createdLecture: Lecture;

      if (totalPayloadBytes > 2.5 * 1024 * 1024) {
        // Chunked upload for recordings larger than 2.5 MB (works seamlessly on Vercel)
        const uploadId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        const totalChunks = Math.ceil(audioFile.size / CHUNK_SIZE);

        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
          const start = chunkIndex * CHUNK_SIZE;
          const end = Math.min(audioFile.size, start + CHUNK_SIZE);
          const slice = audioFile.slice(start, end);

          const chunkForm = new FormData();
          chunkForm.append('upload_id', uploadId);
          chunkForm.append('chunk_index', String(chunkIndex));
          chunkForm.append('chunk_file', slice, `chunk_${chunkIndex}`);

          await new Promise<void>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', `${API_BASE}/lectures/upload/chunk`);
            if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

            xhr.upload.onprogress = (ev) => {
              if (ev.lengthComputable) {
                const uploadedBytes = start + ev.loaded;
                setUploadPercent(Math.min(90, Math.round((uploadedBytes / audioFile.size) * 90)));
              }
            };

            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve();
              } else {
                reject(new Error(extractXhrError(xhr)));
              }
            };
            xhr.onerror = () => reject(new Error('Network error while uploading audio chunk.'));
            xhr.send(chunkForm);
          });
        }

        const completeForm = new FormData();
        completeForm.append('upload_id', uploadId);
        completeForm.append('title', title.trim());
        completeForm.append('subject', subject.trim());
        completeForm.append('audio_filename', audioFile.name);
        if (lecturerName.trim()) completeForm.append('lecturer_name', lecturerName.trim());
        if (lectureDate) completeForm.append('lecture_date', lectureDate);
        if (description.trim()) completeForm.append('description', description.trim());
        if (slideFile) completeForm.append('slide_file', slideFile);

        createdLecture = await new Promise<Lecture>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `${API_BASE}/lectures/upload/complete`);
          if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              setUploadPercent(100);
              try {
                resolve(JSON.parse(xhr.responseText));
              } catch {
                reject(new Error('Invalid server response after upload.'));
              }
            } else {
              reject(new Error(extractXhrError(xhr)));
            }
          };
          xhr.onerror = () => reject(new Error('Network error while finalizing lecture upload.'));
          xhr.send(completeForm);
        });
      } else {
        // Direct single-request upload for smaller recordings (<= 2.5 MB)
        const formData = new FormData();
        formData.append('title', title.trim());
        formData.append('subject', subject.trim());
        if (lecturerName.trim()) formData.append('lecturer_name', lecturerName.trim());
        if (lectureDate) formData.append('lecture_date', lectureDate);
        if (description.trim()) formData.append('description', description.trim());
        formData.append('audio_file', audioFile);
        if (slideFile) formData.append('slide_file', slideFile);

        createdLecture = await new Promise<Lecture>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `${API_BASE}/lectures`);
          if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              setUploadPercent(Math.round((ev.loaded / ev.total) * 100));
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                resolve(JSON.parse(xhr.responseText));
              } catch {
                reject(new Error('Invalid server response after upload.'));
              }
            } else {
              reject(new Error(extractXhrError(xhr)));
            }
          };

          xhr.onerror = () => reject(new Error('Network error while uploading lecture files.'));
          xhr.send(formData);
        });
      }

      navigate(`/lectures/${createdLecture.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to upload lecture.';
      setError(msg);
      setIsLoading(false);
      setUploadPercent(0);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3 pb-5 border-b border-[#DDDAD0]">
        <button
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="mt-1 p-2 rounded-lg text-[#66746F] hover:text-[#192D35] hover:bg-white border border-transparent hover:border-[#DDDAD0] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#66746F]">
            New Study Session
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#192D35] tracking-tight mt-0.5">
            Upload Lecture Recording
          </h1>
          <p className="text-sm text-[#66746F] mt-1">
            Attach your recorded audio and optional PDF slides. We will transcribe, align, and synthesize your notes automatically.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 bg-[#F9EAEA] border border-[#E8C5C5] rounded-xl flex items-start gap-3 text-sm text-[#9A3434]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="cursor-pointer" aria-label="Dismiss error">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Guided Form (8 columns) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Step 1: Lecture Metadata */}
          <section className="bg-white rounded-xl border border-[#DDDAD0] p-6">
            <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#EAE7DE]">
              <span className="w-6 h-6 rounded-full bg-[#192D35] text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <div>
                <h2 className="font-heading text-sm font-bold text-[#192D35]">Lecture Details</h2>
                <p className="text-xs text-[#66746F]">Name and categorize your recording for easy retrieval</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="lecture-title" className="block text-xs font-semibold text-[#192D35] mb-1.5">
                  Lecture Title <span className="text-[#A63A3A]">*</span>
                </label>
                <input
                  id="lecture-title"
                  type="text"
                  required
                  placeholder="e.g. Week 4 — Distributed Consensus & Raft Protocol"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full text-sm px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="lecture-subject" className="block text-xs font-semibold text-[#192D35] mb-1.5">
                    Subject / Module <span className="text-[#A63A3A]">*</span>
                  </label>
                  <input
                    id="lecture-subject"
                    type="text"
                    required
                    placeholder="e.g. Distributed Systems"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full text-sm px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                  />
                  {knownSubjects.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {knownSubjects.map((sub) => (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => setSubject(sub)}
                          className={`text-[11px] px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${
                            subject === sub
                              ? 'bg-[#DCE6E2] border-[#A9BDAE] text-[#192D35] font-medium'
                              : 'bg-[#FAF9F5] border-[#E8E5DC] text-[#66746F] hover:text-[#192D35]'
                          }`}
                        >
                          {sub}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="lecturer-name" className="block text-xs font-semibold text-[#192D35] mb-1.5">
                      Lecturer (Optional)
                    </label>
                    <input
                      id="lecturer-name"
                      type="text"
                      placeholder="e.g. Prof. Miller"
                      value={lecturerName}
                      onChange={(e) => setLecturerName(e.target.value)}
                      className="w-full text-sm px-3 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                    />
                  </div>
                  <div>
                    <label htmlFor="lecture-date" className="block text-xs font-semibold text-[#192D35] mb-1.5">
                      Lecture Date
                    </label>
                    <input
                      id="lecture-date"
                      type="date"
                      value={lectureDate}
                      onChange={(e) => setLectureDate(e.target.value)}
                      className="w-full text-sm px-3 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="lecture-desc" className="block text-xs font-semibold text-[#192D35] mb-1.5">
                  Session Context / Notes (Optional)
                </label>
                <textarea
                  id="lecture-desc"
                  rows={2}
                  placeholder="Optional topics covered or exam chapters related to this lecture..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-sm px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                />
              </div>
            </div>
          </section>

          {/* Step 2: Files Upload */}
          <section className="bg-white rounded-xl border border-[#DDDAD0] p-6">
            <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#EAE7DE]">
              <span className="w-6 h-6 rounded-full bg-[#192D35] text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <div>
                <h2 className="font-heading text-sm font-bold text-[#192D35]">Lecture Materials</h2>
                <p className="text-xs text-[#66746F]">Upload your audio recording and optional slide deck</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Audio Drag & Drop */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingAudio(true);
                }}
                onDragLeave={() => setIsDraggingAudio(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingAudio(false);
                  if (e.dataTransfer.files?.[0]) validateAndSetAudio(e.dataTransfer.files[0]);
                }}
                className={`relative rounded-xl border-2 border-dashed p-5 transition-colors flex flex-col justify-between min-h-[190px] ${
                  audioFile
                    ? 'border-[#A9BDAE] bg-[#EEF3F1]/60'
                    : isDraggingAudio
                    ? 'border-[#192D35] bg-[#DCE6E2]/50'
                    : 'border-[#C9C6BC] bg-[#FAF9F5] hover:border-[#A9BDAE]'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#192D35]">
                    <Mic className="w-4 h-4 text-[#4A6856]" />
                    Audio Recording <span className="text-[#A63A3A]">*</span>
                  </span>
                  {audioFile && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAudioFile(null);
                      }}
                      className="relative z-20 p-1 rounded text-[#66746F] hover:text-[#A63A3A] cursor-pointer"
                      aria-label="Remove audio file"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.webm,.flac,.mp4"
                  onChange={(e) => e.target.files?.[0] && validateAndSetAudio(e.target.files[0])}
                  aria-label="Upload audio recording"
                  className="absolute inset-0 opacity-0 cursor-pointer z-10"
                />

                {audioFile ? (
                  <div className="py-2">
                    <div className="flex items-center gap-2 text-[#2B5D42] mb-1">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-semibold">Audio attached</span>
                    </div>
                    <p className="text-sm font-semibold text-[#192D35] truncate">{audioFile.name}</p>
                    <p className="text-xs text-[#66746F] mt-0.5">{formatFileSize(audioFile.size)}</p>
                  </div>
                ) : (
                  <div className="text-center py-3">
                    <Upload className="w-6 h-6 mx-auto text-[#66746F] mb-2" />
                    <p className="text-xs font-semibold text-[#192D35]">
                      Drop audio here or click to browse
                    </p>
                    <p className="text-[11px] text-[#66746F] mt-1">
                      MP3, WAV, M4A, OGG &middot; up to 500 MB
                    </p>
                  </div>
                )}
              </div>

              {/* PDF Slide Drag & Drop */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingSlide(true);
                }}
                onDragLeave={() => setIsDraggingSlide(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingSlide(false);
                  if (e.dataTransfer.files?.[0]) validateAndSetSlide(e.dataTransfer.files[0]);
                }}
                className={`relative rounded-xl border-2 border-dashed p-5 transition-colors flex flex-col justify-between min-h-[190px] ${
                  slideFile
                    ? 'border-[#D6A875] bg-[#FBF4EB]/70'
                    : isDraggingSlide
                    ? 'border-[#192D35] bg-[#FBF4EB]'
                    : 'border-[#C9C6BC] bg-[#FAF9F5] hover:border-[#D6A875]'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#192D35]">
                    <Presentation className="w-4 h-4 text-[#8A5E2E]" />
                    Lecture Slides (Optional)
                  </span>
                  {slideFile && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSlideFile(null);
                      }}
                      className="relative z-20 p-1 rounded text-[#66746F] hover:text-[#A63A3A] cursor-pointer"
                      aria-label="Remove PDF slides"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => e.target.files?.[0] && validateAndSetSlide(e.target.files[0])}
                  aria-label="Upload lecture slides PDF"
                  className="absolute inset-0 opacity-0 cursor-pointer z-10"
                />

                {slideFile ? (
                  <div className="py-2">
                    <div className="flex items-center gap-2 text-[#8A5E2E] mb-1">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-semibold">PDF slides attached</span>
                    </div>
                    <p className="text-sm font-semibold text-[#192D35] truncate">{slideFile.name}</p>
                    <p className="text-xs text-[#66746F] mt-0.5">{formatFileSize(slideFile.size)}</p>
                  </div>
                ) : (
                  <div className="text-center py-3">
                    <FileText className="w-6 h-6 mx-auto text-[#66746F] mb-2" />
                    <p className="text-xs font-semibold text-[#192D35]">
                      Drop PDF slides or click to browse
                    </p>
                    <p className="text-[11px] text-[#66746F] mt-1">
                      Enables Slide vs. Spoken synthesis &middot; up to 50 MB
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Real Upload Progress Indicator */}
            {isLoading && (
              <div className="mt-5 p-4 rounded-lg bg-[#EEF3F1] border border-[#D2DFDA]">
                <div className="flex items-center justify-between text-xs font-semibold text-[#192D35] mb-2">
                  <span>
                    {uploadPercent < 100
                      ? 'Uploading lecture files securely...'
                      : 'Upload complete — initializing transcription pipeline...'}
                  </span>
                  <span>{uploadPercent}%</span>
                </div>
                <div className="w-full h-1.5 bg-[#DCE6E2] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#192D35] transition-all duration-200 rounded-full"
                    style={{ width: `${Math.max(8, uploadPercent)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Submit Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 mt-6 pt-5 border-t border-[#EAE7DE]">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/lectures')}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Upload &amp; Process Lecture
              </Button>
            </div>
          </section>
        </div>

        {/* Right Side Guide Column (4 columns) */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-[#FAF9F5] rounded-xl border border-[#DDDAD0] p-5">
            <h3 className="font-heading text-xs font-bold uppercase tracking-[0.12em] text-[#192D35] mb-3">
              Automatic Processing Pipeline
            </h3>
            <ol className="space-y-3 text-xs text-[#66746F]">
              {[
                ['Audio Preparation', 'FFmpeg validates and normalizes audio for browser playback and speech recognition.'],
                ['Speech-to-Text', 'Long recordings are transcribed in timestamped segments.'],
                ['Slide Extraction', 'Optional PDF slides are parsed page-by-page and aligned to spoken remarks.'],
                ['Study Materials', 'Structured summaries, detailed notes, and practice questions are generated automatically.'],
              ].map(([heading, desc], i) => (
                <li key={heading} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#DCE6E2] text-[#192D35] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-[#192D35]">{heading}</p>
                    <p className="leading-relaxed mt-0.5">{desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="bg-white rounded-xl border border-[#DDDAD0] p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#192D35] mb-1.5">
              <ShieldCheck className="w-4 h-4 text-[#4A6856]" />
              <span>Private Student Storage</span>
            </div>
            <p className="text-xs text-[#66746F] leading-relaxed">
              Your recordings, slides, and generated notes are stored exclusively under your account and are never shared with other students.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
};
