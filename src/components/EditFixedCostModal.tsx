import React, { useState, useEffect } from 'react';
import { FixedCostItem } from '../types';

interface EditFixedCostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (cost: FixedCostItem) => void;
  onDelete?: (costId: string) => void;
  cost: FixedCostItem | null;
}

export const EditFixedCostModal: React.FC<EditFixedCostModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  cost,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Utilidades');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('800.00');
  const [dueDate, setDueDate] = useState('10/03/2025');
  const [status, setStatus] = useState<'Pago' | 'A Pagar'>('A Pagar');
  const [icon, setIcon] = useState('receipt_long');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (cost) {
      setName(cost.name);
      setCategory(cost.category);
      setDescription(cost.description);
      setAmount(cost.amount.toString());
      setDueDate(cost.dueDate);
      setStatus(cost.status);
      setIcon(cost.icon || 'receipt_long');
      setShowDeleteConfirm(false);
    }
  }, [cost, isOpen]);

  if (!isOpen || !cost) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const updatedCost: FixedCostItem = {
      ...cost,
      name: name.trim(),
      category: category.trim(),
      description: description.trim(),
      amount: parseFloat(amount.replace(',', '.')) || 0,
      dueDate: dueDate.trim() || cost.dueDate,
      status,
      icon,
    };

    onSave(updatedCost);
    onClose();
  };

  const handleDelete = () => {
    if (onDelete && cost) {
      onDelete(cost.id);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95">
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F]">edit_document</span>
            <h3 className="font-bold text-[#22191B] text-base">Editar Custo Fixo (DRE)</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244]"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs">
          <div>
            <label className="font-bold text-[#22191B] block mb-1">Nome do Custo *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex: Energia Trifásica, Aluguel"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
              >
                <option value="Utilidades">Utilidades (Luz, Água, Gás)</option>
                <option value="Espaço Físico">Espaço Físico (Aluguel, Condomínio)</option>
                <option value="Tecnologia">Tecnologia (PDV, Softwares)</option>
                <option value="Comercial">Comercial (Marketing, Anúncios)</option>
                <option value="Serviços">Serviços (Contabilidade, Manutenção)</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-[#22191B] block mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
              >
                <option value="Pago">Pago</option>
                <option value="A Pagar">A Pagar</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Descrição</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ex: Vencimento dia 10 • Contrato anual"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Valor Mensal (R$) *</label>
              <input
                type="text"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1200.00"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Vencimento</label>
              <input
                type="text"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                placeholder="10/03/2025"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>
          </div>

          {/* Delete confirmation box */}
          {showDeleteConfirm && (
            <div className="p-3 bg-[#FFDAD6]/30 border border-[#BA1A1A]/30 rounded-xl space-y-2">
              <p className="text-xs text-[#BA1A1A] font-bold">
                Tem certeza que deseja excluir o custo "{cost.name}"?
              </p>
              <p className="text-[11px] text-[#544244]">
                Esta despesa deixará de compor os custos fixos mensais do DRE.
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

          <div className="pt-3 flex items-center justify-between border-t border-[#DAC1C2]/30">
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
                className="px-5 py-2 rounded-full bg-[#98434F] text-white text-xs font-bold shadow-xs hover:brightness-110 active:scale-95"
              >
                Salvar Alterações
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
