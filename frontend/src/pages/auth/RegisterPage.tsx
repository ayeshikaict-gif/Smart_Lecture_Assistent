import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookMarked, Mail, Lock, User, School, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [university, setUniversity] = useState('');
  const [facultyOrMajor, setFacultyOrMajor] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        university: university.trim() || undefined,
        faculty_or_major: facultyOrMajor.trim() || undefined,
      });
      navigate('/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2EA] flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-sm mx-auto">
        {/* Simple Brand Header */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-10 h-10 rounded-xl bg-[#192D35] text-[#A9BDAE] flex items-center justify-center mb-3">
            <BookMarked className="w-5 h-5" />
          </div>
          <h1 className="font-heading text-xl font-bold text-[#192D35] tracking-tight">
            Smart Lecture Assistant
          </h1>
        </div>

        {/* Clean Sign-Up Card */}
        <div className="bg-white rounded-xl border border-[#DDDAD0] p-6 sm:p-7">
          <h2 className="font-heading text-lg font-bold text-[#192D35] mb-5">
            Create account
          </h2>

          {error && (
            <div className="mb-4 p-3 bg-[#F9EAEA] border border-[#E8C5C5] rounded-lg flex items-start gap-2 text-xs text-[#9A3434]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#66746F]" />
                <input
                  type="text"
                  required
                  placeholder="Alex Morgan"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#66746F]" />
                <input
                  type="email"
                  required
                  placeholder="student@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#192D35] mb-1">
                  University
                </label>
                <div className="relative">
                  <School className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#66746F]" />
                  <input
                    type="text"
                    placeholder="Optional"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    className="w-full pl-8 pr-2.5 py-2 text-sm bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#192D35] mb-1">
                  Major
                </label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={facultyOrMajor}
                  onChange={(e) => setFacultyOrMajor(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#66746F]" />
                <input
                  type="password"
                  required
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35]"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign Up
            </Button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-[#66746F]">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#192D35] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
