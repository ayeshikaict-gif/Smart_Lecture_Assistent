import React, { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Sparkles, Trash2, Play, Presentation, Clock } from 'lucide-react';
import { ChatMessage, Citation } from '../../types';
import { Button } from '../common/Button';
import { api } from '../../services/api';

interface LectureChatProps {
  lectureId: number;
  lectureTitle: string;
  onSeekAudio?: (seconds: number) => void;
}

const STARTER_PROMPTS = [
  "Explain the core concept in simple English.",
  "What did the lecturer explain about edge cases?",
  "What are the most likely topics to appear on the exam?",
  "Summarize the main takeaways from this lecture.",
];

export const LectureChat: React.FC<LectureChatProps> = ({
  lectureId,
  lectureTitle,
  onSeekAudio,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingHistory, setIsFetchingHistory] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    const fetchHistory = async () => {
      setIsFetchingHistory(true);
      try {
        const history = await api.get<ChatMessage[]>(`/chat/lecture/${lectureId}/history`);
        setMessages(history);
      } catch (err) {
        console.error(err);
      } finally {
        setIsFetchingHistory(false);
      }
    };
    fetchHistory();
  }, [lectureId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSend = async (queryToSend?: string) => {
    const text = (queryToSend || inputQuery).trim();
    if (!text || isLoading) return;

    setInputQuery('');
    // Optimistic user message
    const tempUserMsg: ChatMessage = {
      id: Date.now(),
      lecture_id: lectureId,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setIsLoading(true);

    try {
      const res = await api.post<{ user_message: ChatMessage; assistant_message: ChatMessage }>(
        `/chat/lecture/${lectureId}`,
        { content: text }
      );
      // Replace optimistic message and append assistant
      setMessages((prev) => {
        const filtered = prev.filter((m) => m.id !== tempUserMsg.id);
        return [...filtered, res.user_message, res.assistant_message];
      });
    } catch (err: unknown) {
      const errorText = err instanceof Error ? err.message : 'Failed to query assistant.';
      const errorMsg: ChatMessage = {
        id: Date.now() + 1,
        lecture_id: lectureId,
        role: 'assistant',
        content: `Error: ${errorText}`,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      await api.delete(`/chat/lecture/${lectureId}/history`);
      setMessages([]);
    } catch (err) {
      console.error(err);
    }
  };

  const formatSeconds = (sec?: number) => {
    if (sec === undefined || sec === null) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col h-[650px] overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#172B4D] text-white flex items-center justify-center">
            <Bot className="w-4 h-4 text-[#20B8A6]" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-[#172B4D] flex items-center gap-1.5">
              <span>Lecture AI Tutor</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </h4>
            <p className="text-[11px] text-[#64748B] truncate max-w-xs">
              Grounded exclusively in {lectureTitle}
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            onClick={handleClearHistory}
            className="text-xs text-[#64748B] hover:text-red-600 flex items-center gap-1 p-1 rounded-md transition-colors cursor-pointer"
            title="Clear Chat History"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        )}
      </div>

      {/* Messages area */}
      <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 bg-[#F7F9FC]">
        {messages.length === 0 && !isFetchingHistory && (
          <div className="py-8 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-[#E8FAF8] border border-[#B8F0E8] flex items-center justify-center mx-auto mb-3 text-[#20B8A6]">
              <Sparkles className="w-6 h-6" />
            </div>
            <h5 className="text-sm font-bold text-[#172B4D] mb-1">
              Ask questions about this lecture
            </h5>
            <p className="text-xs text-[#64748B] mb-5 leading-relaxed">
              Every answer is verified against your lecture recording transcript and uploaded slide materials.
            </p>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                Suggested Prompts
              </p>
              {STARTER_PROMPTS.map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(prompt)}
                  className="w-full text-left p-2.5 bg-white hover:bg-[#E8FAF8] border border-[#E2E8F0] hover:border-[#20B8A6] rounded-lg text-xs text-[#1E293B] transition-all cursor-pointer"
                >
                  &ldquo;{prompt}&rdquo;
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                  isUser
                    ? 'bg-[#20B8A6] text-white'
                    : 'bg-[#172B4D] text-white'
                }`}
              >
                {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
              </div>

              <div className={`max-w-[85%] sm:max-w-[75%] space-y-2`}>
                <div
                  className={`p-3.5 rounded-xl text-xs sm:text-sm leading-relaxed ${
                    isUser
                      ? 'bg-[#172B4D] text-white rounded-tr-none'
                      : 'bg-white text-[#1E293B] border border-[#E2E8F0] rounded-tl-none shadow-2xs whitespace-pre-line'
                  }`}
                >
                  {msg.content}
                </div>

                {/* Grounded Citations with Clickable Timestamps */}
                {!isUser && msg.citations && msg.citations.length > 0 && (
                  <div className="p-2.5 bg-white rounded-lg border border-[#E2E8F0] text-[11px] space-y-1.5 shadow-2xs">
                    <p className="font-semibold text-[#172B4D] flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#20B8A6]" />
                      <span>Verified Sources & References:</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {msg.citations.map((cite, cIdx) => (
                        <button
                          key={cIdx}
                          onClick={() => {
                            if (cite.timestamp_seconds !== undefined && cite.timestamp_seconds !== null && onSeekAudio) {
                              onSeekAudio(cite.timestamp_seconds);
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] transition-colors cursor-pointer ${
                            cite.source_type === 'transcript'
                              ? 'bg-[#EBF1FA] hover:bg-[#20B8A6] text-[#172B4D] hover:text-white border-[#D1DFFA]'
                              : 'bg-[#E8FAF8] text-[#159C8C] border-[#B8F0E8]'
                          }`}
                          title={cite.snippet}
                        >
                          {cite.source_type === 'transcript' ? (
                            <>
                              <Play className="w-2.5 h-2.5 fill-current" />
                              <span>{cite.label}</span>
                            </>
                          ) : (
                            <>
                              <Presentation className="w-2.5 h-2.5" />
                              <span>{cite.label}</span>
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-[#64748B] pl-10">
            <div className="w-2 h-2 rounded-full bg-[#20B8A6] animate-bounce" />
            <div className="w-2 h-2 rounded-full bg-[#20B8A6] animate-bounce [animation-delay:0.2s]" />
            <div className="w-2 h-2 rounded-full bg-[#20B8A6] animate-bounce [animation-delay:0.4s]" />
            <span>Analyzing lecture transcript and slide materials...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 sm:p-4 bg-white border-t border-[#E2E8F0] flex items-center gap-2"
      >
        <input
          type="text"
          placeholder="Ask a question about this lecture..."
          value={inputQuery}
          onChange={(e) => setInputQuery(e.target.value)}
          disabled={isLoading}
          className="flex-1 text-xs sm:text-sm px-3.5 py-2.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#20B8A6] focus:border-[#20B8A6] text-[#1E293B]"
        />
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={!inputQuery.trim() || isLoading}
          isLoading={isLoading}
          leftIcon={<Send className="w-4 h-4" />}
        >
          Ask
        </Button>
      </form>
    </div>
  );
};
