import React, { useState } from 'react';
import { Settings as SettingsIcon, Key, Server, Database, Shield, CheckCircle2, Info, Sparkles } from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';

export const SettingsPage: React.FC = () => {
  const [savedSuccess, setSavedSuccess] = useState(false);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] tracking-tight">
          System Settings & AI Configuration
        </h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Configure AI speech recognition, LLM providers, and system parameters
        </p>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-700">
          <CheckCircle2 className="w-4 h-4" />
          <span>Configuration saved successfully.</span>
        </div>
      )}

      {/* AI Engine Status Card */}
      <Card>
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#20B8A6]" />
            <h3 className="text-sm font-bold text-[#172B4D]">AI Speech & Language Engine</h3>
          </div>
          <Badge variant="success">Engine Operational</Badge>
        </div>

        <p className="text-xs text-[#334155] leading-relaxed mb-4">
          Smart Lecture Assistant supports multiple AI providers for speech-to-text transcription (Whisper) and educational notes generation.
          The backend automatically connects to configured API keys or operates via the intelligent domain academic synthesis engine for instant zero-cost local testing.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs space-y-1">
            <span className="font-bold text-[#172B4D] block">OpenAI Whisper & GPT</span>
            <span className="text-[#64748B] text-[11px] block">Model: whisper-1 & gpt-4o-mini</span>
            <span className="text-emerald-600 font-semibold text-[11px]">Supported in backend</span>
          </div>

          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs space-y-1">
            <span className="font-bold text-[#172B4D] block">Groq Cloud Whisper</span>
            <span className="text-[#64748B] text-[11px] block">Model: whisper-large-v3</span>
            <span className="text-emerald-600 font-semibold text-[11px]">Supported in backend</span>
          </div>

          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs space-y-1">
            <span className="font-bold text-[#172B4D] block">Domain Academic Engine</span>
            <span className="text-[#64748B] text-[11px] block">Slide extraction & synthesis</span>
            <span className="text-emerald-600 font-semibold text-[11px]">Zero-cost local mode</span>
          </div>
        </div>
      </Card>

      {/* Backend Environment Setup Guide */}
      <Card>
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#F1F5F9]">
          <Key className="w-5 h-5 text-[#172B4D]" />
          <h3 className="text-sm font-bold text-[#172B4D]">API Keys & Security Configuration</h3>
        </div>

        <div className="p-4 bg-[#E8FAF8] border border-[#B8F0E8] rounded-xl text-xs text-[#1E293B] space-y-2 mb-4">
          <div className="flex items-center gap-2 text-[#159C8C] font-bold">
            <Shield className="w-4 h-4" />
            <span>Strict University Security Standards</span>
          </div>
          <p className="text-[11px] text-[#334155] leading-relaxed">
            In compliance with production software engineering standards, API keys are never exposed in frontend browser code or client bundles.
            Configure API keys securely in the backend <code className="bg-white px-1.5 py-0.5 rounded border border-[#CBD5E1]">backend/.env</code> file:
          </p>
        </div>

        <div className="bg-[#0E1D33] text-[#A6C5E2] font-mono text-xs p-4 rounded-xl space-y-1 overflow-x-auto">
          <p className="text-[#64748B]"># backend/.env</p>
          <p><span className="text-[#20B8A6]">OPENAI_API_KEY</span>=&quot;your-openai-api-key-here&quot;</p>
          <p><span className="text-[#20B8A6]">GROQ_API_KEY</span>=&quot;your-groq-api-key-here&quot;</p>
          <p><span className="text-[#20B8A6]">DATABASE_URL</span>=&quot;sqlite:///./smart_lecture.db&quot; <span className="text-[#64748B]"># Or postgresql://...</span></p>
        </div>
      </Card>

      {/* Database & Storage Status */}
      <Card>
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#F1F5F9]">
          <Database className="w-5 h-5 text-[#172B4D]" />
          <h3 className="text-sm font-bold text-[#172B4D]">Database & File Storage Architecture</h3>
        </div>

        <div className="space-y-3 text-xs text-[#334155]">
          <div className="flex items-center justify-between p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
            <div>
              <p className="font-bold text-[#172B4D]">Relational Database Engine</p>
              <p className="text-[11px] text-[#64748B]">SQLAlchemy ORM with Alembic schema migration support</p>
            </div>
            <Badge variant="teal">Active</Badge>
          </div>

          <div className="flex items-center justify-between p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
            <div>
              <p className="font-bold text-[#172B4D]">PDF Document Text Extraction</p>
              <p className="text-[11px] text-[#64748B]">PyPDF / PyMuPDF page-by-page slide parser</p>
            </div>
            <Badge variant="success">Operational</Badge>
          </div>

          <div className="flex items-center justify-between p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
            <div>
              <p className="font-bold text-[#172B4D]">Automated PDF Study Material Exporter</p>
              <p className="text-[11px] text-[#64748B]">ReportLab document generator for revision sheets & Q&A</p>
            </div>
            <Badge variant="success">Operational</Badge>
          </div>
        </div>
      </Card>
    </div>
  );
};
