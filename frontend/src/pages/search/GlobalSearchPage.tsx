import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Clock } from 'lucide-react';
import { SearchResponse, SearchResultItem } from '../../types';
import { api } from '../../services/api';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Loader } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';

export const GlobalSearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const navigate = useNavigate();

  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const performSearch = async (q: string) => {
    if (!q.trim() || q.trim().length < 2) return;
    setIsLoading(true);
    setHasSearched(true);
    try {
      const res = await api.get<SearchResponse>(`/search?q=${encodeURIComponent(q.trim())}`);
      setResults(res.results);
      setTotalCount(res.count);
    } catch (err) {
      console.error(err);
      setResults([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      performSearch(initialQuery);
    }
  }, [initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length >= 2) {
      setSearchParams({ q: query.trim() });
      performSearch(query.trim());
    }
  };

  const getResultBadge = (type: string) => {
    switch (type) {
      case 'transcript':
        return <Badge variant="sage" size="sm">Spoken Transcript</Badge>;
      case 'note':
        return <Badge variant="amber" size="sm">Study Note</Badge>;
      default:
        return <Badge variant="mist" size="sm">Lecture</Badge>;
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="pb-5 border-b border-[#DDDAD0]">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#66746F]">
          Knowledge Index
        </p>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#192D35] tracking-tight mt-1">
          Search Across Lectures
        </h1>
        <p className="text-sm text-[#66746F] mt-1">
          Locate exact spoken explanations, technical definitions, and timestamps across your entire course archive.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white p-2 rounded-xl border border-[#DDDAD0] flex items-center gap-2 focus-within:border-[#192D35] transition-colors"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#66746F]" />
          <input
            type="text"
            placeholder="Search a concept, definition, term, or subject..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-transparent border-0 focus:outline-none text-[#192D35]"
          />
        </div>
        <Button type="submit" variant="primary" size="md">
          Search
        </Button>
      </form>

      {hasSearched && !isLoading && (
        <p className="text-xs text-[#66746F]">
          Found <strong className="text-[#192D35]">{totalCount}</strong> matching{' '}
          {totalCount === 1 ? 'reference' : 'references'} for &ldquo;{initialQuery || query}&rdquo;
        </p>
      )}

      {isLoading ? (
        <Loader label="Searching lecture transcripts and study notes..." />
      ) : hasSearched && results.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="No matches found"
          description="Try a broader concept, technical term, or subject name."
        />
      ) : (
        <div className="bg-white rounded-xl border border-[#DDDAD0] divide-y divide-[#EAE7DE] overflow-hidden">
          {results.map((item, idx) => (
            <div
              key={idx}
              onClick={() => {
                const target =
                  item.result_type === 'transcript' && item.timestamp_seconds !== undefined
                    ? `/lectures/${item.lecture_id}?tab=transcript&t=${Math.floor(item.timestamp_seconds)}`
                    : item.result_type === 'note'
                    ? `/lectures/${item.lecture_id}?tab=notes`
                    : `/lectures/${item.lecture_id}`;
                navigate(target);
              }}
              className="p-5 hover:bg-[#FAF9F5] transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  {getResultBadge(item.result_type)}
                  <span className="font-heading text-sm font-bold text-[#192D35]">
                    {item.lecture_title}
                  </span>
                  <span className="text-xs text-[#66746F]">&middot; {item.subject}</span>
                </div>

                <p className="text-sm text-[#26383E] leading-relaxed">
                  &ldquo;{item.snippet}&rdquo;
                </p>

                {item.timestamp_formatted && (
                  <div className="inline-flex items-center gap-1.5 text-xs text-[#4A6856] font-medium mt-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Jump to recording at {item.timestamp_formatted}</span>
                  </div>
                )}
              </div>

              <span className="text-xs font-semibold text-[#192D35] inline-flex items-center gap-1 shrink-0 group-hover:translate-x-0.5 transition-transform">
                Open <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
