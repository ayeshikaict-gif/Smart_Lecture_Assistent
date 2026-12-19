import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Lightbulb, BookMarked, Quote } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  className?: string;
  dense?: boolean;
  notebook?: boolean;
}

// Helper to inspect plain text inside React nodes for smart academic callouts
const extractPlainText = (node: React.ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractPlainText).join(' ');
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    if (props && props.children) return extractPlainText(props.children);
  }
  return '';
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  className = '',
  dense = false,
  notebook = false,
}) => {
  if (!content) return null;

  return (
    <div className={`markdown-body select-text ${notebook ? 'reading-column' : ''} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1
              className={`font-heading font-bold text-[#192D35] tracking-tight border-b border-[#E8E5DC] pb-2.5 ${
                dense ? 'text-base mt-3 mb-2' : 'text-2xl mt-7 first:mt-0 mb-4'
              }`}
            >
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2
              className={`font-heading font-bold text-[#192D35] tracking-tight flex items-center gap-2.5 ${
                dense
                  ? 'text-sm mt-3 mb-1.5'
                  : 'text-lg mt-7 mb-3 pt-4 border-t border-[#EAE7DE] first:border-t-0 first:pt-0'
              }`}
            >
              <span className="w-1 h-4 rounded-full bg-[#A9BDAE] inline-block shrink-0" />
              <span>{children}</span>
            </h2>
          ),
          h3: ({ children }) => (
            <h3
              className={`font-heading font-semibold text-[#192D35] tracking-tight ${
                dense ? 'text-xs mt-2.5 mb-1' : 'text-base mt-5 mb-2'
              }`}
            >
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="font-heading text-xs font-bold text-[#66746F] mt-4 mb-1.5 uppercase tracking-wider">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p
              className={`text-[#26383E] ${
                dense ? 'text-xs leading-relaxed mb-2 last:mb-0' : 'text-[15px] leading-[1.75] mb-3.5'
              }`}
            >
              {children}
            </p>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-[#192D35]">{children}</strong>
          ),
          em: ({ children }) => (
            <em className="italic text-[#4E5E59]">{children}</em>
          ),
          ul: ({ children }) => (
            <ul
              className={`list-disc pl-5 text-[#26383E] ${
                dense ? 'text-xs space-y-1 my-2' : 'text-[15px] space-y-2 my-3.5'
              }`}
            >
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol
              className={`list-decimal pl-5 text-[#26383E] ${
                dense ? 'text-xs space-y-1 my-2' : 'text-[15px] space-y-2 my-3.5'
              }`}
            >
              {children}
            </ol>
          ),
          li: ({ children }) => {
            const plain = extractPlainText(children).trim();
            // Highlight definition-style or exam-focus bullets in notebook mode
            if (notebook && /^Exam\s*(Tip|Focus|Note|Strategy|Warning)/i.test(plain)) {
              return (
                <li className="list-none -ml-5 my-2.5 p-3.5 rounded-lg bg-[#FBF4EB] border border-[#E7CFAF] border-l-4 border-l-[#D6A875] text-sm leading-relaxed text-[#192D35]">
                  <div className="flex items-start gap-2.5">
                    <Lightbulb className="w-4 h-4 text-[#8A5E2E] shrink-0 mt-0.5" />
                    <div className="flex-1">{children}</div>
                  </div>
                </li>
              );
            }
            if (notebook && /^(Example|Lecturer's Verbal Explanation|Spoken Transcript Excerpt)/i.test(plain)) {
              return (
                <li className="list-none -ml-5 my-2.5 p-3.5 rounded-lg bg-[#FAF9F5] border border-[#E2DFD5] border-l-4 border-l-[#A9BDAE] text-sm leading-relaxed text-[#26383E]">
                  <div className="flex items-start gap-2.5">
                    <Quote className="w-4 h-4 text-[#4A6856] shrink-0 mt-0.5" />
                    <div className="flex-1">{children}</div>
                  </div>
                </li>
              );
            }
            return (
              <li className="leading-[1.7] pl-1 marker:text-[#869E8E]">
                {children}
              </li>
            );
          },
          blockquote: ({ children }) => {
            const plain = extractPlainText(children);
            const isExamTip = /exam|tip|focus|important|warning|pitfall/i.test(plain);
            if (isExamTip) {
              return (
                <blockquote className="my-4 rounded-lg bg-[#FBF4EB] border border-[#E7CFAF] border-l-4 border-l-[#D6A875] p-4 text-sm text-[#192D35]">
                  <div className="flex items-start gap-2.5">
                    <Lightbulb className="w-4 h-4 text-[#8A5E2E] shrink-0 mt-0.5" />
                    <div className="flex-1 [&>p]:mb-0 [&>p]:text-[#192D35]">{children}</div>
                  </div>
                </blockquote>
              );
            }
            return (
              <blockquote className="my-4 rounded-lg bg-[#EEF3F1] border border-[#D2DFDA] border-l-4 border-l-[#A9BDAE] p-4 text-sm text-[#192D35]">
                <div className="flex items-start gap-2.5">
                  <BookMarked className="w-4 h-4 text-[#4A6856] shrink-0 mt-0.5" />
                  <div className="flex-1 [&>p]:mb-0 [&>p]:text-[#192D35]">{children}</div>
                </div>
              </blockquote>
            );
          },
          hr: () => <hr className="my-6 border-t border-[#E8E5DC]" />,
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-lg border border-[#DDDAD0]">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#FAF9F5] border-b border-[#DDDAD0]">{children}</thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-[#EAE7DE] bg-white">{children}</tbody>
          ),
          tr: ({ children }) => (
            <tr className="hover:bg-[#FAF9F5] transition-colors">{children}</tr>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 font-heading font-semibold text-[#192D35] text-xs">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2.5 text-[#26383E] text-xs sm:text-sm">{children}</td>
          ),
          code: ({ children, className }) => {
            const isInline = !className;
            if (isInline) {
              return (
                <code className="px-1.5 py-0.5 rounded bg-[#EEF3F1] text-[#192D35] font-mono text-[12px] border border-[#D5E1DC]">
                  {children}
                </code>
              );
            }
            return (
              <pre className="my-4 p-4 rounded-lg bg-[#192D35] text-[#F4F2EA] font-mono text-xs overflow-x-auto leading-relaxed">
                <code>{children}</code>
              </pre>
            );
          },
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#192D35] underline decoration-[#A9BDAE] decoration-2 underline-offset-2 hover:decoration-[#D6A875] font-medium transition-colors"
            >
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
