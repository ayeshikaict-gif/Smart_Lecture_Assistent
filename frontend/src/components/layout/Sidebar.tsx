import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Upload,
  FileText,
  HelpCircle,
  Bot,
  Search,
  Settings,
  User,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onCloseMobile }) => {
  const { logout, user } = useAuth();

  const navigationItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'My Lectures', path: '/lectures', icon: BookOpen },
    { name: 'Upload Lecture', path: '/upload', icon: Upload },
    { name: 'AI Notes', path: '/notes', icon: FileText },
    { name: 'Questions & Answers', path: '/questions', icon: HelpCircle },
    { name: 'AI Study Assistant', path: '/assistant', icon: Bot },
    { name: 'Search', path: '/search', icon: Search },
    { name: 'Settings', path: '/settings', icon: Settings },
    { name: 'Profile', path: '/profile', icon: User },
  ];

  return (
    <aside className="w-64 bg-[#172B4D] text-white flex flex-col h-full shrink-0 select-none">
      {/* Brand Logo Header */}
      <div className="px-6 py-5 border-b border-[#253E68] flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#20B8A6] flex items-center justify-center text-white shadow-xs">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-bold text-base tracking-tight leading-tight text-white">Smart Lecture</h1>
          <p className="text-[11px] text-[#A6C5E2] font-medium tracking-wide">ASSISTANT</p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A6C5E2]">
          Study Portal
        </div>
        {navigationItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#20B8A6] text-white shadow-xs'
                    : 'text-[#E2E8F0] hover:bg-[#253E68] hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* User Footer Profile & Logout */}
      <div className="p-4 border-t border-[#253E68] bg-[#0E1D33]/60">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#20B8A6]/20 border border-[#20B8A6]/40 flex items-center justify-center text-[#20B8A6] font-semibold text-xs shrink-0">
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'S'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{user?.full_name || 'Student'}</p>
              <p className="text-[11px] text-[#A6C5E2] truncate">{user?.university || 'University Student'}</p>
            </div>
          </div>
        </div>
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-red-200 hover:text-white hover:bg-red-900/40 rounded-lg transition-colors cursor-pointer border border-red-500/20"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};
