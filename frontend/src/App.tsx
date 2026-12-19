import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useRobotStore } from './lib/store';
import { AssistantPage } from './pages/AssistantPage';
import { CameraPage } from './pages/CameraPage';
import { DrivePage } from './pages/DrivePage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MotorsPage } from './pages/MotorsPage';
import { OverviewPage } from './pages/OverviewPage';
import { PowerPage } from './pages/PowerPage';
import { SensorsPage } from './pages/SensorsPage';
import { SystemPage } from './pages/SystemPage';

export const App: React.FC = () => {
  const token = useRobotStore((s) => s.token);
  const enterPreviewMode = useRobotStore((s) => s.enterPreviewMode);
  const [showLogin, setShowLogin] = useState(false);

  if (!token) {
    if (showLogin) {
      return <LoginPage />;
    }
    return (
      <LandingPage
        onOpenLogin={() => setShowLogin(true)}
        onEnterPreview={enterPreviewMode}
      />
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<OverviewPage />} />
          <Route path="drive" element={<DrivePage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="camera" element={<CameraPage />} />
          <Route path="power" element={<PowerPage />} />
          <Route path="motors" element={<MotorsPage />} />
          <Route path="sensors" element={<SensorsPage />} />
          <Route path="system" element={<SystemPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};
