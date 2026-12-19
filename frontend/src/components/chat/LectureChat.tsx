import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Sparkles,
  User,
  Trash2,
  MessageSquare,
} from 'lucide-react';
import { ChatMessage } from '../../types';
import { Button } from '../common/Button';
import { MarkdownRenderer } from '../common/MarkdownRenderer';
import { api } from '../../services/api';

interface LectureChatProps {
  lectureId?: number;
  lectureTitle?: string;
}

const GENERAL_STARTER_PROMPTS = [
  'Explain machine learning in simple terms.',
  'What is the difference between RAM and ROM?',
  'Explain recursion with a simple example.',
  'How does photosynthesis work step by step?',
];

export const LectureChat: React.FC<LectureChatProps> = ({
  lectureId,
  lectureTitle,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingHistory, setIsFetchingHistory] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const historyEndpoint = lectureId ? `/chat/lecture/${lectureId}/history` : '/chat/history';
  const askEndpoint = lectureId ? `/chat/lecture/${lectureId}` : '/chat/ask';

  const starterPrompts = lectureTitle
    ? [
        `Explain the main concepts of ${lectureTitle} simply.`,
        `Give me a quick summary of ${lectureTitle}.`,
        `Give a simple real-world example for ${lectureTitle}.`,
        'What are the key points I should remember for an exam?',
      ]
    : GENERAL_STARTER_PROMPTS;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    const fetchHistory = async () => {
      setIsFetchingHistory(true);
      try {
        const history = await api.get<ChatMessage[]>(historyEndpoint);
        setMessages(history);
      } catch (err) {
        console.error('Failed to load chat history:', err);
      } finally {
        setIsFetchingHistory(false);
      }
    };
    fetchHistory();
  }, [historyEndpoint]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSend = async (customText?: string) => {
    const text = (customText ?? inputQuery).trim();
    if (!text || isLoading) return;

    setInputQuery('');
    setIsLoading(true);

    const tempUserMsg: ChatMessage = {
      id: Date.now(),
      lecture_id: lectureId ?? null,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await api.post<{ user_message: ChatMessage; assistant_message: ChatMessage }>(
        askEndpoint,
        { content: text }
      );
      setMessages((prev) => {
        const filtered = prev.filter((m) => m.id !== tempUserMsg.id);
        return [...filtered, res.user_message, res.assistant_message];
      });
    } catch (err: unknown) {
      const errorText = err instanceof Error ? err.message : 'Failed to get an answer.';
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          lecture_id: lectureId ?? null,
          role: 'assistant',
          content: `Unable to answer right now: ${errorText}`,
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm('Clear this conversation?')) return;
    try {
      await api.delete(historyEndpoint);
      setMessages([]);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-[#DDDAD0] flex flex-col h-[640px] overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[#EAE7DE] flex items-center justify-between gap-3 bg-[#FAF9F5]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#192D35] text-[#A9BDAE] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="font-heading text-sm font-bold text-[#192D35] flex items-center gap-2">
              <span>AI Study Assistant</span>
              <span className="w-2 h-2 rounded-full bg-[#4A6856]" title="Online" />
            </h4>
            <p className="text-[11px] text-[#66746F] truncate">
              {lectureTitle
                ? `Ask any question about ${lectureTitle} or any study topic`
                : 'Ask any study question and get a simple, clear answer'}
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClearHistory}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#66746F] hover:text-[#A63A3A] px-2 py-1 rounded-md hover:bg-[#F9EAEA] transition-colors cursor-pointer shrink-0"
            title="Clear conversation"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        )}
      </div>

      {/* Conversation Stream */}
      <div className="flex-1 px-5 py-6 overflow-y-auto space-y-5 bg-[#FAF9F5]/60">
        {messages.length === 0 && !isFetchingHistory && (
          <div className="py-6 max-w-lg mx-auto">
            <div className="w-10 h-10 rounded-xl bg-[#EEF3F1] border border-[#D2DFDA] text-[#192D35] flex items-center justify-center mb-3">
              <MessageSquare className="w-5 h-5" />
            </div>
            <h5 className="font-heading text-base font-bold text-[#192D35]">
              Ask any question
            </h5>
            <p className="text-xs text-[#66746F] mt-1 mb-5 leading-relaxed">
              Type any study question below and the AI Study Assistant will give you a clear, simple answer.
            </p>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#66746F]">
                Try Asking
              </p>
              <div className="grid grid-cols-1 gap-2">
                {starterPrompts.map((prompt, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="w-full text-left px-3.5 py-2.5 bg-white hover:bg-[#EEF3F1] border border-[#DDDAD0] hover:border-[#A9BDAE] rounded-lg text-xs text-[#192D35] font-medium transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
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
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  isUser
                    ? 'bg-[#192D35] text-[#F4F2EA]'
                    : 'bg-[#DCE6E2] text-[#192D35] border border-[#C6D5CF]'
                }`}
              >
                {isUser ? <User className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
              </div>

              <div className="max-w-[88%] sm:max-w-[78%]">
                <div
                  className={`px-4 py-3 rounded-xl text-sm leading-relaxed ${
                    isUser
                      ? 'bg-[#192D35] text-[#F4F2EA]'
                      : 'bg-white text-[#192D35] border border-[#DDDAD0]'
                  }`}
                >
                  {isUser ? (
                    <div className="whitespace-pre-line">{msg.content}</div>
                  ) : (
                    <MarkdownRenderer content={msg.content} dense />
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-center gap-2.5 text-xs text-[#66746F] pl-10">
            <span className="inline-flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#192D35] animate-pulse" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#A9BDAE] animate-pulse [animation-delay:0.2s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#D6A875] animate-pulse [animation-delay:0.4s]" />
            </span>
            <span>Thinking...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3.5 bg-white border-t border-[#EAE7DE] flex items-center gap-2.5"
      >
        <input
          type="text"
          placeholder="Ask any question..."
          value={inputQuery}
          onChange={(e) => setInputQuery(e.target.value)}
          disabled={isLoading}
          aria-label="Ask AI Study Assistant"
          className="flex-1 text-sm px-3.5 py-2 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
        />
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={!inputQuery.trim() || isLoading}
          isLoading={isLoading}
          leftIcon={<Send className="w-3.5 h-3.5" />}
        >
          Ask
        </Button>
      </form>
    </div>
  );
};
