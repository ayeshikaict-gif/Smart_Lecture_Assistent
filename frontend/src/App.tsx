import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { LecturesListPage } from './pages/lectures/LecturesListPage';
import { UploadLecturePage } from './pages/lectures/UploadLecturePage';
import { LectureDetailPage } from './pages/lectures/LectureDetailPage';
import { AssistantHubPage } from './pages/assistant/AssistantHubPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { Loader } from './components/common/Loader';

// Protected Route Guard
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#F7F9FC]">
        <Loader label="Loading student session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

// Public Route Guard (prevents logged in users from seeing login/register)
const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#F7F9FC]">
        <Loader label="Checking credentials..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/lectures" replace />;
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

          {/* Protected Application Routes */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/lectures" element={<LecturesListPage />} />
            <Route path="/lectures/:id" element={<LectureDetailPage />} />
            <Route path="/upload" element={<UploadLecturePage />} />
            <Route path="/assistant" element={<AssistantHubPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          {/* Default Root Redirects to Lectures */}
          <Route path="/" element={<Navigate to="/lectures" replace />} />
          <Route path="*" element={<Navigate to="/lectures" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
