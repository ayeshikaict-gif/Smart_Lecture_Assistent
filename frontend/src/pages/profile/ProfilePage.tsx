import React, { useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { api } from '../../services/api';
import { User } from '../../types';

export const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [major, setMajor] = useState(user?.faculty_or_major || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(false);
    setIsUpdatingProfile(true);
    try {
      const updated = await api.put<User>('/auth/me', {
        full_name: fullName.trim(),
        university: university.trim() || undefined,
        faculty_or_major: major.trim() || undefined,
      });
      updateUser(updated);
      setProfileSuccess(true);
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPasswordSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to change password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="pb-5 border-b border-[#DDDAD0]">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#66746F]">
          Account
        </p>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#192D35] tracking-tight mt-1">
          Student Profile
        </h1>
        <p className="text-sm text-[#66746F] mt-1">
          Manage your academic identity and account security.
        </p>
      </div>

      {/* Profile Header Sheet */}
      <div className="bg-white rounded-xl border border-[#DDDAD0] p-6 flex items-center gap-4">
        <div className="w-14 h-14 rounded-xl bg-[#192D35] text-[#F4F2EA] flex items-center justify-center font-heading font-bold text-xl shrink-0">
          {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'S'}
        </div>
        <div className="min-w-0">
          <h2 className="font-heading text-lg font-bold text-[#192D35] truncate">
            {user?.full_name}
          </h2>
          <p className="text-xs text-[#66746F] truncate">{user?.email}</p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <Badge variant="sage" size="sm">{user?.university || 'University Student'}</Badge>
            {user?.faculty_or_major && (
              <Badge variant="amber" size="sm">{user.faculty_or_major}</Badge>
            )}
          </div>
        </div>
      </div>

      {/* Personal Details Form */}
      <section className="bg-white rounded-xl border border-[#DDDAD0] p-6">
        <h3 className="font-heading text-sm font-bold text-[#192D35] pb-3 mb-5 border-b border-[#EAE7DE]">
          Personal &amp; Academic Details
        </h3>

        {profileSuccess && (
          <div className="mb-4 p-3 bg-[#E6EFEA] border border-[#C5DBC8] rounded-lg flex items-center gap-2 text-xs font-medium text-[#2B5D42]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Profile details updated.</span>
          </div>
        )}

        {profileError && (
          <div className="mb-4 p-3 bg-[#F9EAEA] border border-[#E8C5C5] rounded-lg flex items-center gap-2 text-xs font-medium text-[#9A3434]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{profileError}</span>
          </div>
        )}

        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#192D35] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full text-sm px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
                University / College
              </label>
              <input
                type="text"
                placeholder="e.g. University of Colombo"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
                Major / Degree
              </label>
              <input
                type="text"
                placeholder="e.g. Software Engineering"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="primary" size="sm" isLoading={isUpdatingProfile}>
              Save Changes
            </Button>
          </div>
        </form>
      </section>

      {/* Change Password Form */}
      <section className="bg-white rounded-xl border border-[#DDDAD0] p-6">
        <h3 className="font-heading text-sm font-bold text-[#192D35] pb-3 mb-5 border-b border-[#EAE7DE]">
          Update Password
        </h3>

        {passwordSuccess && (
          <div className="mb-4 p-3 bg-[#E6EFEA] border border-[#C5DBC8] rounded-lg flex items-center gap-2 text-xs font-medium text-[#2B5D42]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Password updated successfully.</span>
          </div>
        )}

        {passwordError && (
          <div className="mb-4 p-3 bg-[#F9EAEA] border border-[#E8C5C5] rounded-lg flex items-center gap-2 text-xs font-medium text-[#9A3434]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{passwordError}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full text-sm px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
                New Password
              </label>
              <input
                type="password"
                required
                placeholder="Minimum 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                placeholder="Repeat new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="outline" size="sm" isLoading={isUpdatingPassword}>
              Change Password
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
};
