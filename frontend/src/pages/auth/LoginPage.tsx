import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookMarked, Mail, Lock, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid email or password.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoFill = () => {
    setEmail('student@university.edu');
    setPassword('student123');
  };

  return (
    <div className="min-h-screen bg-[#F4F2EA] flex flex-col justify-center px-4 py-12">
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

        {/* Clean Sign-In Card */}
        <div className="bg-white rounded-xl border border-[#DDDAD0] p-6 sm:p-7">
          <h2 className="font-heading text-lg font-bold text-[#192D35] mb-5">
            Sign in
          </h2>

          {error && (
            <div className="mb-4 p-3 bg-[#F9EAEA] border border-[#E8C5C5] rounded-lg flex items-start gap-2 text-xs text-[#9A3434]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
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
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#192D35] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#66746F]" />
                <input
                  type="password"
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF9F5] border border-[#DDDAD0] rounded-lg focus:outline-none focus:bg-white focus:border-[#192D35] text-[#192D35] transition-colors"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full mt-1"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign In
            </Button>
          </form>

          <div className="mt-4 pt-4 border-t border-[#EAE7DE]">
            <button
              type="button"
              onClick={handleDemoFill}
              className="w-full py-2 px-3 rounded-lg bg-[#EEF3F1] hover:bg-[#DCE6E2] text-xs font-medium text-[#192D35] transition-colors cursor-pointer"
            >
              Use demo account
            </button>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-[#66746F]">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="font-semibold text-[#192D35] hover:underline"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
};
