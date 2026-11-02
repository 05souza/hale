import React, { useState, useEffect } from 'react';
import { AuthUser } from '../types';

interface HeaderProps {
  currentTab: string;
  onOpenNotifications: () => void;
  unreadAlertsCount: number;
  onNavigateHome: () => void;
  currentUser?: AuthUser | null;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenNotifications,
  unreadAlertsCount,
  onNavigateHome,
  currentUser,
  onLogout,
}) => {
  const isAdmin = currentUser?.roleType === 'admin';
  const isMaster = currentUser?.isMaster;

  // Monitoramento do status de conexão à nuvem em tempo real
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FFF8F8] border-b border-[#DAC1C2]/30 shadow-xs backdrop-blur-md">
      <div className="flex items-center justify-between px-3 sm:px-6 lg:px-8 h-16 max-w-7xl mx-auto">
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
            <span className="text-xl font-bold tracking-tight text-[#98434F] leading-none">
              Hale Hana
            </span>
          </div>
        </div>

        {/* Right Action Icons & User Status */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Cloud Sync Status Icon (Apenas imagem: Nuvem Verde / Nuvem Interrompida) */}
          <div
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all ${
              isOnline
                ? 'text-[#006B5F] bg-[#E6FAF7]/80'
                : 'text-[#BA1A1A] bg-[#FFDAD6]/90 animate-pulse'
            }`}
            title={
              isOnline
                ? 'Conectado à nuvem (Firestore em tempo real)'
                : 'Conexão interrompida com a nuvem'
            }
            aria-label={isOnline ? 'Nuvem Conectada' : 'Nuvem Interrompida'}
          >
            <span className="material-symbols-outlined text-xl sm:text-2xl">
              {isOnline ? 'cloud_done' : 'cloud_off'}
            </span>
          </div>

          {/* Notifications Button */}
          <button
            onClick={onOpenNotifications}
            aria-label="Notificações"
            className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#98434F] hover:bg-[#FBEAEC] active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-xl sm:text-2xl">notifications</span>
            {unreadAlertsCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#BA1A1A] ring-2 ring-[#FFF8F8] animate-ping"></span>
            )}
            {unreadAlertsCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#BA1A1A] ring-2 ring-[#FFF8F8]"></span>
            )}
          </button>

          {/* Current User Badge & Avatar */}
          {currentUser && (
            <div className="flex items-center gap-2 pl-1 sm:pl-2 border-l border-[#DAC1C2]/40">
              <div className="hidden sm:flex flex-col text-right leading-tight">
                <span className="text-xs font-bold text-[#22191B] truncate max-w-[120px]">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-[#544244] flex items-center justify-end gap-1">
                  {isMaster ? (
                    <span className="font-bold text-[#BA1A1A] bg-[#FFDAD6] px-1.5 py-0.2 rounded-full">
                      Master Admin
                    </span>
                  ) : isAdmin ? (
                    <span className="font-bold text-[#98434F] bg-[#FFF0F2] px-1.5 py-0.2 rounded-full">
                      Admin
                    </span>
                  ) : (
                    <span className="font-bold text-[#544244] bg-[#F3EDED] px-1.5 py-0.2 rounded-full">
                      Padrão
                    </span>
                  )}
                </span>
              </div>

              {/* User Avatar */}
              <div
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full ring-2 ring-[#F58D99]/40 overflow-hidden flex-shrink-0 bg-[#F5E4E7] shadow-xs relative flex items-center justify-center font-bold text-xs text-[#98434F]"
                title={`${currentUser.name} (${currentUser.roleType})`}
              >
                {currentUser.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : null}
                <span>
                  {currentUser.name
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase()}
                </span>
              </div>

              {/* Logout Button */}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  title="Sair do sistema (Logout)"
                  aria-label="Sair"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[#544244] hover:text-[#BA1A1A] hover:bg-[#FFDAD6]/50 active:scale-95 transition-all ml-0.5 sm:ml-1"
                >
                  <span className="material-symbols-outlined text-lg sm:text-xl">logout</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

