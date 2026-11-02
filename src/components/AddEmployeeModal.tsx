import React, { useState, useRef } from 'react';
import { Employee, FixedCostItem } from '../types';
import {
  PRESET_STAFF_AVATARS,
  compressAndResizeImage,
  DEFAULT_AVATAR,
} from '../utils/imageUtils';
import { hashPassword } from '../utils/security';

interface AddEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (employee: Employee) => void;
}

export const AddEmployeeModal: React.FC<AddEmployeeModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Gelatiere (Produção)');
  const [shift, setShift] = useState('Turno Manhã (07h - 15h)');
  const [salary, setSalary] = useState('2800.00');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('123');
  const [showPassword, setShowPassword] = useState(false);
  const [roleType, setRoleType] = useState<'admin' | 'padrao'>('padrao');
  const [avatarUrl, setAvatarUrl] = useState(PRESET_STAFF_AVATARS[0].url);
  const [showPresets, setShowPresets] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsProcessingImage(true);

    try {
      const resizedBase64 = await compressAndResizeImage(file, 280, 0.85);
      setAvatarUrl(resizedBase64);
      setShowPresets(false);
    } catch (err: any) {
      setUploadError(err?.message || 'Falha ao processar imagem.');
    } finally {
      setIsProcessingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const generatedUsername =
      username.trim().toLowerCase() ||
      name.trim().toLowerCase().split(' ')[0].replace(/[^a-z0-9]/g, '');

    const secureHash = await hashPassword(password.trim() || '123');

    const newEmp: Employee = {
      id: 'emp-' + Date.now(),
      name: name.trim(),
      role: role.trim(),
      shift: shift.trim(),
      hireDate: new Date().toLocaleDateString('pt-BR'),
      baseSalaryWithTaxes: parseFloat(salary.replace(',', '.')) || 2500,
      avatarUrl: avatarUrl || DEFAULT_AVATAR,
      status: 'Ativo',
      username: generatedUsername,
      password: secureHash,
      roleType,
    };

    onSave(newEmp);
    onClose();
    // Reset state
    setName('');
    setUsername('');
    setPassword('123');
    setRoleType('padrao');
    setSalary('2800.00');
    setAvatarUrl(PRESET_STAFF_AVATARS[0].url);
    setShowPresets(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl my-auto animate-in fade-in zoom-in-95 max-h-[92vh]">
        <div className="p-3.5 sm:p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F]">person_add</span>
            <h3 className="font-bold text-[#22191B] text-base">Cadastrar Colaborador</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244]"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs overflow-y-auto">
          {/* Avatar selection & upload */}
          <div className="bg-white p-3 rounded-xl border border-[#DAC1C2]/40 shadow-xs flex items-center gap-3">
            <div
              className="relative group cursor-pointer flex-shrink-0"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F5E4E7] border border-[#98434F]/30 flex items-center justify-center shadow-2xs">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <span className="material-symbols-outlined text-2xl text-[#98434F]">person</span>
                )}
              </div>
              <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-[#98434F] text-white rounded-full flex items-center justify-center shadow-xs">
                <span className="material-symbols-outlined text-[10px]">photo_camera</span>
              </div>
              {isProcessingImage && (
                <div className="absolute inset-0 bg-black/40 rounded-xl flex items-center justify-center text-white">
                  <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                </div>
              )}
            </div>

            <div className="flex-1 space-y-1">
              <span className="font-bold text-[#22191B] block text-xs">Foto de Perfil</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-md bg-[#98434F] text-white text-[11px] font-bold hover:brightness-105 active:scale-95 flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-xs">upload</span>
                  Carregar
                </button>
                <button
                  type="button"
                  onClick={() => setShowPresets(!showPresets)}
                  className="px-2.5 py-1 rounded-md border border-[#DAC1C2] text-[#544244] hover:bg-[#FBEAEC] text-[11px] font-bold flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-xs">face</span>
                  Galeria
                </button>
              </div>
              {uploadError && <p className="text-[10px] text-[#BA1A1A]">{uploadError}</p>}
            </div>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Quick preset gallery if expanded */}
          {showPresets && (
            <div className="bg-[#FFF0F2] p-2.5 rounded-xl border border-[#DAC1C2]/50 grid grid-cols-4 gap-1.5 animate-in fade-in">
              {PRESET_STAFF_AVATARS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setAvatarUrl(p.url);
                    setShowPresets(false);
                  }}
                  className={`rounded-lg overflow-hidden border p-0.5 ${
                    avatarUrl === p.url ? 'border-[#98434F] ring-1 ring-[#98434F]' : 'border-transparent'
                  }`}
                >
                  <img src={p.url} alt={p.label} className="w-full aspect-square object-cover rounded" />
                </button>
              ))}
            </div>
          )}

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Nome Completo *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex: Juliana Prado"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Cargo / Função</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            >
              <option value="Maestro Gelatiere (Produção)">Maestro Gelatiere (Produção)</option>
              <option value="Gelatiere (Produção)">Gelatiere (Produção)</option>
              <option value="Atendimento & Balcão">Atendimento & Balcão</option>
              <option value="Atendente & Barista">Atendente & Barista</option>
              <option value="Gerente de Loja">Gerente de Loja</option>
              <option value="Auxiliar de Cozinha">Auxiliar de Cozinha</option>
            </select>
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Turno de Trabalho</label>
            <input
              type="text"
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              placeholder="ex: Turno Manhã (07h - 15h)"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Salário Base + Encargos (R$) *</label>
            <input
              type="text"
              required
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              placeholder="2800.00"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          {/* Dados de Acesso ao Sistema */}
          <div className="p-3 bg-[#FFF0F2] rounded-xl border border-[#DAC1C2]/50 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#98434F]">
              <span className="material-symbols-outlined text-sm">vpn_key</span>
              <span>Acesso ao Sistema (Login)</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-[#22191B] block mb-1 text-[11px]">Usuário *</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  placeholder="ex: juliana"
                  className="w-full h-9 px-2.5 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] text-xs focus:ring-1 focus:ring-[#98434F] outline-none font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-[#22191B] block mb-1 text-[11px]">Senha *</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full h-9 pl-2.5 pr-8 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] text-xs focus:ring-1 focus:ring-[#98434F] outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#877273] hover:text-[#22191B] cursor-pointer"
                    title={showPassword ? 'Ocultar' : 'Exibir'}
                  >
                    <span className="material-symbols-outlined text-sm">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="font-bold text-[#22191B] block mb-1 text-[11px]">Tipo de Usuário *</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRoleType('padrao')}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    roleType === 'padrao'
                      ? 'bg-white border-[#98434F] ring-1 ring-[#98434F] text-[#98434F]'
                      : 'bg-white/60 border-[#DAC1C2]/40 text-[#544244] hover:bg-white'
                  }`}
                >
                  <span className="font-bold block text-xs">Padrão</span>
                  <span className="text-[10px] text-[#877273] block mt-0.5">Sem acesso a DRE/Folha</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleType('admin')}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    roleType === 'admin'
                      ? 'bg-white border-[#98434F] ring-1 ring-[#98434F] text-[#98434F]'
                      : 'bg-white/60 border-[#DAC1C2]/40 text-[#544244] hover:bg-white'
                  }`}
                >
                  <span className="font-bold block text-xs">Administrador</span>
                  <span className="text-[10px] text-[#877273] block mt-0.5">Acesso completo</span>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#DAC1C2]/30">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#98434F] text-white text-xs font-bold shadow-xs active:scale-95 flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-xs">add</span>
              Cadastrar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface AddFixedCostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (cost: FixedCostItem) => void;
}

