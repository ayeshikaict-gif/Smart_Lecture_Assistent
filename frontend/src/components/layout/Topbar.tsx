import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu, User as UserIcon, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface TopbarProps {
  onToggleMobileMenu: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onToggleMobileMenu }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.startsWith('/lectures/')) return 'Lecture Lesson Workspace';
    if (path.startsWith('/lectures')) return 'My Lectures';
    if (path.startsWith('/upload')) return 'Upload New Lecture';
    if (path.startsWith('/assistant')) return 'AI Study Assistant';
    if (path.startsWith('/profile')) return 'My Profile';
    return 'Smart Lecture Assistant';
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

      {/* Right: User Avatar & Simple Dropdown */}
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
            <div className="absolute right-0 top-12 w-48 bg-white rounded-xl shadow-lg border border-[#E2E8F0] py-1.5 z-40 text-xs">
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
