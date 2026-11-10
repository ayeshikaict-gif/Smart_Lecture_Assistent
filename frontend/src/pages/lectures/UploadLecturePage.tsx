import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Mic, Presentation, FileText, CheckCircle2, AlertCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { api } from '../../services/api';
import { Lecture } from '../../types';

export const UploadLecturePage: React.FC = () => {
  const navigate = useNavigate();

  // Form states
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [lecturerName, setLecturerName] = useState('');
  const [lectureDate, setLectureDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');

  // Files
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [slideFile, setSlideFile] = useState<File | null>(null);

  // Status
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const validExts = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.webm', '.flac'];
      const fileExt = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!validExts.includes(fileExt)) {
        setError(`Unsupported audio format (${fileExt}). Please choose an MP3, WAV, or M4A file.`);
        return;
      }
      if (file.size > 500 * 1024 * 1024) {
        setError('Audio file size exceeds maximum limit of 500MB.');
        return;
      }
      setError(null);
      setAudioFile(file);
    }
  };

  const handleSlideChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        setError('Lecture slides must be in PDF format (.pdf).');
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        setError('Slide PDF file size exceeds 50MB limit.');
        return;
      }
      setError(null);
      setSlideFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please provide a lecture title.');
      return;
    }
    if (!subject.trim()) {
      setError('Please enter the subject or module name.');
      return;
    }
    if (!audioFile) {
      setError('Please upload a lecture audio recording.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('subject', subject.trim());
      if (lecturerName.trim()) formData.append('lecturer_name', lecturerName.trim());
      if (lectureDate) formData.append('lecture_date', lectureDate);
      if (description.trim()) formData.append('description', description.trim());
      formData.append('audio_file', audioFile);
      if (slideFile) formData.append('slide_file', slideFile);

      const createdLecture = await api.post<Lecture>('/lectures', formData);
      navigate(`/lectures/${createdLecture.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to upload lecture.';
      setError(msg);
      setIsLoading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg text-[#64748B] hover:text-[#172B4D] hover:bg-white border border-transparent hover:border-[#E2E8F0] transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] tracking-tight">
            Upload New Lecture
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Add audio recordings and slides to transcribe and generate unified study materials
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2.5 text-xs text-red-600">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Lecture Meta Information */}
        <Card>
          <h3 className="text-sm font-bold text-[#172B4D] mb-4 pb-2 border-b border-[#F1F5F9]">
            Lecture Details
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                Lecture Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Distributed Consensus & Raft Protocol"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-xs sm:text-sm p-3 bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] focus:border-[#20B8A6] text-[#1E293B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                  Subject / Module <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Distributed Systems"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full text-xs sm:text-sm p-2.5 bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                  Lecturer Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Prof. David Miller"
                  value={lecturerName}
                  onChange={(e) => setLecturerName(e.target.value)}
                  className="w-full text-xs sm:text-sm p-2.5 bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                  Lecture Date
                </label>
                <input
                  type="date"
                  value={lectureDate}
                  onChange={(e) => setLectureDate(e.target.value)}
                  className="w-full text-xs sm:text-sm p-2.5 bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                Description / Context Notes (Optional)
              </label>
              <textarea
                placeholder="Add any notes about this lecture session, topics to emphasize, or exam tips mentioned by the professor..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="w-full text-xs sm:text-sm p-3 bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] text-[#1E293B]"
              />
            </div>
          </div>
        </Card>

        {/* Upload Files Section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Audio Upload Dropzone */}
          <Card className="flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Mic className="w-4 h-4 text-[#20B8A6]" />
                <h4 className="text-xs font-bold text-[#172B4D] uppercase tracking-wider">
                  Lecture Recording <span className="text-red-500">*</span>
                </h4>
              </div>
              <p className="text-[11px] text-[#64748B] mb-3">
                Upload raw lecture audio. Supports MP3, WAV, M4A, AAC up to 500MB.
              </p>
            </div>

            <div className="relative border-2 border-dashed border-[#CBD5E1] hover:border-[#20B8A6] bg-[#F8FAFC] rounded-xl p-5 text-center transition-colors">
              <input
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.aac"
                onChange={handleAudioChange}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
              />
              {audioFile ? (
                <div className="flex flex-col items-center">
                  <CheckCircle2 className="w-8 h-8 text-[#16A34A] mb-1.5" />
                  <p className="text-xs font-bold text-[#172B4D] truncate max-w-[220px]">
                    {audioFile.name}
                  </p>
                  <span className="text-[11px] text-[#64748B] mt-0.5">
                    {formatFileSize(audioFile.size)}
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <Upload className="w-7 h-7 text-[#94A3B8] mb-1.5" />
                  <p className="text-xs font-semibold text-[#172B4D]">Choose Audio File</p>
                  <span className="text-[11px] text-[#94A3B8] mt-0.5">Click or drag & drop</span>
                </div>
              )}
            </div>
          </Card>

          {/* Slides PDF Dropzone */}
          <Card className="flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Presentation className="w-4 h-4 text-[#172B4D]" />
                <h4 className="text-xs font-bold text-[#172B4D] uppercase tracking-wider">
                  Lecture Slides (Optional PDF)
                </h4>
              </div>
              <p className="text-[11px] text-[#64748B] mb-3">
                Upload slides to integrate visual bullet points with spoken verbal explanations.
              </p>
            </div>

            <div className="relative border-2 border-dashed border-[#CBD5E1] hover:border-[#20B8A6] bg-[#F8FAFC] rounded-xl p-5 text-center transition-colors">
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleSlideChange}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
              />
              {slideFile ? (
                <div className="flex flex-col items-center">
                  <CheckCircle2 className="w-8 h-8 text-[#16A34A] mb-1.5" />
                  <p className="text-xs font-bold text-[#172B4D] truncate max-w-[220px]">
                    {slideFile.name}
                  </p>
                  <span className="text-[11px] text-[#64748B] mt-0.5">
                    {formatFileSize(slideFile.size)}
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <FileText className="w-7 h-7 text-[#94A3B8] mb-1.5" />
                  <p className="text-xs font-semibold text-[#172B4D]">Choose Slides PDF</p>
                  <span className="text-[11px] text-[#94A3B8] mt-0.5">Optional presentation slides</span>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Submit Button */}
        <div className="flex items-center justify-end gap-3 pt-4">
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
            Upload and Process Lecture
          </Button>
        </div>
      </form>
    </div>
  );
};