export const AddFixedCostModal: React.FC<AddFixedCostModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Utilidades');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('800.00');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newCost: FixedCostItem = {
      id: 'fix-' + Date.now(),
      name: name.trim(),
      category: category.trim(),
      description: description.trim() || 'Despesa fixa mensal',
      amount: parseFloat(amount.replace(',', '.')) || 0,
      dueDate: '10/' + new Date().toLocaleDateString('pt-BR').slice(3),
      status: 'A Pagar',
      icon: 'receipt_long',
    };

    onSave(newCost);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl">
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F]">add_card</span>
            <h3 className="font-bold text-[#22191B] text-base">Adicionar Custo Fixo</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244]"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          <div>
            <label className="font-bold text-[#22191B] block mb-1">Nome da Despesa *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex: Internet Dedicada, Limpeza Pós-Produção"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Categoria</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            >
              <option value="Utilidades">Utilidades (Energia, Água, Gás)</option>
              <option value="Espaço Físico">Espaço Físico (Aluguel, Condomínio)</option>
              <option value="Tecnologia">Tecnologia (PDV, Softwares)</option>
              <option value="Comercial">Comercial (Marketing, Anúncios)</option>
              <option value="Serviços">Serviços (Contabilidade, Manutenção)</option>
            </select>
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Descrição</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ex: Fibra ótica 500MB + backup 4G"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Valor Mensal (R$) *</label>
            <input
              type="text"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="450.00"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#DAC1C2]/30">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#98434F] text-white text-xs font-bold shadow-xs active:scale-95"
            >
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
