import React, { useState, useEffect, useRef } from 'react';
import { Employee } from '../types';
import {
  PRESET_STAFF_AVATARS,
  compressAndResizeImage,
  DEFAULT_AVATAR,
} from '../utils/imageUtils';
import { hashPassword } from '../utils/security';

interface EditEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (employee: Employee) => void;
  onDelete?: (employeeId: string) => void;
  employee: Employee | null;
}

export const EditEmployeeModal: React.FC<EditEmployeeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  employee,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Gelatiere (Produção)');
  const [shift, setShift] = useState('Turno Manhã (07h - 15h)');
  const [salary, setSalary] = useState('2800.00');
  const [status, setStatus] = useState<'Ativo' | 'Férias'>('Ativo');
  const [hireDate, setHireDate] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('123');
  const [showPassword, setShowPassword] = useState(false);
  const [roleType, setRoleType] = useState<'admin' | 'padrao'>('padrao');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [activePhotoTab, setActivePhotoTab] = useState<'none' | 'url' | 'presets'>('none');
  const [urlInput, setUrlInput] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (employee) {
      setName(employee.name);
      setRole(employee.role);
      setShift(employee.shift);
      setSalary(employee.baseSalaryWithTaxes.toString());
      setStatus(employee.status);
      setHireDate(employee.hireDate);
      setUsername(employee.username || employee.name.toLowerCase().split(' ')[0].replace(/[^a-z0-9]/g, ''));
      setPassword(employee.password || '123');
      setRoleType(employee.roleType || 'padrao');
      setAvatarUrl(employee.avatarUrl || '');
      setUrlInput(employee.avatarUrl || '');
      setActivePhotoTab('none');
      setUploadError(null);
      setShowDeleteConfirm(false);
    }
  }, [employee, isOpen]);

  if (!isOpen || !employee) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsProcessingImage(true);

    try {
      const resizedBase64 = await compressAndResizeImage(file, 280, 0.85);
      setAvatarUrl(resizedBase64);
      setUrlInput('');
      setActivePhotoTab('none');
    } catch (err: any) {
      setUploadError(err?.message || 'Falha ao processar imagem selecionada.');
    } finally {
      setIsProcessingImage(false);
      // Reset input value so the same file can be selected again if needed
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleApplyUrl = () => {
    if (urlInput.trim()) {
      setAvatarUrl(urlInput.trim());
      setActivePhotoTab('none');
      setUploadError(null);
    }
  };

  const handleSelectPreset = (url: string) => {
    setAvatarUrl(url);
    setUrlInput(url);
    setActivePhotoTab('none');
    setUploadError(null);
  };

  const handleRemovePhoto = () => {
    setAvatarUrl('');
    setUrlInput('');
    setActivePhotoTab('none');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanUser =
      username.trim().toLowerCase() ||
      name.trim().toLowerCase().split(' ')[0].replace(/[^a-z0-9]/g, '');

    let finalPassword = password.trim() || '123';
    const isAlreadyHash =
      employee.password && employee.password === password && /^[0-9a-f]{64}$/.test(password);
    if (!isAlreadyHash) {
      finalPassword = await hashPassword(finalPassword);
    }

    const updatedEmp: Employee = {
      ...employee,
      name: name.trim(),
      role: role.trim(),
      shift: shift.trim(),
      hireDate: hireDate || employee.hireDate,
      baseSalaryWithTaxes: parseFloat(salary.replace(',', '.')) || 2500,
      avatarUrl: avatarUrl.trim() || DEFAULT_AVATAR,
      status,
      username: cleanUser,
      password: finalPassword,
      roleType,
    };

    onSave(updatedEmp);
    onClose();
  };

  const handleDelete = () => {
    if (onDelete && employee) {
      onDelete(employee.id);
      onClose();
    }
  };

  const initials = name
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || 'FC';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-lg overflow-hidden flex flex-col shadow-2xl my-auto animate-in fade-in zoom-in-95 max-h-[92vh]">
        {/* Modal Header */}
        <div className="p-3.5 sm:p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2] flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F]">badge</span>
            <div>
              <h3 className="font-bold text-[#22191B] text-base leading-tight">Editar Colaborador</h3>
              <p className="text-[11px] text-[#544244]">Atualize os dados e a foto de perfil da equipe</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244] transition-colors"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs overflow-y-auto">
          {/* SECTION: FOTO DO FUNCIONÁRIO */}
          <div className="bg-white p-3.5 rounded-xl border border-[#DAC1C2]/40 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-bold text-[#22191B] flex items-center gap-1.5 text-xs">
                <span className="material-symbols-outlined text-sm text-[#98434F]">photo_camera</span>
                Foto do Colaborador
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="text-[11px] font-semibold text-[#BA1A1A] hover:underline flex items-center gap-0.5"
                >
                  <span className="material-symbols-outlined text-xs">delete</span>
                  Remover foto
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* Photo Avatar Preview with Camera Overlay */}
              <div className="relative group cursor-pointer flex-shrink-0" onClick={() => fileInputRef.current?.click()}>
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#F5E4E7] border-2 border-[#98434F]/30 shadow-xs flex items-center justify-center">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={name || 'Avatar'}
                      className="w-full h-full object-cover group-hover:opacity-85 transition-opacity"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-[#FBEAEC] text-[#98434F]">
                      <span className="text-xl font-bold font-mono">{initials}</span>
                      <span className="text-[9px] mt-0.5 font-medium">Sem foto</span>
                    </div>
                  )}
                </div>

                {/* Camera badge overlay */}
                <div
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 bg-[#98434F] text-white rounded-full flex items-center justify-center shadow-md hover:scale-110 active:scale-95 transition-all"
                  title="Trocar Foto"
                >
                  <span className="material-symbols-outlined text-sm">photo_camera</span>
                </div>

                {isProcessingImage && (
                  <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center text-white">
                    <span className="material-symbols-outlined text-lg animate-spin">progress_activity</span>
                  </div>
                )}
              </div>

              {/* Action Buttons to Choose or Upload Photo */}
              <div className="flex-1 space-y-2 w-full text-center sm:text-left">
                <div className="flex flex-wrap gap-1.5 justify-center sm:justify-start">
                  {/* Button 1: File Upload */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-[#98434F] text-white text-[11px] font-bold hover:brightness-105 active:scale-95 transition-all flex items-center gap-1 shadow-2xs"
                  >
                    <span className="material-symbols-outlined text-xs">upload</span>
                    <span>Carregar Foto</span>
                  </button>

                  {/* Button 2: Web URL Toggle */}
                  <button
                    type="button"
                    onClick={() => setActivePhotoTab(activePhotoTab === 'url' ? 'none' : 'url')}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-all flex items-center gap-1 active:scale-95 ${
                      activePhotoTab === 'url'
                        ? 'bg-[#FFF0F2] text-[#98434F] border-[#98434F]'
                        : 'border-[#DAC1C2]/60 text-[#544244] hover:bg-[#FBEAEC]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-xs">link</span>
                    <span>Link da Web</span>
                  </button>

                  {/* Button 3: Presets Gallery Toggle */}
                  <button
                    type="button"
                    onClick={() => setActivePhotoTab(activePhotoTab === 'presets' ? 'none' : 'presets')}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-all flex items-center gap-1 active:scale-95 ${
                      activePhotoTab === 'presets'
                        ? 'bg-[#FFF0F2] text-[#98434F] border-[#98434F]'
                        : 'border-[#DAC1C2]/60 text-[#544244] hover:bg-[#FBEAEC]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-xs">face</span>
                    <span>Avatares Prontos</span>
                  </button>
                </div>

                <p className="text-[10px] text-[#877273]">
                  Formatos aceitos: JPG, PNG, WEBP. Fotos do celular ou câmera são compactadas automaticamente para máxima rapidez.
                </p>

                {uploadError && (
                  <p className="text-[11px] text-[#BA1A1A] font-medium bg-[#FFDAD6]/30 px-2.5 py-1 rounded-md">
                    {uploadError}
                  </p>
                )}
              </div>
            </div>

            {/* Hidden Input for Real File / Camera Upload */}
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Sub-Panel: Direct Web URL Input */}
            {activePhotoTab === 'url' && (
              <div className="pt-2 border-t border-[#DAC1C2]/30 space-y-2 animate-in fade-in">
                <label className="text-[11px] font-bold text-[#544244] block">
                  Cole o endereço direto da imagem (URL HTTPS)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://exemplo.com/minha-foto.jpg"
                    className="flex-1 h-9 px-3 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-xs text-[#22191B] outline-none focus:ring-1 focus:ring-[#98434F]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyUrl}
                    className="px-3 h-9 rounded-lg bg-[#98434F] text-white text-xs font-bold hover:brightness-105 active:scale-95"
                  >
                    Aplicar
                  </button>
                </div>
              </div>
            )}

            {/* Sub-Panel: Curated Gelateria Staff Avatars Gallery */}
            {activePhotoTab === 'presets' && (
              <div className="pt-2 border-t border-[#DAC1C2]/30 space-y-2 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#544244]">
                    Selecione um perfil ilustrativo da equipe:
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePhotoTab('none')}
                    className="text-[10px] text-[#877273] hover:text-[#22191B]"
                  >
                    Fechar galeria
                  </button>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-4 gap-2">
                  {PRESET_STAFF_AVATARS.map((preset) => {
                    const isSelected = avatarUrl === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset.url)}
                        className={`group relative rounded-xl overflow-hidden border-2 p-0.5 text-left transition-all ${
                          isSelected
                            ? 'border-[#98434F] ring-2 ring-[#98434F]/30 bg-[#FFF0F2]'
                            : 'border-[#DAC1C2]/50 hover:border-[#98434F]/50 bg-white'
                        }`}
                      >
                        <div className="aspect-square w-full rounded-lg overflow-hidden bg-[#F5E4E7]">
                          <img
                            src={preset.url}
                            alt={preset.label}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <div className="p-1 text-center">
                          <span className="text-[10px] font-medium text-[#22191B] block truncate">
                            {preset.label}
                          </span>
                        </div>
                        {isSelected && (
                          <div className="absolute top-1 right-1 w-4 h-4 bg-[#98434F] text-white rounded-full flex items-center justify-center">
                            <span className="material-symbols-outlined text-[10px]">check</span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* SECTION: INFORMAÇÕES PESSOAIS */}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
              <label className="font-bold text-[#22191B] block mb-1">Status Operacional</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
              >
                <option value="Ativo">● Ativo na Escala</option>
                <option value="Férias">🏖 Em Férias</option>
              </select>
            </div>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">
                Salário Base + Encargos (R$) *
              </label>
              <input
                type="text"
                required
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                placeholder="2800.00"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Data de Admissão</label>
              <input
                type="text"
                value={hireDate}
                onChange={(e) => setHireDate(e.target.value)}
                placeholder="12/01/2023"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>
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
                  placeholder="ex: carolina"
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

          {/* Delete confirmation box */}
          {showDeleteConfirm && (
            <div className="p-3 bg-[#FFDAD6]/30 border border-[#BA1A1A]/30 rounded-xl space-y-2">
              <p className="text-xs text-[#BA1A1A] font-bold">
                Tem certeza que deseja excluir o colaborador "{employee.name}"?
              </p>
              <p className="text-[11px] text-[#544244]">
                Esta ação removerá o colaborador da folha salarial e dos custos da empresa.
              </p>
              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-3 py-1 text-xs rounded-full border border-[#DAC1C2] text-[#544244]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-3 py-1 text-xs font-bold rounded-full bg-[#BA1A1A] text-white hover:brightness-110"
                >
                  Confirmar Exclusão
                </button>
              </div>
            </div>
          )}

          {/* Modal Footer */}
          <div className="pt-3 flex items-center justify-between border-t border-[#DAC1C2]/30 flex-shrink-0">
            {onDelete && !showDeleteConfirm && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-3 py-2 text-xs font-bold text-[#BA1A1A] hover:bg-[#FFDAD6]/30 rounded-full transition-all flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">delete</span>
                <span>Excluir</span>
              </button>
            )}

            <div className="flex gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#98434F] text-white text-xs font-bold shadow-xs hover:brightness-110 active:scale-95 transition-all flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-xs">check</span>
                <span>Salvar Alterações</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
