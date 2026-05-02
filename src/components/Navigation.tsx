import { Calculator, Table2, BarChart3 } from 'lucide-react';

type Tab = 'calculator' | 'bets' | 'stats';

interface Props {
  activeTab: Tab;
  onChange: (tab: Tab) => void;
}

const tabs = [
  { id: 'calculator' as Tab, label: 'Calculator', icon: Calculator },
  { id: 'bets' as Tab, label: 'Bets', icon: Table2 },
  { id: 'stats' as Tab, label: 'Stats', icon: BarChart3 },
];

export default function Navigation({ activeTab, onChange }: Props) {
  return (
    <>
      {/* Desktop nav */}
      <nav className="hidden sm:flex items-center gap-1 px-4 max-w-7xl mx-auto pt-4">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200"
            style={
              activeTab === t.id
                ? {
                    background: 'linear-gradient(135deg, rgba(37,99,235,0.25) 0%, rgba(124,58,237,0.25) 100%)',
                    color: '#a78bfa',
                    border: '1px solid rgba(124,58,237,0.35)',
                    boxShadow: '0 0 12px rgba(124,58,237,0.12)',
                  }
                : {
                    color: '#64748b',
                    background: 'transparent',
                    border: '1px solid transparent',
                  }
            }
            onMouseEnter={e => {
              if (activeTab !== t.id) {
                e.currentTarget.style.background = 'rgba(124,58,237,0.08)';
                e.currentTarget.style.color = '#e2e8f0';
              }
            }}
            onMouseLeave={e => {
              if (activeTab !== t.id) {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = '#64748b';
              }
            }}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </nav>

      {/* Mobile bottom nav */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 border-t flex pb-safe"
        style={{ background: 'rgba(11,16,32,0.97)', borderColor: 'rgba(255,255,255,0.06)', backdropFilter: 'blur(16px)' }}
      >
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className="flex-1 flex flex-col items-center justify-center py-3 gap-1 transition-colors min-h-[56px] relative"
            style={{ color: activeTab === t.id ? '#a78bfa' : '#475569' }}
          >
            <t.icon className="w-5 h-5" />
            <span className="text-[11px] font-medium">{t.label}</span>
            {activeTab === t.id && (
              <span
                className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full"
                style={{ background: 'linear-gradient(90deg, #2563eb, #7c3aed)' }}
              />
            )}
          </button>
        ))}
      </nav>
    </>
  );
}
