import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Play, BookOpen, FileText, ArrowRight, Clock } from 'lucide-react';
import { SearchResponse, SearchResultItem } from '../../types';
import { api } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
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
      performSearch(initialQuery);
    }
  }, [initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setSearchParams({ q: query.trim() });
      performSearch(query.trim());
    }
  };

  const getResultBadge = (type: string) => {
    switch (type) {
      case 'transcript':
        return <Badge variant="teal">Spoken in Lecture</Badge>;
      case 'note':
        return <Badge variant="navy">Study Note</Badge>;
      default:
        return <Badge variant="success">Lecture Title</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] tracking-tight">
          Search Lecture Knowledge
        </h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Find exact explanations, spoken words, lecture concepts, and study notes
        </p>
      </div>

      {/* Big Search Input */}
      <form onSubmit={handleSubmit} className="bg-white p-3 rounded-2xl border border-[#E2E8F0] shadow-xs flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            placeholder="Type any word, concept, or formula to find where it was taught..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 text-sm bg-transparent border-0 focus:outline-none text-[#1E293B]"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 bg-[#20B8A6] hover:bg-[#159C8C] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          Search
        </button>
      </form>

      {/* Results Header */}
      {hasSearched && !isLoading && (
        <div className="flex items-center justify-between text-xs text-[#64748B] px-1">
          <span>
            Found <strong className="text-[#172B4D]">{totalCount}</strong> results for &ldquo;{query}&rdquo;
          </span>
        </div>
      )}

      {/* Results List */}
      {isLoading ? (
        <Loader label="Searching lecture audio transcripts and notes..." />
      ) : hasSearched && results.length === 0 ? (
        <EmptyState
          icon={<Search className="w-8 h-8" />}
          title="No results found"
          description="Try searching with a different keyword or topic."
        />
      ) : (
        <div className="space-y-3">
          {results.map((item, idx) => (
            <Card
              key={idx}
              hoverable
              className="cursor-pointer group flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              onClick={() => navigate(`/lectures/${item.lecture_id}`)}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  {getResultBadge(item.result_type)}
                  <span className="text-xs font-bold text-[#172B4D]">
                    {item.lecture_title}
                  </span>
                  <span className="text-[11px] text-[#64748B] bg-[#F1F5F9] px-2 py-0.2 rounded">
                    {item.subject}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                  &ldquo;{item.snippet}&rdquo;
                </p>

                {item.timestamp_formatted && (
                  <div className="flex items-center gap-1.5 text-[11px] text-[#20B8A6] font-semibold mt-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Spoken in audio recording @ {item.timestamp_formatted}</span>
                  </div>
                )}
              </div>

              <div className="self-end sm:self-center shrink-0">
                <span className="text-xs font-semibold text-[#20B8A6] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                  View in Lecture <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
