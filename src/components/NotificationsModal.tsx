import React from 'react';
import { FinancialBill, Ingredient } from '../types';
import { formatBRL } from '../utils/gelatoMath';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  criticalIngredients: Ingredient[];
  urgentBills: FinancialBill[];
  onRestock: (ingredient: Ingredient) => void;
  onPayBill: (billId: string) => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  criticalIngredients,
  urgentBills,
  onRestock,
  onPayBill,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-md max-h-[85vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F]">notifications_active</span>
            <div>
              <h3 className="font-bold text-[#22191B] text-base leading-tight">
                Central de Alertas & Notificações
              </h3>
              <p className="text-xs text-[#544244]">Operação e Financeiro Hale Hana</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244] active:scale-95"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto custom-scrollbar space-y-4 flex-1 min-h-0 overscroll-contain">
          {/* Temperature Status */}
          <div className="p-3 bg-[#E6FAF7] border border-[#006B5F]/20 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[#006B5F]">thermostat</span>
              <div>
                <span className="text-xs font-bold text-[#006B5F] block">Câmara Fria & Vitrine</span>
                <span className="text-sm font-bold text-[#22191B]">-13.5°C • Ideal (-14°C a -12°C)</span>
              </div>
            </div>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#006B5F] text-white font-bold">OK</span>
          </div>

          {/* Critical Ingredients Alert */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#BA1A1A] uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">warning</span>
                Insumos em Nível Crítico ({criticalIngredients.length})
              </span>
            </div>
            {criticalIngredients.length === 0 ? (
              <p className="text-xs text-[#544244] italic p-2 bg-[#FFFFFF] rounded-lg">
                Nenhum ingrediente abaixo do estoque mínimo.
              </p>
            ) : (
              criticalIngredients.map((ing) => (
                <div
                  key={ing.id}
                  className="bg-white p-3 rounded-xl border border-[#DAC1C2]/40 flex items-center justify-between gap-2 shadow-xs"
                >
                  <div>
                    <h4 className="font-bold text-sm text-[#22191B] leading-tight">{ing.name}</h4>
                    <p className="text-xs text-[#BA1A1A] font-semibold mt-0.5">
                      Restam apenas {ing.stockGrams.toLocaleString('pt-BR')}g (Mín: {ing.minStockThresholdGrams}g)
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      onRestock(ing);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#FFDAD6] hover:bg-[#BA1A1A] hover:text-white text-[#93000A] text-xs font-bold transition-colors active:scale-95 flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-xs">add_shopping_cart</span>
                    Repor
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Urgent Bills Alert */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#E67E22] uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">schedule</span>
                Contas que Exigem Atenção ({urgentBills.length})
              </span>
            </div>
            {urgentBills.length === 0 ? (
              <p className="text-xs text-[#544244] italic p-2 bg-[#FFFFFF] rounded-lg">
                Nenhuma conta atrasada ou com vencimento para hoje.
              </p>
            ) : (
              urgentBills.map((bill) => (
                <div
                  key={bill.id}
                  className="bg-white p-3 rounded-xl border border-[#DAC1C2]/40 flex items-center justify-between gap-2 shadow-xs"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-[#22191B]">{bill.title}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                          bill.status === 'Atrasado'
                            ? 'bg-[#FFDAD6] text-[#BA1A1A]'
                            : 'bg-[#FFF3E6] text-[#E67E22]'
                        }`}
                      >
                        {bill.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#544244]">{bill.description}</p>
                    <span className="text-sm font-bold font-mono text-[#98434F]">
                      {formatBRL(bill.amount)}
                    </span>
                  </div>
                  <button
                    onClick={() => onPayBill(bill.id)}
                    className="px-3 py-1.5 rounded-full bg-[#98434F] text-white hover:brightness-110 text-xs font-bold transition-all active:scale-95"
                  >
                    Pagar Pix
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-[#DAC1C2]/30 bg-[#FFF0F2] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-full bg-white border border-[#DAC1C2]/50 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
