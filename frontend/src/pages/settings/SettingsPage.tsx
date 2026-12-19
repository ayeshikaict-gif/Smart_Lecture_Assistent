import React from 'react';
import { Key, Database, Shield, Cpu } from 'lucide-react';
import { Badge } from '../../components/common/Badge';

export const SettingsPage: React.FC = () => {
  return (
    <div className="max-w-4xl space-y-6">
      <div className="pb-5 border-b border-[#DDDAD0]">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#66746F]">
          Configuration
        </p>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#192D35] tracking-tight mt-1">
          System Settings
        </h1>
        <p className="text-sm text-[#66746F] mt-1">
          Overview of speech-to-text transcription, AI synthesis engines, and secure backend storage.
        </p>
      </div>

      {/* AI Engine Status */}
      <section className="bg-white rounded-xl border border-[#DDDAD0] p-6">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#EAE7DE]">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-[#192D35]" />
            <h2 className="font-heading text-sm font-bold text-[#192D35]">
              Speech &amp; Academic Synthesis Engines
            </h2>
          </div>
          <Badge variant="success" size="sm">Operational</Badge>
        </div>

        <p className="text-sm text-[#66746F] leading-relaxed mb-5">
          Smart Lecture Assistant supports cloud Whisper and LLM providers when configured on the backend, alongside its built-in FFmpeg + SpeechRecognition chunking pipeline for zero-cost local operation.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {[
            ['OpenAI Whisper & GPT', 'whisper-1 & gpt-4o-mini', 'Optional API key'],
            ['Groq Whisper & Llama', 'whisper-large-v3 & llama-3.3', 'Optional API key'],
            ['Local Academic Pipeline', 'FFmpeg + SpeechRecognition', 'Active default'],
          ].map(([name, detail, status]) => (
            <div key={name} className="p-4 rounded-lg bg-[#FAF9F5] border border-[#E8E5DC]">
              <p className="font-heading text-xs font-bold text-[#192D35]">{name}</p>
              <p className="text-xs text-[#66746F] mt-1">{detail}</p>
              <p className="text-[11px] font-semibold text-[#4A6856] mt-2">{status}</p>
            </div>
          ))}
        </div>
      </section>

      {/* API Keys Security */}
      <section className="bg-white rounded-xl border border-[#DDDAD0] p-6">
        <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-[#EAE7DE]">
          <Key className="w-4 h-4 text-[#192D35]" />
          <h2 className="font-heading text-sm font-bold text-[#192D35]">
            Backend Environment Configuration
          </h2>
        </div>

        <div className="p-4 rounded-lg bg-[#EEF3F1] border border-[#D2DFDA] mb-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#192D35] mb-1">
            <Shield className="w-4 h-4 text-[#4A6856]" />
            <span>Secret Key Isolation</span>
          </div>
          <p className="text-xs text-[#66746F] leading-relaxed">
            API credentials are never stored in browser code. Configure optional keys securely inside{' '}
            <code className="px-1.5 py-0.5 rounded bg-white border border-[#DDDAD0] text-[#192D35]">
              backend/.env
            </code>
            .
          </p>
        </div>

        <pre className="bg-[#192D35] text-[#DCE6E2] font-mono text-xs p-4 rounded-lg overflow-x-auto leading-relaxed">
{`# backend/.env
OPENAI_API_KEY="your-openai-api-key"
GROQ_API_KEY="your-groq-api-key"
DATABASE_URL="sqlite:///./smart_lecture.db"  # or postgresql://...`}
        </pre>
      </section>

      {/* Storage Architecture */}
      <section className="bg-white rounded-xl border border-[#DDDAD0] p-6">
        <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-[#EAE7DE]">
          <Database className="w-4 h-4 text-[#192D35]" />
          <h2 className="font-heading text-sm font-bold text-[#192D35]">
            Database &amp; Document Export Services
          </h2>
        </div>

        <div className="divide-y divide-[#EAE7DE]">
          {[
            ['Relational Database', 'SQLAlchemy ORM with Alembic migration support', 'Active'],
            ['PDF Slide Extraction', 'Page-by-page slide title and bullet extraction via PyPDF', 'Active'],
            ['PDF Study Exporter', 'ReportLab academic notes and exam sheets generator', 'Active'],
          ].map(([title, desc, badge]) => (
            <div key={title} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#192D35]">{title}</p>
                <p className="text-xs text-[#66746F]">{desc}</p>
              </div>
              <Badge variant="sage" size="sm">{badge}</Badge>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
