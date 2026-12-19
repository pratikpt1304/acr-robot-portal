import React from 'react';
import {
  ArrowRight,
  Bot,
  Camera,
  Cpu,
  Github,
  Lock,
  ShieldCheck,
  Smartphone,
  Zap,
} from 'lucide-react';
import { BeaconPulse, ScanLoader, WaveEqualizer } from '../components/Loaders';
import { Rover3DModel } from '../components/Rover3DModel';

interface LandingPageProps {
  onOpenLogin: () => void;
  onEnterPreview: () => void;
}

const features = [
  {
    icon: ShieldCheck,
    title: 'Deterministic Safety',
    accent: '#FF453A',
    desc: 'Latching E-stop, 500 ms watchdog, speed caps, and independent obstacle interlock run outside the AI layer.',
  },
  {
    icon: Bot,
    title: 'Grounded AI Assistant',
    accent: '#0A84FF',
    desc: 'Natural-language tool calling via Gemini with an offline fallback. Asks for clarification before ambiguous moves.',
  },
  {
    icon: Zap,
    title: 'Zero Fake Telemetry',
    accent: '#30D158',
    desc: 'Every sensor field tracks explicit availability. Unconnected hardware honestly reports Unavailable — never guessed.',
  },
  {
    icon: Camera,
    title: 'Vision & Auto-Pause',
    accent: '#64D2FF',
    desc: 'Live MJPEG streaming with optional OpenCV + YOLO hook. Vision-dependent tasks pause automatically on camera loss.',
  },
  {
    icon: Cpu,
    title: 'ESP32 UART Bridge',
    accent: '#BF5AF2',
    desc: 'Clean newline-delimited JSON serial protocol connecting Raspberry Pi 5 to a dedicated motor controller.',
  },
  {
    icon: Smartphone,
    title: 'Installable Liquid Glass PWA',
    accent: '#FF9F0A',
    desc: 'Apple dark glass design built for desktop & phone with an expanding dock and one-tap home-screen install.',
  },
];

const pipeline = [
  'React PWA',
  'FastAPI + WS',
  'Allow-Listed Tools',
  'Safety Supervisor',
  'ESP32 Motors',
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenLogin, onEnterPreview }) => {
  return (
    <div className="min-h-screen text-[#f5f5f7] flex flex-col">
      {/* Sticky Frosted Glass Navbar */}
      <header className="sticky top-0 z-40 h-16 px-4 sm:px-8 border-b apple-glass flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="ACR Rover"
            className="w-9 h-9 rounded-xl object-cover shadow-lg shadow-[#0A84FF]/25 border border-white/10"
          />
          <span className="text-sm font-semibold tracking-tight text-white">ACR Rover</span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-white/60">
          <a href="#features" className="hover:text-white transition">Features</a>
          <a href="#architecture" className="hover:text-white transition">Architecture</a>
          <a
            href="https://github.com/pratikpt1304/acr-robot-portal"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition flex items-center gap-1.5"
          >
            <Github className="w-3.5 h-3.5" />
            GitHub
          </a>
        </nav>

        <button
          type="button"
          onClick={onOpenLogin}
          className="h-9 px-4 rounded-full apple-btn-primary text-xs font-semibold flex items-center gap-1.5"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Open Portal</span>
        </button>
      </header>

      {/* Hero Section */}
      <section className="px-5 sm:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24 max-w-6xl w-full mx-auto animate-page-in">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full apple-subcard text-xs font-medium text-white/80">
              <BeaconPulse color="#0A84FF" />
              <span>Raspberry Pi 5 · Safety-First AI Robotics</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.06] text-white">
              Meet ACR Rover.
              <br />
              <span className="bg-gradient-to-r from-[#64B5FF] via-[#0A84FF] to-[#5E5CE6] bg-clip-text text-transparent">
                Intelligence that moves safely.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-white/60 leading-relaxed max-w-xl mx-auto lg:mx-0">
              A local-first control portal and installable PWA for a four-wheel AI robot — uniting natural-language task planning, deterministic hardware safety, real-time telemetry, and an Apple Dark Liquid Glass interface.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
              <button
                type="button"
                onClick={onEnterPreview}
                className="w-full sm:w-auto h-12 px-7 rounded-full apple-btn-primary text-sm font-semibold flex items-center justify-center gap-2"
              >
                <span>Explore Live UI</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                className="w-full sm:w-auto h-12 px-7 rounded-full apple-btn text-sm font-semibold text-white/90 flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>Sign In to Robot</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-5 pt-4 text-xs text-white/45">
              <span className="inline-flex items-center gap-2">
                <WaveEqualizer active color="#0A84FF" />
                AI Tool Calling
              </span>
              <span className="inline-flex items-center gap-2">
                <ScanLoader className="w-5 h-4 rounded" color="#64D2FF" />
                Vision Ready
              </span>
              <span className="font-mono text-[#30D158]">21/21 pytest passed</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="animate-float-3d">
              <Rover3DModel />
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="px-5 sm:px-8 py-16 max-w-6xl w-full mx-auto space-y-10">
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#64B5FF]">Capabilities</p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Built like software. Engineered for hardware.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map(({ icon: Icon, title, accent, desc }) => (
            <div key={title} className="apple-card apple-card-3d p-6 space-y-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center border border-white/15"
                style={{ background: `${accent}20`, color: accent }}
              >
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold tracking-tight text-white">{title}</h3>
              <p className="text-xs sm:text-sm text-white/55 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Safety Architecture Strip */}
      <section id="architecture" className="px-5 sm:px-8 py-14 max-w-6xl w-full mx-auto">
        <div className="apple-card p-6 sm:p-10 space-y-6 text-center">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#30D158]">Safety Pipeline</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              AI proposes. The safety supervisor decides.
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-2">
            {pipeline.map((step, i) => (
              <React.Fragment key={step}>
                <span className="apple-subcard px-4 py-2.5 text-xs sm:text-sm font-medium text-white/90">
                  {step}
                </span>
                {i < pipeline.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-[#0A84FF] hidden sm:inline shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>

          <p className="text-xs text-white/45 max-w-xl mx-auto">
            This public deployment hosts only the static UI showcase. Real motor-control endpoints stay authenticated on your trusted local network.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/[0.08] apple-glass px-5 sm:px-8 py-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/45">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="ACR Rover" className="w-6 h-6 rounded-lg object-cover" />
            <span>ACR Robot Control Portal · Open-Source Safety-First Robotics</span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/pratikpt1304/acr-robot-portal"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition flex items-center gap-1.5"
            >
              <Github className="w-3.5 h-3.5" />
              Source Code
            </a>
            <button
              type="button"
              onClick={onEnterPreview}
              className="text-[#64B5FF] hover:text-white transition font-medium"
            >
              Preview Portal →
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
