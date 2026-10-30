import React from 'react';

export type NavTabId = 'catalog' | 'batches' | 'inventory' | 'costing';

interface BottomNavProps {
  activeTab: NavTabId;
  onChangeTab: (tab: NavTabId) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  const tabs = [
    {
      id: 'catalog' as NavTabId,
      label: 'Catálogo',
      icon: 'storefront',
    },
    {
      id: 'batches' as NavTabId,
      label: 'Bateladas',
      icon: 'soup_kitchen',
    },
    {
      id: 'inventory' as NavTabId,
      label: 'Estoque',
      icon: 'inventory_2',
    },
    {
      id: 'costing' as NavTabId,
      label: 'Admin',
      icon: 'admin_panel_settings',
    },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-40 bg-[#FFF8F8] border-t border-[#DAC1C2]/30 shadow-[0_-4px_16px_rgba(45,36,38,0.06)] backdrop-blur-md"
    >
      <div className="max-w-md md:max-w-3xl lg:max-w-5xl mx-auto flex justify-around items-center px-4 py-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`flex flex-col items-center justify-center transition-all duration-150 active:scale-95 ${
                isActive
                  ? 'bg-[#F58D99]/30 text-[#712532] rounded-full px-5 py-1.5 font-bold shadow-xs'
                  : 'text-[#544244] hover:text-[#98434F] px-3 py-1.5 font-medium'
              }`}
            >
              <span
                className={`material-symbols-outlined text-2xl ${
                  isActive ? 'material-symbols-fill' : ''
                }`}
              >
                {tab.icon}
              </span>
              <span className="text-xs mt-0.5 tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
