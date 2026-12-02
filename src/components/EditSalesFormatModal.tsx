import React, { useState, useEffect } from 'react';
import { SalesFormat } from '../types';
import { formatBRL } from '../utils/gelatoMath';

interface EditSalesFormatModalProps {
  isOpen: boolean;
  onClose: () => void;
  formatToEdit: SalesFormat | null; // null means creating a new format
  onSave: (format: SalesFormat) => void;
  onDelete?: (id: string) => void;
  actionsDisabled?: boolean;
  error?: string;
  currentGelatoCostPerGram?: number;
}

const AVAILABLE_ICONS = [
  { id: 'coffee', label: 'Copinho' },
  { id: 'bakery_dining', label: 'Casquinha / Cone' },
  { id: 'takeout_dining', label: 'Pote Térmico' },
  { id: 'kitchen', label: 'Cuba / Panetta' },
  { id: 'cake', label: 'Sobremesa / Especial' },
  { id: 'icecream', label: 'Picolé / Palito' },
];

export const EditSalesFormatModal: React.FC<EditSalesFormatModalProps> = ({
  isOpen,
  onClose,
  formatToEdit,
  onSave,
  onDelete,
  actionsDisabled = false,
  error,
  currentGelatoCostPerGram = 0.0138,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [portionGrams, setPortionGrams] = useState<string>('120');
  const [packagingName, setPackagingName] = useState('Copinho + Pazinha');
  const [packagingCost, setPackagingCost] = useState<string>('0.85');
  const [suggestedPrice, setSuggestedPrice] = useState<string>('16.00');
  const [icon, setIcon] = useState('coffee');
  const [isSpecialTub, setIsSpecialTub] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    if (formatToEdit) {
      setName(formatToEdit.name);
      setDescription(formatToEdit.description || '');
      setPortionGrams(formatToEdit.portionGrams.toString());
      setPackagingName(formatToEdit.packagingName || 'Embalagem');
      setPackagingCost(formatToEdit.packagingCost.toString());
      setSuggestedPrice(formatToEdit.suggestedPrice.toString());
      setIcon(formatToEdit.icon || 'coffee');
      setIsSpecialTub(Boolean(formatToEdit.isSpecialTub));
    } else {
      setName('');
      setDescription('');
      setPortionGrams('120');
      setPackagingName('Copinho + Pazinha');
      setPackagingCost('0.85');
      setSuggestedPrice('16.00');
      setIcon('coffee');
      setIsSpecialTub(false);
    }
  }, [formatToEdit, isOpen]);

  if (!isOpen) return null;

  const portionNum = Math.max(0, parseFloat(portionGrams.replace(',', '.')) || 0);
  const packCostNum = Math.max(0, parseFloat(packagingCost.replace(',', '.')) || 0);
  const priceNum = Math.max(0, parseFloat(suggestedPrice.replace(',', '.')) || 0);

  const gelatoCost = portionNum * currentGelatoCostPerGram;
  const totalCost = gelatoCost + packCostNum;
  const grossProfit = priceNum - totalCost;
  const marginPercentage = priceNum > 0 ? (grossProfit / priceNum) * 100 : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (actionsDisabled) return;
    if (!name.trim()) return;

    const saved: SalesFormat = {
      id: formatToEdit ? formatToEdit.id : 'format-' + crypto.randomUUID(),
      name: name.trim(),
      description: description.trim() || 'Formato de venda configurado',
      portionGrams: portionNum,
      gelatoCost: Math.round(gelatoCost * 100) / 100,
      packagingCost: packCostNum,
      packagingName: packagingName.trim() || 'Embalagem',
      totalCost: Math.round(totalCost * 100) / 100,
      suggestedPrice: priceNum,
      currentPrice: priceNum,
      marginPercentage: Math.round(marginPercentage * 10) / 10,
      grossProfit: Math.round(grossProfit * 100) / 100,
      icon,
      isSpecialTub,
    };

    onSave(saved);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#98434F] text-white flex items-center justify-center shadow-xs">
              <span className="material-symbols-outlined text-lg">tune</span>
            </div>
            <div>
              <h3 className="font-bold text-[#22191B] text-sm sm:text-base leading-tight">
                {formatToEdit ? 'Ajustar Formato de Venda' : 'Novo Formato de Venda'}
              </h3>
              <p className="text-[11px] text-[#544244]">
                Configure gramatura, embalagem, preço sugerido e margem de contribuição
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#544244] hover:bg-[#F5E4E7] transition-colors"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4 flex-1 min-h-0 text-xs overscroll-contain">
          {/* Nome e Ícone */}
          <div className="grid grid-cols-12 gap-3 items-end">
            <div className="col-span-8 sm:col-span-9">
              <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                Nome do Formato *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ex: Casquinha Waffle Dupla, Pote Térmico 1kg"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-bold focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs"
              />
            </div>

            <div className="col-span-4 sm:col-span-3">
              <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                Ícone
              </label>
              <select
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-bold focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs"
              >
                {AVAILABLE_ICONS.map((ic) => (
                  <option key={ic.id} value={ic.id}>
                    {ic.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Descrição Comercial */}
          <div>
            <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
              Descrição / Detalhes de Apresentação
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ex: Cone artesanal feito na hora com colher biodegradável"
              className="w-full h-9 px-3 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs"
            />
          </div>

          {/* Gramatura de Gelato e Preço de Venda */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                Peso da Porção de Gelato (g) *
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={portionGrams}
                  onChange={(e) => setPortionGrams(e.target.value)}
                  placeholder="120"
                  className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono font-bold focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs"
                />
                <span className="absolute right-3 top-2.5 text-[#544244] font-bold pointer-events-none">
                  g
                </span>
              </div>
            </div>

            <div>
              <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                Preço de Venda Sugerido (R$) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 font-mono font-bold text-[#544244]">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={suggestedPrice}
                  onChange={(e) => setSuggestedPrice(e.target.value)}
                  placeholder="16.00"
                  className="w-full h-10 pl-9 pr-3 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono font-bold focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs"
                />
              </div>
            </div>
          </div>

          {/* Embalagem & Custo Unitário */}
          <div className="bg-[#FFF0F2]/70 p-3 rounded-xl border border-[#DAC1C2]/50 space-y-2.5">
            <span className="text-[11px] font-bold text-[#98434F] uppercase tracking-wider block">
              Insumo de Embalagem Associado
            </span>
            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-7">
                <label className="block text-[10px] font-bold text-[#544244] uppercase mb-0.5">
                  Nome da Embalagem
                </label>
                <input
                  type="text"
                  value={packagingName}
                  onChange={(e) => setPackagingName(e.target.value)}
                  placeholder="ex: Casquinha Waffle / Copo M"
                  className="w-full h-9 px-2.5 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
                />
              </div>
              <div className="col-span-5">
                <label className="block text-[10px] font-bold text-[#544244] uppercase mb-0.5">
                  Custo Embalagem (R$)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-2 font-mono font-bold text-[#544244] text-[11px]">
                    R$
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={packagingCost}
                    onChange={(e) => setPackagingCost(e.target.value)}
                    placeholder="0.85"
                    className="w-full h-9 pl-8 pr-2 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Checkbox Cuba de Vitrine Especial */}
          <div className="pt-0.5">
            <label className="flex items-center gap-2 p-2.5 bg-white rounded-xl border border-[#DAC1C2]/40 cursor-pointer hover:bg-[#FBEAEC] transition-colors">
              <input
                type="checkbox"
                checked={isSpecialTub}
                onChange={(e) => setIsSpecialTub(e.target.checked)}
                className="w-4 h-4 text-[#98434F] rounded border-[#DAC1C2] focus:ring-[#98434F]"
              />
              <div>
                <span className="text-xs font-bold text-[#22191B] block">
                  É Cuba de Vitrine / Panetta Especial
                </span>
                <span className="text-[10px] text-[#544244] block">
                  Destaque visual especial no cardápio de produção
                </span>
              </div>
            </label>
          </div>

          {/* Live Preview de Margem e Lucro Bruto */}
          <div className="p-3.5 bg-gradient-to-br from-[#E6FAF7] to-[#D5F5F0] border border-[#006B5F]/30 rounded-xl space-y-2 shadow-2xs">
            <div className="flex items-center justify-between border-b border-[#006B5F]/20 pb-2">
              <span className="text-xs text-[#006B5F] font-bold flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">analytics</span>
                Resultado Econômico Estimado:
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#006B5F] text-white font-mono">
                {marginPercentage.toFixed(1).replace('.', ',')}% margem
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="bg-white/80 p-2 rounded-lg border border-[#006B5F]/15">
                <span className="text-[10px] text-[#544244] block">Custo Gelato</span>
                <strong className="text-[#22191B] font-mono block mt-0.5">
                  {formatBRL(gelatoCost)}
                </strong>
                <span className="text-[9px] text-[#877273]">
                  ({portionNum}g a {formatBRL(currentGelatoCostPerGram)}/g)
                </span>
              </div>

              <div className="bg-white/80 p-2 rounded-lg border border-[#006B5F]/15">
                <span className="text-[10px] text-[#544244] block">Custo Total (CPV)</span>
                <strong className="text-[#BA1A1A] font-mono block mt-0.5">
                  {formatBRL(totalCost)}
                </strong>
                <span className="text-[9px] text-[#877273]">
                  (Gelato + Embalagem)
                </span>
              </div>

              <div className="bg-white/80 p-2 rounded-lg border border-[#006B5F]/15">
                <span className="text-[10px] text-[#544244] block">Lucro Bruto</span>
                <strong className="text-[#006B5F] font-mono block mt-0.5">
                  {formatBRL(grossProfit)}
                </strong>
                <span className="text-[9px] text-[#877273]">
                  por unidade
                </span>
              </div>
            </div>
          </div>

          {error && <p role="alert" className="pt-2 text-sm text-red-700">{error}</p>}

          {/* Rodapé e Ações */}
          <div className="pt-3 border-t border-[#DAC1C2]/30 flex items-center justify-between">
            {formatToEdit && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-1.5 bg-[#FFF0F2] p-1 rounded-xl border border-[#BA1A1A]/30">
                  <span className="text-xs text-[#BA1A1A] font-bold px-1">Excluir?</span>
                  <button
                    type="button"
                    disabled={actionsDisabled}
                    onClick={() => onDelete(formatToEdit.id)}
                    className="px-2.5 py-1 rounded-full bg-[#BA1A1A] text-white text-xs font-bold hover:bg-[#93000A] active:scale-95"
                  >
                    Sim
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 rounded-full bg-white border border-[#DAC1C2] text-xs font-semibold text-[#544244]"
                  >
                    Não
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="px-3 py-1.5 rounded-full text-[#BA1A1A] hover:bg-[#FFDAD6] text-xs font-bold transition-colors flex items-center gap-1 active:scale-95"
                >
                  <span className="material-symbols-outlined text-sm">delete</span>
                  <span>Excluir</span>
                </button>
              )
            ) : (
              <div></div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={actionsDisabled}
                className="px-5 py-2 rounded-full bg-[#98434F] text-white hover:brightness-110 text-xs font-bold shadow-xs active:scale-95 transition-all flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">save</span>
                <span>Salvar Formato</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
