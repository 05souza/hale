import React, { useState, useEffect } from 'react';
import { FinancialBill } from '../types';

interface EditTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (bill: FinancialBill) => void;
  onDelete?: (billId: string) => void;
  bill: FinancialBill | null;
}

export const EditTransactionModal: React.FC<EditTransactionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  bill,
}) => {
  const [type, setType] = useState<'PAGAR' | 'RECEBER'>('PAGAR');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<FinancialBill['status']>('A Vencer');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (bill) {
      setType(bill.type);
      setTitle(bill.title);
      setDescription(bill.description);
      setAmount(bill.amount.toString());
      setDueDate(bill.dueDate);
      setStatus(bill.status);
      setShowDeleteConfirm(false);
    }
  }, [bill, isOpen]);

  if (!isOpen || !bill) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount) return;

    const val = parseFloat(amount.replace(',', '.')) || 0;
    let dueDateFormatted = bill.dueDateFormatted;
    if (dueDate) {
      const parts = dueDate.split('-');
      if (parts.length === 3) {
        dueDateFormatted = `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    }

    const updatedBill: FinancialBill = {
      ...bill,
      type,
      title: title.trim(),
      description: description.trim(),
      amount: val,
      dueDate: dueDate || bill.dueDate,
      dueDateFormatted:
        status === 'Pago'
          ? 'Pago'
          : status === 'Recebido'
          ? 'Recebido'
          : dueDateFormatted,
      status,
      actionType: type === 'PAGAR' ? 'pix' : 'confirmar',
    };

    onSave(updatedBill);
    onClose();
  };

  const handleDelete = () => {
    if (onDelete && bill) {
      onDelete(bill.id);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95">
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span
              className={`material-symbols-outlined ${
                type === 'PAGAR' ? 'text-[#98434F]' : 'text-[#006B5F]'
              }`}
            >
              {type === 'PAGAR' ? 'edit_note' : 'price_check'}
            </span>
            <h3 className="font-bold text-[#22191B] text-base">
              Editar {type === 'PAGAR' ? 'Conta a Pagar' : 'Conta a Receber'}
            </h3>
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
              placeholder="ex: Laticínios Bela Vista"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Descrição</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ex: Compra de leite e creme de leite"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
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

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Status do Lançamento</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            >
              {type === 'PAGAR' ? (
                <>
                  <option value="A Vencer">A Vencer</option>
                  <option value="Vence Hoje">Vence Hoje</option>
                  <option value="Atrasado">Atrasado</option>
                  <option value="Pago">Pago</option>
                  <option value="Aguardando Pix">Aguardando Pix</option>
                </>
              ) : (
                <>
                  <option value="Previsto">Previsto</option>
                  <option value="A Vencer">A Vencer</option>
                  <option value="Recebido">Recebido</option>
                  <option value="Atrasado">Atrasado</option>
                </>
              )}
            </select>
          </div>

          {/* Delete confirmation */}
          {showDeleteConfirm && (
            <div className="p-3 bg-[#FFDAD6]/30 border border-[#BA1A1A]/30 rounded-xl space-y-2">
              <p className="text-xs text-[#BA1A1A] font-bold">
                Tem certeza que deseja excluir esta conta ({bill.title})?
              </p>
              <p className="text-[11px] text-[#544244]">
                Esta exclusão removerá o registro permanentemente do fluxo de caixa.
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
