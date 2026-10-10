import React from 'react';

interface HeaderProps {
  currentTab: string;
  onOpenNotifications: () => void;
  unreadAlertsCount: number;
  onNavigateHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onOpenNotifications,
  unreadAlertsCount,
  onNavigateHome,
}) => {
  const getSubheaderTitle = () => {
    switch (currentTab) {
      case 'batches':
        return 'Ficha Técnica de Receita';
      case 'inventory':
        return 'Estoque de Insumos';
      case 'costing':
        return 'Custos & Precificação';
      default:
        return 'Gestão da Gelateria';
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FFF8F8] border-b border-[#DAC1C2]/30 shadow-xs backdrop-blur-md">
      <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 h-16 max-w-7xl mx-auto">
        {/* Brand & Left Slot */}
        <div
          onClick={onNavigateHome}
          className="flex items-center gap-2.5 cursor-pointer active:scale-98 transition-transform"
        >
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden border border-[#DAC1C2]/50 shadow-xs flex-shrink-0 bg-white ring-2 ring-[#FFDADC]/70">
            <img
              src="/logo.svg"
              alt="Hale Hana Logo"
              className="w-full h-full object-contain rounded-full"
              onError={(e) => {
                e.currentTarget.src = '/logo.png';
              }}
              referrerPolicy="no-referrer"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-bold tracking-tight text-[#98434F] leading-none">
                Hale Hana
              </span>
              <span className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded-full bg-[#FFDADC] text-[#400010] font-semibold">
                Galeria da UCS • Loja 16
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-[#006B5F] animate-pulse"></span>
              <span className="text-xs text-[#006B5F] font-medium">
                Produção ativa • Aberta
              </span>
            </div>
          </div>
        </div>

        {/* Center Title for Batches / Costing */}
        <div className="hidden md:flex flex-col items-center">
          <span className="text-[10px] uppercase font-bold tracking-wider text-[#98434F]">
            Laboratório & Confeitaria
          </span>
          <span className="text-sm font-bold text-[#22191B]">
            {getSubheaderTitle()}
          </span>
        </div>

        {/* Right Action Icons */}
        <div className="flex items-center gap-1.5">
          {/* Notifications Button */}
          <button
            onClick={onOpenNotifications}
            aria-label="Notificações"
            className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#98434F] hover:bg-[#FBEAEC] active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-2xl">notifications</span>
            {unreadAlertsCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#BA1A1A] ring-2 ring-[#FFF8F8] animate-ping"></span>
            )}
            {unreadAlertsCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#BA1A1A] ring-2 ring-[#FFF8F8]"></span>
            )}
          </button>

          {/* Avatar Profile */}
          <div className="w-9 h-9 rounded-full ring-2 ring-[#F58D99]/40 overflow-hidden flex-shrink-0 bg-[#F5E4E7] shadow-xs">
            <img
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuB1QKiqMSd22vMEr3P5tdURFNIsJWGBY6zj0qEbsoet-q0YwsPM9LayLGVCSBN6cEWSLNn2rc38PpdTluoPqXn68tFV4nashq8wzitTPRvhNKWe7ZFQ1KFeVhbbV8JLjFI1TTZTF13KC9dXhnVbICaj_wsKXU9TCOmcN4xjDRcOX535-24xCwu2V7a6AjtfMii5INopvCkIcztmKFzZg5H2u6bv85A3oRX3JO9NRTwr_O78yJf_QyhQ"
              alt="Gelatiere Hale Hana"
              className="w-full h-full object-cover"
              onError={(e) => {
                // Resilient CSS Fallback if image blocked
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
        </div>
      </div>
    </header>
  );
};
