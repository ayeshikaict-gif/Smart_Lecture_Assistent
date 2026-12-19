import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu, Upload, User as UserIcon, LogOut, ChevronDown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../common/Button';

interface TopbarProps {
  onToggleMobileMenu: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onToggleMobileMenu }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const getPageMeta = () => {
    const path = location.pathname;
    if (path.startsWith('/dashboard')) return { section: 'Workspace', title: 'Study Dashboard' };
    if (path.startsWith('/lectures/')) return { section: 'My Lectures', title: 'Lecture Workspace' };
    if (path.startsWith('/lectures')) return { section: 'Workspace', title: 'Lecture Library' };
    if (path.startsWith('/upload')) return { section: 'Workspace', title: 'Upload Lecture' };
    if (path.startsWith('/notes')) return { section: 'Study Library', title: 'AI Study Notes' };
    if (path.startsWith('/questions')) return { section: 'Study Library', title: 'Practice Questions' };
    if (path.startsWith('/assistant')) return { section: 'Study Library', title: 'AI Study Assistant' };
    if (path.startsWith('/profile')) return { section: 'Account', title: 'Student Profile' };
    return { section: 'Workspace', title: 'Smart Lecture Assistant' };
  };

  const meta = getPageMeta();

  return (
    <header className="h-16 bg-[#FAF9F5] border-b border-[#DDDAD0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 z-20 shrink-0">
      {/* Left: Mobile drawer trigger + Breadcrumb Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          className="md:hidden p-2 rounded-lg text-[#66746F] hover:text-[#192D35] hover:bg-[#DCE6E2]/60 transition-colors cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-xs font-medium text-[#66746F]">
            {meta.section}
          </span>
          <span className="hidden sm:inline text-[#C9C6BC]">/</span>
          <h2 className="font-heading text-sm sm:text-[15px] font-bold text-[#192D35] truncate">
            {meta.title}
          </h2>
        </div>
      </div>

      {/* Right: Upload CTA & User Menu */}
      <div className="flex items-center gap-3">
        {!location.pathname.startsWith('/upload') && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/upload')}
            leftIcon={<Upload className="w-3.5 h-3.5" />}
            className="hidden sm:inline-flex"
          >
            Upload
          </Button>
        )}

        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 py-1 pl-1.5 pr-2.5 rounded-lg border border-[#DDDAD0] bg-white hover:border-[#A9BDAE] transition-colors cursor-pointer"
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
          >
            <div className="w-7 h-7 rounded-md bg-[#192D35] text-[#F4F2EA] flex items-center justify-center font-heading font-bold text-xs">
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'S'}
            </div>
            <span className="hidden md:inline text-xs font-medium text-[#192D35] max-w-[110px] truncate">
              {user?.full_name?.split(' ')[0] || 'Student'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#66746F] hidden md:inline" />
          </button>

          {dropdownOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setDropdownOpen(false)} />
              <div
                role="menu"
                className="absolute right-0 top-11 w-56 bg-white rounded-xl shadow-md border border-[#DDDAD0] py-1.5 z-40 text-xs"
              >
                <div className="px-3.5 py-2.5 border-b border-[#EAE7DE]">
                  <p className="font-heading font-bold text-[#192D35] truncate">
                    {user?.full_name}
                  </p>
                  <p className="text-[#66746F] text-[11px] truncate mt-0.5">{user?.email}</p>
                </div>

                <div className="py-1">
                  <button
                    role="menuitem"
                    onClick={() => {
                      setDropdownOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#192D35] hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#66746F]" />
                    <span>Student Profile</span>
                  </button>
                </div>

                <div className="my-1 border-t border-[#EAE7DE]" />

                <button
                  role="menuitem"
                  onClick={() => {
                    setDropdownOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#A63A3A] hover:bg-[#F9EAEA] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
