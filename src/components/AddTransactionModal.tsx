import React, { useState } from 'react';
import { FinancialBill } from '../types';

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (bill: FinancialBill) => void;
  defaultType: 'PAGAR' | 'RECEBER';
}

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  defaultType,
}) => {
  const [type, setType] = useState<'PAGAR' | 'RECEBER'>(defaultType);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount) return;

    const val = parseFloat(amount.replace(',', '.')) || 0;
    const parts = dueDate.split('-');
    const formatted = `${parts[2]}/${parts[1]}/${parts[0]}`;

    const newBill: FinancialBill = {
      id: 'trans-' + Date.now(),
      type,
      title: title.trim(),
      description: description.trim() || (type === 'PAGAR' ? 'Despesa Geral' : 'Venda Loja'),
      amount: val,
      dueDate,
      dueDateFormatted: `Vencimento: ${formatted}`,
      status: type === 'PAGAR' ? 'A Vencer' : 'Previsto',
      actionType: type === 'PAGAR' ? 'pix' : 'confirmar',
    };

    onSave(newBill);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl">
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span
              className={`material-symbols-outlined ${
                type === 'PAGAR' ? 'text-[#98434F]' : 'text-[#006B5F]'
              }`}
            >
              {type === 'PAGAR' ? 'outbox' : 'inbox'}
            </span>
            <h3 className="font-bold text-[#22191B] text-base">
              {type === 'PAGAR' ? 'Nova Conta a Pagar' : 'Novo Recebimento'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244]"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          {/* Switch Type */}
          <div className="flex gap-1 p-1 bg-[#FBEAEC] rounded-xl">
            <button
              type="button"
              onClick={() => setType('PAGAR')}
              className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                type === 'PAGAR'
                  ? 'bg-[#98434F] text-white shadow-xs'
                  : 'text-[#544244] hover:text-[#98434F]'
              }`}
            >
              Conta a Pagar
            </button>
            <button
              type="button"
              onClick={() => setType('RECEBER')}
              className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                type === 'RECEBER'
                  ? 'bg-[#006B5F] text-white shadow-xs'
                  : 'text-[#544244] hover:text-[#006B5F]'
              }`}
            >
              A Receber
            </button>
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">
              {type === 'PAGAR' ? 'Credor / Fornecedor *' : 'Cliente / Origem *'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'PAGAR' ? 'ex: Distribuidora de Frutas, Equatorial' : 'ex: Buffet Evento, Repasse Stone'}
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Descrição</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ex: Faturamento quinzenal de leite e creme"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Valor (R$) *</label>
              <input
                type="text"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1500.00"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Data Vencimento *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
              />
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
              className={`px-5 py-2 rounded-full text-white text-xs font-bold shadow-xs active:scale-95 ${
                type === 'PAGAR' ? 'bg-[#98434F]' : 'bg-[#006B5F]'
              }`}
            >
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
