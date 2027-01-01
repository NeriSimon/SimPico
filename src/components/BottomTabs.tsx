import React from 'react';
import { BottomTabId } from '../types/game';

interface BottomTabsProps {
  activeTab: BottomTabId | null;
  claimsCount: number;
  readyWorksCount: number;
  onSelectTab: (tab: BottomTabId) => void;
}

const TABS: { id: BottomTabId; emoji: string; label: string }[] = [
  { id: 'reclamos', emoji: '📋', label: 'Reclamos' },
  { id: 'acciones', emoji: '🏗️', label: 'Acciones' },
  { id: 'obras', emoji: '🚧', label: 'Obras' },
  { id: 'rosca', emoji: '🤝', label: 'Rosca' },
  { id: 'gabinete', emoji: '👔', label: 'Gabinete' },
  { id: 'caja', emoji: '💰', label: 'Caja' },
];

export const BottomTabs: React.FC<BottomTabsProps> = ({
  activeTab,
  claimsCount,
  readyWorksCount,
  onSelectTab,
}) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-[#1b2433]/96 backdrop-blur-md border-t border-slate-500/25 safe-bottom shadow-[0_-8px_24px_rgba(0,0,0,0.4)]">
      <div className="max-w-3xl mx-auto grid grid-cols-6 gap-0.5 px-1 pt-1 pb-1">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          const badge =
            t.id === 'reclamos'
              ? claimsCount
              : t.id === 'obras'
                ? readyWorksCount
                : 0;
          return (
            <button
              key={t.id}
              onClick={() => onSelectTab(t.id)}
              className={`relative rounded-xl py-1.5 flex flex-col items-center justify-center transition ${
                active
                  ? 'bg-[#26324a] text-[#4fb3ff] ring-1 ring-[#4fb3ff]/40'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <span className="text-base leading-none">{t.emoji}</span>
              <span className="text-[10px] sm:text-[11px] font-bold mt-1 leading-none">
                {t.label}
              </span>
              {badge > 0 && (
                <span
                  className={`absolute top-0.5 right-2 sm:right-5 min-w-[16px] h-4 px-1 rounded-full text-[9.5px] font-extrabold flex items-center justify-center text-white ${
                    t.id === 'obras' ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
