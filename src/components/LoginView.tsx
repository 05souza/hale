import React, { useState } from 'react';
import { Employee, AuthUser } from '../types';
import { MASTER_ADMIN_CREDENTIALS } from '../data/initialData';
import { verifyPassword } from '../utils/security';

interface LoginViewProps {
  employees: Employee[];
  onLogin: (user: AuthUser) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ employees, onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setErrorMsg('Por favor, informe o usuário e a senha.');
      return;
    }

    setIsLoading(true);

    try {
      // 1. Check Master Admin (Hidden from team registry)
      const isMasterUser = cleanUser === MASTER_ADMIN_CREDENTIALS.username.toLowerCase();
      if (isMasterUser) {
        const isMasterPassValid = await verifyPassword(cleanPass, MASTER_ADMIN_CREDENTIALS.password);
        if (isMasterPassValid) {
          const masterUser: AuthUser = {
            id: 'usr-master-daniel',
            name: MASTER_ADMIN_CREDENTIALS.name,
            username: MASTER_ADMIN_CREDENTIALS.username,
            roleType: 'admin',
            isMaster: true,
            roleTitle: MASTER_ADMIN_CREDENTIALS.roleTitle,
            avatarUrl:
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
          };
          onLogin(masterUser);
          setIsLoading(false);
          return;
        }
      }

      // 2. Check Team Employees
      const matchedEmployee = employees.find((emp) => {
        const empUser = (emp.username || '').trim().toLowerCase();
        return empUser === cleanUser;
      });

      if (matchedEmployee) {
        const isEmployeePassValid = await verifyPassword(cleanPass, matchedEmployee.password);
        if (isEmployeePassValid) {
          const authUser: AuthUser = {
            id: matchedEmployee.id,
            name: matchedEmployee.name,
            username: matchedEmployee.username || cleanUser,
            roleType: matchedEmployee.roleType || 'padrao',
            roleTitle: matchedEmployee.role,
            avatarUrl: matchedEmployee.avatarUrl,
            isMaster: false,
          };
          onLogin(authUser);
          setIsLoading(false);
          return;
        } else {
          setErrorMsg('Senha incorreta. Tente novamente.');
          setIsLoading(false);
          return;
        }
      }

      // 3. Fallback: No matching user found
      setErrorMsg('Usuário não encontrado. Verifique seu usuário de acesso.');
    } catch (err) {
      console.error('Erro na autenticação:', err);
      setErrorMsg('Erro inesperado na verificação de acesso.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8F8] flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 py-8 selection:bg-[#F58D99] selection:text-[#712532]">
      {/* Background Decorative Blobs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-[#FFDADC]/40 blur-3xl" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-[#FBEAEC]/80 blur-3xl" />
      </div>

      <div className="w-full max-w-md">
        {/* Card Container */}
        <div className="bg-white rounded-3xl border border-[#DAC1C2]/40 shadow-xl overflow-hidden p-6 sm:p-8 space-y-6">
          {/* Logo & Header */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#FFF0F2] ring-4 ring-[#FFDADC]/60 shadow-sm mx-auto">
              <img
                src="/logo.svg"
                alt="Hale Hana"
                className="w-11 h-11 object-contain rounded-xl"
                onError={(e) => {
                  e.currentTarget.src = '/logo.png';
                }}
              />
            </div>
            <div>
              <h1 className="text-2xl font-black text-[#98434F] tracking-tight">Hale Hana</h1>
              <p className="text-xs font-semibold text-[#544244] mt-0.5">
                Gelateria Artesanal • Acesso ao Sistema
              </p>
            </div>
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FFDAD6]/60 border border-[#BA1A1A]/30 text-[#BA1A1A] text-xs flex items-center gap-2 animate-in fade-in">
              <span className="material-symbols-outlined text-base flex-shrink-0">error</span>
              <p className="font-medium flex-1">{errorMsg}</p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#22191B] mb-1.5">
                Usuário de Acesso
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#877273]">
                  <span className="material-symbols-outlined text-lg">person</span>
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="••••••••"
                  className="w-full h-11 pl-10 pr-3 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-xl text-xs sm:text-sm text-[#22191B] font-medium placeholder-[#877273]/60 focus:bg-white focus:border-[#98434F] focus:ring-2 focus:ring-[#98434F]/20 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-[#22191B]">Senha</label>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#877273]">
                  <span className="material-symbols-outlined text-lg">lock</span>
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="••••••••"
                  className="w-full h-11 pl-10 pr-10 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-xl text-xs sm:text-sm text-[#22191B] font-medium placeholder-[#877273]/60 focus:bg-white focus:border-[#98434F] focus:ring-2 focus:ring-[#98434F]/20 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#877273] hover:text-[#98434F] transition-colors"
                  aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                >
                  <span className="material-symbols-outlined text-lg">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 rounded-xl bg-[#98434F] text-white font-bold text-sm tracking-wide hover:brightness-105 active:scale-[0.99] transition-all shadow-md shadow-[#98434F]/25 flex items-center justify-center gap-2 mt-2 disabled:opacity-70"
            >
              {isLoading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Entrando...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-lg">login</span>
                  <span>Entrar no Sistema</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Footer Note */}
        <p className="text-center text-[11px] text-[#877273] mt-4">
          Usuário padrão não visualiza DRE e folha de pagamento da equipe.
        </p>
      </div>
    </div>
  );
};
