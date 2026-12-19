import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  BatteryCharging,
  Bot,
  Camera,
  Cpu,
  Gauge,
  Gamepad2,
  LogOut,
  MoreHorizontal,
  Radar,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useRobotStore } from '../lib/store';
import { connectWebSocket, disconnectWebSocket } from '../lib/ws';
import { EStopButton } from './EStopButton';
import { InstallAppButton } from './InstallAppButton';
import { BeaconPulse } from './Loaders';

const navItems = [
  { to: '/', label: 'Overview', icon: Activity },
  { to: '/drive', label: 'Drive', icon: Gamepad2 },
  { to: '/assistant', label: 'Assistant', icon: Bot },
  { to: '/camera', label: 'Camera', icon: Camera },
  { to: '/power', label: 'Power', icon: BatteryCharging },
  { to: '/motors', label: 'Motors', icon: Gauge },
  { to: '/sensors', label: 'Sensors', icon: Radar },
  { to: '/system', label: 'System', icon: Cpu },
];

export const Layout: React.FC = () => {
  const wsConnected = useRobotStore((s) => s.wsConnected);
  const pingMs = useRobotStore((s) => s.pingMs);
  const status = useRobotStore((s) => s.robotStatus);
  const lastSafetyAlert = useRobotStore((s) => s.lastSafetyAlert);
  const setLastSafetyAlert = useRobotStore((s) => s.setLastSafetyAlert);
  const clearAuth = useRobotStore((s) => s.clearAuth);
  const setRobotStatus = useRobotStore((s) => s.setRobotStatus);
  const setEvents = useRobotStore((s) => s.setEvents);

  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    connectWebSocket();
    api.getStatus().then(setRobotStatus).catch(() => {});
    api.getEvents(10).then(setEvents).catch(() => {});
    const evTimer = window.setInterval(() => {
      api.getEvents(10).then(setEvents).catch(() => {});
    }, 3000);
    return () => {
      window.clearInterval(evTimer);
      disconnectWebSocket();
    };
  }, [setEvents, setRobotStatus]);

  return (
    <div className="min-h-screen text-[#f5f5f7] flex">
      {/* Desktop macOS Frosted Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r apple-glass sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-3">
          <img
            src="/logo.png"
            alt="ACR Rover"
            className="w-10 h-10 rounded-xl object-cover shadow-lg shadow-[#0A84FF]/25 border border-white/10"
          />
          <div className="leading-tight">
            <div className="text-[14px] font-semibold tracking-tight text-white">ACR Rover</div>
            <div className="text-[11px] text-white/45">Raspberry Pi 5</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition ${
                  isActive
                    ? 'apple-btn text-white'
                    : 'text-white/55 hover:bg-white/[0.06] hover:text-white/90'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-white/[0.08] space-y-2">
          <InstallAppButton fullWidth />
          <button
            type="button"
            onClick={() => {
              disconnectWebSocket();
              clearAuth();
            }}
            className="w-full apple-btn rounded-xl flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white/80"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Frosted Top Navigation Bar (with iOS notch safe-area) */}
        <header
          className="sticky top-0 z-30 min-h-[64px] px-3 sm:px-6 border-b apple-glass flex items-center justify-between gap-2"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium">
              {!wsConnected ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FF453A]/15 text-[#FF6961] border border-[#FF453A]/25">
                  <WifiOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Server Offline</span>
                </span>
              ) : status?.simulation_mode ? (
                <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.08] text-white/75 border border-white/15">
                  <BeaconPulse color="#FF9F0A" />
                  <span className="hidden sm:inline">No Hardware Connected</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#30D158]/15 text-[#30D158] border border-[#30D158]/25">
                  <BeaconPulse color="#30D158" />
                  <span className="hidden sm:inline tabular-nums">
                    Robot Online{pingMs !== null ? ` · ${pingMs} ms` : ''}
                  </span>
                </span>
              )}
            </div>

            {status && (
              <span className="hidden md:inline-flex px-2.5 py-1 rounded-full text-[11px] font-medium capitalize bg-white/[0.06] text-white/70 border border-white/[0.08]">
                {status.mode} · {status.authority.replace('_', ' ')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <EStopButton />
          </div>
        </header>

        {/* Safety Banner */}
        {lastSafetyAlert && (
          <div className="bg-[#FF453A]/15 border-b border-[#FF453A]/30 backdrop-blur-md px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#ffb4ae]">
            <span className="flex items-center gap-2 font-medium min-w-0 truncate">
              <Wrench className="w-3.5 h-3.5 shrink-0 text-[#FF453A]" />
              <span className="truncate">{lastSafetyAlert}</span>
            </span>
            <button
              type="button"
              onClick={() => setLastSafetyAlert(null)}
              className="text-white/85 hover:text-white font-semibold shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 pb-28 lg:pb-10 max-w-7xl w-full mx-auto">
          <div key={location.pathname} className="animate-page-in">
            <Outlet />
          </div>
        </main>

        {/* Mobile Floating Liquid-Glass Expanding-Tab Dock (04 Expanding Tab + 06 Icon Morph) */}
        <div
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 flex justify-center px-3 pointer-events-none"
          style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)' }}
        >
          <nav className="pointer-events-auto apple-card rounded-full px-2 py-1.5 flex items-center gap-1 shadow-2xl">
            {navItems.slice(0, 4).map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `h-11 rounded-full flex items-center justify-center gap-2 transition-all duration-300 ease-out overflow-hidden ${
                    isActive
                      ? 'apple-btn-primary px-4 text-white'
                      : 'w-11 text-white/55 hover:text-white hover:bg-white/[0.08]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="w-4 h-4 shrink-0" />
                    <span
                      className={`text-xs font-semibold whitespace-nowrap transition-all duration-300 ${
                        isActive ? 'max-w-[80px] opacity-100' : 'max-w-0 opacity-0 hidden'
                      }`}
                    >
                      {label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="More navigation"
              className={`h-11 rounded-full flex items-center justify-center gap-2 transition-all duration-300 ${
                moreOpen
                  ? 'apple-btn-primary px-4 text-white'
                  : 'w-11 text-white/55 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <MoreHorizontal className="w-4 h-4 shrink-0" />
              {moreOpen && <span className="text-xs font-semibold">More</span>}
            </button>
          </nav>
        </div>
      </div>

      {/* Mobile "More" Apple Liquid Glass Sheet (Power, Motors, Sensors, System, Install App, Sign Out) */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-sm">
          <div
            className="w-full apple-card rounded-b-none rounded-t-3xl p-5 space-y-4"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-white">More Controls</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-2 rounded-full apple-btn text-white/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {navItems.slice(4).map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    `rounded-2xl p-4 flex items-center gap-3 text-sm font-medium ${
                      isActive ? 'apple-btn-primary' : 'apple-btn text-white/90'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <InstallAppButton fullWidth onDone={() => setMoreOpen(false)} />
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  disconnectWebSocket();
                  clearAuth();
                }}
                className="w-full apple-btn rounded-xl flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-[#FF6961]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
