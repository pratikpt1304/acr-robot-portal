import React from 'react';
import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  Eye,
  HeartHandshake,
  Lock,
  MessageSquareText,
  ShieldCheck,
  Smartphone,
  WifiOff,
  Zap,
} from 'lucide-react';
import { BeaconPulse, ScanLoader, WaveEqualizer } from '../components/Loaders';
import { Rover3DModel } from '../components/Rover3DModel';

interface LandingPageProps {
  onOpenLogin: () => void;
}

const pillars = [
  {
    icon: MessageSquareText,
    title: 'Listens & Understands',
    desc: 'Understands natural everyday instructions and follow-up questions — not just rigid fixed commands.',
  },
  {
    icon: Eye,
    title: 'Sees & Moves Safely',
    desc: 'Combines camera perception and obstacle interlocks so physical safety always takes priority over speed.',
  },
  {
    icon: CheckCircle2,
    title: 'Reports Honestly',
    desc: 'Shows real sensor health and clearly marks missing readings as Unavailable — never guesses or invents data.',
  },
];

const features = [
  {
    icon: Bot,
    title: 'Natural-Language AI Assistant',
    accent: '#0A84FF',
    desc: 'Accepts everyday speech or text, asks clarifying questions when an instruction is ambiguous, and plans multi-step tasks with live progress.',
  },
  {
    icon: ShieldCheck,
    title: 'Multi-Layer Safety Protection',
    accent: '#FF453A',
    desc: 'Latching emergency stop, automatic 500 ms signal-loss watchdog, hard speed limits, and independent obstacle stopping.',
  },
  {
    icon: Camera,
    title: 'Live Vision & Perception',
    accent: '#64D2FF',
    desc: 'Streams live camera video with object detection overlays and automatically pauses vision-dependent tasks if the camera drops.',
  },
  {
    icon: Zap,
    title: 'Real-Time Health Monitoring',
    accent: '#30D158',
    desc: 'Tracks battery status (clearly labelled as estimated), per-wheel motor health, encoder feedback, and stall/overcurrent alerts.',
  },
  {
    icon: Smartphone,
    title: 'Desktop & Mobile Control App',
    accent: '#FF9F0A',
    desc: 'Responsive Apple dark-glass interface with keyboard driving, touch joystick, and one-tap home-screen PWA installation.',
  },
  {
    icon: WifiOff,
    title: 'Works Offline When Needed',
    accent: '#BF5AF2',
    desc: 'Core driving, emergency stop, status monitoring, and essential commands keep working reliably even without cloud or internet access.',
  },
];

