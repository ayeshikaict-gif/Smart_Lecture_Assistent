import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Upload,
  FileText,
  HelpCircle,
  MessageSquare,
  User,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  BookMarked,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed = false,
  onToggleCollapse,
  onCloseMobile,
}) => {
  const { logout, user } = useAuth();

  const navGroups = [
    {
      label: 'Workspace',
      items: [
        { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { name: 'My Lectures', path: '/lectures', icon: BookOpen },
        { name: 'Upload Lecture', path: '/upload', icon: Upload },
      ],
    },
    {
      label: 'Study Library',
      items: [
        { name: 'AI Notes', path: '/notes', icon: FileText },
        { name: 'Practice Questions', path: '/questions', icon: HelpCircle },
        { name: 'AI Assistant', path: '/assistant', icon: MessageSquare },
      ],
    },
    {
      label: 'Account',
      items: [
        { name: 'Profile', path: '/profile', icon: User },
      ],
    },
  ];

  return (
    <aside
      className={`bg-[#192D35] text-[#F4F2EA] flex flex-col h-full shrink-0 select-none border-r border-[#243B45] transition-[width] duration-200 ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`h-16 border-b border-[#253D47] flex items-center shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-5'
        }`}
      >
        <NavLink
          to="/dashboard"
          onClick={onCloseMobile}
          className="flex items-center gap-3 min-w-0 group"
          title="Smart Lecture Assistant"
        >
          <div className="w-8 h-8 rounded-lg bg-[#A9BDAE] text-[#192D35] flex items-center justify-center shrink-0">
            <BookMarked className="w-4 h-4 stroke-[2.2]" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <span className="font-heading font-bold text-[15px] tracking-tight text-white block leading-none">
                Smart Lecture
              </span>
              <span className="text-[10px] text-[#A9BDAE] font-medium tracking-[0.14em] uppercase mt-1 block">
                Academic Studio
              </span>
            </div>
          )}
        </NavLink>

        {onToggleCollapse && !collapsed && (
          <button
            onClick={onToggleCollapse}
            className="p-1.5 rounded-md text-[#9EB2AA] hover:text-white hover:bg-[#233B45] transition-colors cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {onToggleCollapse && collapsed && (
        <div className="flex justify-center py-2.5 border-b border-[#253D47]">
          <button
            onClick={onToggleCollapse}
            className="p-1.5 rounded-md text-[#9EB2AA] hover:text-white hover:bg-[#233B45] transition-colors cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Main navigation">
        {navGroups.map((group) => (
          <div key={group.label}>
            {!collapsed ? (
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8DA29A]">
                {group.label}
              </p>
            ) : (
              <div className="mx-3 mb-2 border-t border-[#253D47] first:border-t-0" />
            )}

            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onCloseMobile}
                    title={collapsed ? item.name : undefined}
                    className={({ isActive }) =>
                      `relative flex items-center rounded-lg text-[13px] font-medium transition-colors duration-150 ${
                        collapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2'
                      } ${
                        isActive
                          ? 'bg-[#243C46] text-white'
                          : 'text-[#C5D1CC] hover:bg-[#203640] hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#A9BDAE]"
                            aria-hidden="true"
                          />
                        )}
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#A9BDAE]' : 'text-[#8DA29A]'
                          }`}
                        />
                        {!collapsed && <span className="truncate">{item.name}</span>}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom User Profile & Sign Out */}
      <div className="p-3 border-t border-[#253D47] bg-[#14252C]">
        {!collapsed ? (
          <div className="space-y-2.5">
            <NavLink
              to="/profile"
              onClick={onCloseMobile}
              className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[#1E343D] transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-[#26414B] border border-[#355562] flex items-center justify-center text-[#DCE6E2] font-heading font-bold text-xs shrink-0">
                {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'S'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">
                  {user?.full_name || 'Student'}
                </p>
                <p className="text-[11px] text-[#95A8A0] truncate">
                  {user?.university || user?.email || 'University Student'}
                </p>
              </div>
            </NavLink>

            <button
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-[#C5D1CC] hover:text-white hover:bg-[#243C46] rounded-lg transition-colors cursor-pointer border border-[#2B4651]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <NavLink
              to="/profile"
              onClick={onCloseMobile}
              title={user?.full_name || 'Profile'}
              className="w-8 h-8 rounded-lg bg-[#26414B] border border-[#355562] flex items-center justify-center text-[#DCE6E2] font-heading font-bold text-xs"
            >
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'S'}
            </NavLink>
            <button
              onClick={logout}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-2 text-[#95A8A0] hover:text-white hover:bg-[#243C46] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
