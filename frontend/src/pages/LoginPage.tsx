import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { OrbitLoader } from '../components/Loaders';
import { api } from '../lib/api';
import { useRobotStore } from '../lib/store';

export const LoginPage: React.FC = () => {
  const setAuth = useRobotStore((s) => s.setAuth);
  const enterPreviewMode = useRobotStore((s) => s.enterPreviewMode);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.login(username.trim(), password);
      setAuth(res.access_token, res.username);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      if (msg.includes('405')) {
        setError(
          'No robot backend is attached to this public static URL. Motor controls stay local on Raspberry Pi 5. Tap "Preview UI" below to explore the interface.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full max-w-[380px] apple-card p-8 space-y-7">
        <div className="space-y-3 text-center">
          <img
            src="/logo.png"
            alt="ACR Rover Logo"
            className="w-24 h-24 rounded-3xl mx-auto object-cover shadow-2xl shadow-[#0A84FF]/35 border border-white/15 animate-float-3d"
          />
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-white">ACR Rover</h1>
            <p className="text-xs text-white/50">Sign in to your local robot control portal</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-white/65 pl-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              className="w-full h-12 px-4 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder-white/30 focus:outline-none focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/25 transition"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-white/65 pl-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="robot-dev-2026"
              required
              className="w-full h-12 px-4 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder-white/30 focus:outline-none focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/25 transition"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#FF453A]/30 bg-[#FF453A]/15 px-3.5 py-2.5 text-xs text-[#ffb4ae]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-12 rounded-full apple-btn-primary disabled:opacity-50 font-semibold text-sm flex items-center justify-center gap-2"
          >
            {busy ? <OrbitLoader className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            {busy ? 'Signing in…' : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={enterPreviewMode}
            className="w-full h-11 rounded-full apple-btn text-xs font-medium text-white/80 hover:text-white"
          >
            Preview UI (No Backend Connected)
          </button>
        </form>

        <p className="text-[11px] text-white/35 text-center leading-relaxed">
          Authenticated local-network access only · Raspberry Pi 5
        </p>
      </div>
    </div>
  );
};
