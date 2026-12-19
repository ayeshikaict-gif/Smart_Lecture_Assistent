import React from 'react';
import { LectureChat } from '../../components/chat/LectureChat';

export const AssistantHubPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Simple Header */}
      <div className="pb-5 border-b border-[#DDDAD0]">
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#192D35] tracking-tight">
          AI Study Assistant
        </h1>
        <p className="text-sm text-[#66746F] mt-1">
          Ask any question and get a simple, clear answer right away.
        </p>
      </div>

      {/* Direct Q&A Chat */}
      <LectureChat />
    </div>
  );
};
