import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { LecturesListPage } from './pages/lectures/LecturesListPage';
import { UploadLecturePage } from './pages/lectures/UploadLecturePage';
import { LectureDetailPage } from './pages/lectures/LectureDetailPage';
import { NotesHubPage } from './pages/notes/NotesHubPage';
import { QuestionsHubPage } from './pages/questions/QuestionsHubPage';
import { AssistantHubPage } from './pages/assistant/AssistantHubPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { Loader } from './components/common/Loader';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#F4F2EA]">
        <Loader label="Loading your academic workspace..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#F4F2EA]">
        <Loader label="Verifying credentials..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route
            path="/login"
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicRoute>
                <RegisterPage />
              </PublicRoute>
            }
          />

          {/* Protected Application Shell */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/lectures" element={<LecturesListPage />} />
            <Route path="/lectures/:id" element={<LectureDetailPage />} />
            <Route path="/upload" element={<UploadLecturePage />} />
            <Route path="/notes" element={<NotesHubPage />} />
            <Route path="/questions" element={<QuestionsHubPage />} />
            <Route path="/assistant" element={<AssistantHubPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          {/* Default Redirects */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
