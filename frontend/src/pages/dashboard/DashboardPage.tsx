import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  HelpCircle,
  Clock,
  Upload,
  Bot,
  ArrowRight,
  Sparkles,
  Calendar,
  Layers,
  Activity as ActivityIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Loader } from '../../components/common/Loader';
import { EmptyState } from '../../components/common/EmptyState';
import { DashboardStats, Lecture, Activity } from '../../types';
import { api } from '../../services/api';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentLectures, setRecentLectures] = useState<Lecture[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      setIsLoading(true);
      try {
        const [statsData, lecturesData, activitiesData] = await Promise.all([
          api.get<DashboardStats>('/stats/dashboard'),
          api.get<Lecture[]>('/lectures'),
          api.get<Activity[]>('/stats/activities?limit=6'),
        ]);
        setStats(statsData);
        setRecentLectures(lecturesData.slice(0, 4));
        setActivities(activitiesData);
      } catch (err) {
        console.error('Failed to load dashboard:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  if (isLoading) {
    return <Loader label="Loading your personalized study dashboard..." />;
  }

  const statCards = [
    {
      title: 'Total Lectures',
      value: stats?.total_lectures ?? 0,
      icon: BookOpen,
      color: 'text-[#172B4D]',
      bgColor: 'bg-[#EBF1FA]',
    },
    {
      title: 'Processed Lectures',
      value: stats?.processed_lectures ?? 0,
      icon: CheckCircle2,
      color: 'text-[#16A34A]',
      bgColor: 'bg-[#DCFCE7]',
    },
    {
      title: 'Total Study Notes',
      value: stats?.total_study_notes ?? 0,
      icon: FileText,
      color: 'text-[#20B8A6]',
      bgColor: 'bg-[#E8FAF8]',
    },
    {
      title: 'Generated Questions',
      value: stats?.generated_questions ?? 0,
      icon: HelpCircle,
      color: 'text-[#D97706]',
      bgColor: 'bg-[#FEF3C7]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* 1. Welcome Section */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2E8F0] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="relative z-10">
          <span className="text-[11px] font-bold text-[#20B8A6] uppercase tracking-wider bg-[#E8FAF8] px-2.5 py-1 rounded-full border border-[#B8F0E8]">
            Study Dashboard
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172B4D] tracking-tight mt-2">
            Welcome back, {user?.full_name?.split(' ')[0] || 'Student'}!
          </h1>
          <p className="text-sm text-[#64748B] mt-1 max-w-xl">
            Your lectures, notes and study materials are ready to help you learn and prepare for examinations.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap gap-3">
          <Button
            variant="primary"
            onClick={() => navigate('/upload')}
            leftIcon={<Upload className="w-4 h-4" />}
          >
            Upload New Lecture
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate('/assistant')}
            leftIcon={<Bot className="w-4 h-4" />}
          >
            Ask AI Assistant
          </Button>
        </div>
      </div>

      {/* 2. Real Database Statistics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {statCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <Card key={i} className="flex items-center gap-4 p-5 hover:border-[#CBD5E1]">
              <div className={`w-12 h-12 rounded-xl ${card.bgColor} ${card.color} flex items-center justify-center shrink-0`}>
                <Icon className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#64748B] truncate">{card.title}</p>
                <p className="text-2xl font-black text-[#172B4D] mt-0.5 tracking-tight">{card.value}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* 3. Quick Actions Bar */}
      <div>
        <h3 className="text-sm font-bold text-[#172B4D] uppercase tracking-wider mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            to="/upload"
            className="p-4 bg-white rounded-xl border border-[#E2E8F0] hover:border-[#20B8A6] hover:shadow-xs transition-all flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-lg bg-[#E8FAF8] text-[#20B8A6] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <Upload className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-[#172B4D]">Upload New Lecture</span>
            <span className="text-[11px] text-[#64748B] mt-0.5">MP3 / WAV + Slides PDF</span>
          </Link>

          <Link
            to="/lectures"
            className="p-4 bg-white rounded-xl border border-[#E2E8F0] hover:border-[#20B8A6] hover:shadow-xs transition-all flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-lg bg-[#EBF1FA] text-[#172B4D] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <BookOpen className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-[#172B4D]">View My Lectures</span>
            <span className="text-[11px] text-[#64748B] mt-0.5">Browse all saved recordings</span>
          </Link>

          <Link
            to="/notes"
            className="p-4 bg-white rounded-xl border border-[#E2E8F0] hover:border-[#20B8A6] hover:shadow-xs transition-all flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-lg bg-[#E8FAF8] text-[#159C8C] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-[#172B4D]">Generate Study Notes</span>
            <span className="text-[11px] text-[#64748B] mt-0.5">Summaries & Revision notes</span>
          </Link>

          <Link
            to="/assistant"
            className="p-4 bg-white rounded-xl border border-[#E2E8F0] hover:border-[#20B8A6] hover:shadow-xs transition-all flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <Bot className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-[#172B4D]">Ask AI Assistant</span>
            <span className="text-[11px] text-[#64748B] mt-0.5">Lecture-grounded chatbot</span>
          </Link>
        </div>
      </div>

      {/* 4. Two-Column Layout: Recent Lectures & Recent User Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Lectures (2 columns) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#172B4D]">Recent Lectures</h3>
            <Link to="/lectures" className="text-xs font-semibold text-[#20B8A6] hover:underline flex items-center gap-1">
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentLectures.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="No lectures uploaded yet"
              description="Get started by uploading your first university lecture audio recording and optional slides."
              actionLabel="Upload Lecture"
              onAction={() => navigate('/upload')}
            />
          ) : (
            <div className="space-y-3">
              {recentLectures.map((lec) => (
                <div
                  key={lec.id}
                  onClick={() => navigate(`/lectures/${lec.id}`)}
                  className="bg-white rounded-xl border border-[#E2E8F0] p-4.5 shadow-xs hover:border-[#20B8A6] hover:shadow-sm transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-[#20B8A6] bg-[#E8FAF8] px-2 py-0.5 rounded-md border border-[#B8F0E8]">
                        {lec.subject}
                      </span>
                      {lec.status === 'completed' ? (
                        <Badge variant="success">Completed</Badge>
                      ) : lec.status === 'failed' ? (
                        <Badge variant="error">Failed</Badge>
                      ) : (
                        <Badge variant="teal">Processing {lec.progress}%</Badge>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-[#172B4D] truncate">{lec.title}</h4>
                    <div className="flex items-center gap-4 text-[11px] text-[#64748B] mt-1.5">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {lec.lecture_date ? new Date(lec.lecture_date).toLocaleDateString() : 'Recent'}
                      </span>
                      {lec.lecturer_name && (
                        <span>By {lec.lecturer_name}</span>
                      )}
                      {lec.slide_page_count > 0 && (
                        <span>{lec.slide_page_count} Slides</span>
                      )}
                    </div>
                  </div>

                  <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                    View
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activities (1 column) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#172B4D]">Recent Activity</h3>
            <span className="text-xs text-[#64748B] flex items-center gap-1">
              <ActivityIcon className="w-3.5 h-3.5 text-[#20B8A6]" /> Live Log
            </span>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs divide-y divide-[#F1F5F9]">
            {activities.length === 0 ? (
              <p className="text-xs text-[#64748B] text-center py-6">
                No recent activity recorded yet. Upload a lecture to begin!
              </p>
            ) : (
              activities.map((act) => (
                <div key={act.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start gap-2.5">
                    <span className="w-2 h-2 rounded-full bg-[#20B8A6] mt-1.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#1E293B] leading-snug">
                        {act.description}
                      </p>
                      <span className="text-[10px] text-[#94A3B8] mt-0.5 block">
                        {new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
