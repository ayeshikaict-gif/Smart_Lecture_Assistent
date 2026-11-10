import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu, Search, User as UserIcon, LogOut, Settings as SettingsIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface TopbarProps {
  onToggleMobileMenu: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onToggleMobileMenu }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Derive page title from route
  const getPageTitle = () => {
    const path = location.pathname;
    if (path.startsWith('/dashboard')) return 'Dashboard Overview';
    if (path.startsWith('/lectures/')) return 'Lecture Workspace';
    if (path.startsWith('/lectures')) return 'My Lectures';
    if (path.startsWith('/upload')) return 'Upload New Lecture';
    if (path.startsWith('/notes')) return 'AI Study Notes Hub';
    if (path.startsWith('/questions')) return 'Questions & Exam Practice';
    if (path.startsWith('/assistant')) return 'AI Study Assistant';
    if (path.startsWith('/search')) return 'Search Lecture Knowledge';
    if (path.startsWith('/settings')) return 'System Settings';
    if (path.startsWith('/profile')) return 'My Profile';
    return 'Smart Lecture Assistant';
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between z-20 shrink-0">
      {/* Left: Mobile hamburger & Page Title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobileMenu}
          className="md:hidden p-2 rounded-lg text-[#64748B] hover:text-[#172B4D] hover:bg-[#F1F5F9] transition-colors"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h2 className="text-base sm:text-lg font-bold text-[#172B4D] tracking-tight">
          {getPageTitle()}
        </h2>
      </div>

      {/* Middle: Quick Search */}
      <form onSubmit={handleSearchSubmit} className="hidden sm:flex items-center flex-1 max-w-md mx-6">
        <div className="relative w-full">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search lectures, topics, spoken words..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs sm:text-sm bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#20B8A6]/40 focus:border-[#20B8A6] text-[#1E293B] transition-all"
          />
        </div>
      </form>

      {/* Right: User Avatar & Dropdown */}
      <div className="relative flex items-center gap-2">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[#F1F5F9] transition-colors cursor-pointer"
        >
          <div className="w-8 h-8 rounded-full bg-[#172B4D] text-white flex items-center justify-center font-bold text-xs shadow-xs">
            {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
          </div>
          <span className="hidden md:inline text-xs font-semibold text-[#1E293B]">
            {user?.full_name?.split(' ')[0] || 'Student'}
          </span>
        </button>

        {dropdownOpen && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setDropdownOpen(false)}
            />
            <div className="absolute right-0 top-12 w-52 bg-white rounded-xl shadow-lg border border-[#E2E8F0] py-1.5 z-40 text-xs">
              <div className="px-3.5 py-2 border-b border-[#E2E8F0]">
                <p className="font-semibold text-[#172B4D]">{user?.full_name}</p>
                <p className="text-[#64748B] truncate">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/profile');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#1E293B] hover:bg-[#F1F5F9] transition-colors"
              >
                <UserIcon className="w-4 h-4 text-[#64748B]" />
                <span>My Profile</span>
              </button>
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/settings');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#1E293B] hover:bg-[#F1F5F9] transition-colors"
              >
                <SettingsIcon className="w-4 h-4 text-[#64748B]" />
                <span>Settings</span>
              </button>
              <div className="my-1 border-t border-[#E2E8F0]" />
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
};