const impactItems = [
  {
    problem: 'Traditional RC & fixed-command robots',
    solution: 'Replaced with a conversational companion that understands intent, handles paraphrases, and explains what it can or cannot do safely.',
  },
  {
    problem: 'Unchecked AI motion risks',
    solution: 'Resolved by separating AI decision-making from deterministic safety rules — E-stop and obstacle protection can never be bypassed.',
  },
  {
    problem: 'Blind spots & misleading dashboards',
    solution: 'Eliminated by surfacing real sensor status only; estimates are labelled and missing sensors immediately show Unavailable.',
  },
  {
    problem: 'Cloud dependency & latency',
    solution: 'Solved with local-network-first operation so manual control, monitoring, and safety stops stay responsive without the internet.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenLogin }) => {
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
          <a href="#about" className="hover:text-white transition">What It Is</a>
          <a href="#features" className="hover:text-white transition">Features</a>
          <a href="#impact" className="hover:text-white transition">How It Helps</a>
        </nav>

        <button
          type="button"
          onClick={onOpenLogin}
          className="h-9 px-4 rounded-full apple-btn-primary text-xs font-semibold flex items-center gap-1.5"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Sign In</span>
        </button>
      </header>

      {/* Hero Section */}
      <section className="px-5 sm:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24 max-w-6xl w-full mx-auto animate-page-in">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full apple-subcard text-xs font-medium text-white/80">
              <BeaconPulse color="#0A84FF" />
              <span>AI-Powered Intelligent Robotic Vehicle</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.06] text-white">
              Meet ACR Rover.
              <br />
              <span className="bg-gradient-to-r from-[#64B5FF] via-[#0A84FF] to-[#5E5CE6] bg-clip-text text-transparent">
                Smart control. Safe motion.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-white/60 leading-relaxed max-w-xl mx-auto lg:mx-0">
              A four-wheel intelligent robotic companion built for our competition — combining natural-language voice intelligence, live computer vision, honest hardware monitoring, and safe local control in one seamless web app.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
              <button
                type="button"
                onClick={onOpenLogin}
                className="w-full sm:w-auto h-12 px-8 rounded-full apple-btn-primary text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>Open Control Portal</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-5 pt-4 text-xs text-white/45">
              <span className="inline-flex items-center gap-2">
                <WaveEqualizer active color="#0A84FF" />
                Conversational AI
              </span>
              <span className="inline-flex items-center gap-2">
                <ScanLoader className="w-5 h-4 rounded" color="#64D2FF" />
                Live Vision
              </span>
              <span className="font-mono text-[#30D158]">Safety-First Design</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="animate-float-3d">
              <Rover3DModel />
            </div>
          </div>
        </div>
      </section>

      {/* What It Is */}
      <section id="about" className="px-5 sm:px-8 py-14 max-w-6xl w-full mx-auto space-y-8">
        <div className="text-center space-y-3 max-w-2xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#64B5FF]">What It Is</p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            More than a remote-controlled car.
          </h2>
          <p className="text-sm text-white/60 leading-relaxed">
            ACR Rover is an integrated AI and robotics platform that listens to natural instructions, inspects its surroundings, plans permitted tasks, moves safely under strict limits, and reports real status through speech and a unified dashboard.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {pillars.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="apple-card apple-card-3d p-6 space-y-3 text-center">
              <div className="w-11 h-11 rounded-2xl bg-[#0A84FF]/15 border border-[#0A84FF]/30 text-[#64B5FF] mx-auto flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-white">{title}</h3>
              <p className="text-xs sm:text-sm text-white/55 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Key Features */}
      <section id="features" className="px-5 sm:px-8 py-16 max-w-6xl w-full mx-auto space-y-10">
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#64B5FF]">Key Features</p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Everything needed for intelligent, reliable control.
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

      {/* How It Helps & The Resolution It Brings */}
      <section id="impact" className="px-5 sm:px-8 py-16 max-w-6xl w-full mx-auto space-y-10">
        <div className="text-center space-y-3 max-w-2xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#30D158] flex items-center justify-center gap-1.5">
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>How It Helps &amp; Impact</span>
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Real problems. Practical solutions.
          </h2>
          <p className="text-sm text-white/60 leading-relaxed">
            Built to make mobile robotics safer, easier to interact with, and dependable in real environments — whether assisting indoors, inspecting spaces, or demonstrating supervised autonomy.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {impactItems.map((item) => (
            <div key={item.problem} className="apple-card apple-card-3d p-6 space-y-3">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#FF453A]/15 text-[#FF6961] border border-[#FF453A]/25">
                Challenge: {item.problem}
              </span>
              <p className="text-sm text-white/85 leading-relaxed flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#30D158] shrink-0 mt-0.5" />
                <span>{item.solution}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/[0.08] apple-glass px-5 sm:px-8 py-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/45">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="ACR Rover" className="w-6 h-6 rounded-lg object-cover" />
            <span>ACR Rover · Private Competition Robotics Project</span>
          </div>
          <button
            type="button"
            onClick={onOpenLogin}
            className="text-[#64B5FF] hover:text-white transition font-medium"
          >
            Sign In to Portal →
          </button>
        </div>
      </footer>
    </div>
  );
};
