import type { ViewId } from '../types';
import { Sparkles, Map, PlusCircle, Home, HeartHandshake, User } from 'lucide-react';

interface NavbarProps {
  authenticated?: boolean;
  unread?: number;
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
}

const DESKTOP_NAV: { id: ViewId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'map', label: 'Map' },
  { id: 'report', label: 'Report' },
  { id: 'shelters', label: 'Shelters' },
  { id: 'donate', label: 'Donate' },
  { id: 'about', label: 'About' },
];

const MOBILE_NAV: { id: ViewId; label: string; icon: typeof Map }[] = [
  { id: 'home', label: 'Home', icon: Sparkles },
  { id: 'map', label: 'Map', icon: Map },
  { id: 'report', label: 'Report', icon: PlusCircle },
  { id: 'shelters', label: 'Shelters', icon: Home },
  { id: 'donate', label: 'Donate', icon: HeartHandshake },
];

export function Navbar({ activeView, onNavigate, authenticated = false, unread = 0 }: NavbarProps) {
  return (
    <>
      <header className="sticky top-0 z-40 h-14 bg-[#1C1D1C] border-b border-white/8">
        <div className="h-full max-w-[1440px] mx-auto px-4 md:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-[18px] font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-[#F5AD28] transition-colors"
          >
            Winter Ledger
          </button>

          {/* Zone 2: Concise single-line links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {DESKTOP_NAV.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-14 inline-flex items-center text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive ? 'text-[#F5AD28]' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-3 left-0 right-0 h-[2px] bg-[#F5AD28] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary amber action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              aria-current={activeView === 'profile' ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-[13px] font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                activeView === 'profile'
                  ? 'bg-white text-[#181A18]'
                  : 'bg-[#F5AD28] text-[#181A18] hover:bg-[#E59D18]'
              }`}
            >
              <User className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span>{authenticated ? `Profile${unread ? ` (${unread})` : ''}` : 'Sign in'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Compact mobile bottom nav (56px + 56px = 112px, 13.3% of 844px viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#1C1D1C] border-t border-white/10 grid grid-cols-5"
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                isActive ? 'text-[#F5AD28]' : 'text-white/70'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={isActive ? 2.2 : 1.7} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
