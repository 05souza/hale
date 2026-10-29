import React, { useState, useEffect, useMemo } from 'react';
import { Ingredient } from '../types';
import {
  DuplicateCandidate,
  calculateWeightedAverageCost,
  formatBRL,
  formatGrams,
} from '../utils/gelatoMath';

interface DuplicateIngredientModalProps {
  isOpen: boolean;
  candidate?: DuplicateCandidate | null;
  candidates?: DuplicateCandidate[];
  newIngredient: Partial<Ingredient>;
  newWeightGrams: number;
  newTotalCost: number;
  onUnifyWithExisting: (existing: Ingredient, updatedIngredient: Ingredient) => void;
  onCreateAsNew: () => void;
  onCancel: () => void;
}

export const DuplicateIngredientModal: React.FC<DuplicateIngredientModalProps> = ({
  isOpen,
  candidate,
  candidates = [],
  newIngredient,
  newWeightGrams,
  newTotalCost,
  onUnifyWithExisting,
  onCreateAsNew,
  onCancel,
}) => {
  const allCandidates = useMemo(() => {
    if (candidates && candidates.length > 0) return candidates;
    if (candidate) return [candidate];
    return [];
  }, [candidates, candidate]);

  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    setSelectedIndex(0);
  }, [allCandidates]);

  if (!isOpen || allCandidates.length === 0) return null;

  const currentCandidate = allCandidates[selectedIndex] || allCandidates[0];
  const existing = currentCandidate.ingredient;
  const existingWeight = existing.stockGrams;
  const existingCostPerGram = existing.costPerGram;

  // Cálculo do Custo Médio Ponderado (CMP)
  const cmp = calculateWeightedAverageCost(
    existingWeight,
    existingCostPerGram,
    newWeightGrams,
    newTotalCost
  );

  const handleUnifyClick = () => {
    // Criação do insumo existente atualizado com saldo somado e CMP recalculado
    const updated: Ingredient = {
      ...existing,
      stockGrams: cmp.combinedWeightGrams,
      costPerGram: cmp.weightedCostPerGram,
      lastBatchCost: newTotalCost > 0 ? newTotalCost : existing.lastBatchCost,
      // Se a capacidade máxima for menor que o novo saldo, expande suavemente
      maxCapacityGrams: Math.max(existing.maxCapacityGrams, cmp.combinedWeightGrams * 1.5),
    };

    onUnifyWithExisting(existing, updated);
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-2xl w-full max-w-xl max-h-[92vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Header de Alerta de Duplicidade */}
        <div className="p-4 bg-[#FEF7EC] border-b border-[#F7C98B]/50 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#B25E00] text-white flex items-center justify-center shrink-0 shadow-xs">
              <span className="material-symbols-outlined text-2xl">content_copy</span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#B25E00] text-white">
                  Alerta de Duplicidade
                </span>
                <span className="text-[11px] text-[#8A4A00] font-semibold">
                  {currentCandidate.reason}
                </span>
              </div>
              <h3 className="font-bold text-[#22191B] text-base mt-1 leading-snug">
                Insumo Similar / Homônimo Já Cadastrado
              </h3>
              <p className="text-xs text-[#544244] mt-0.5">
                Detectamos que o insumo <strong>&quot;{existing.name}&quot;</strong> já existe no almoxarifado. Escolha como proceder:
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            title="Fechar / Cancelar"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#544244] hover:bg-[#F7C98B]/30 transition-colors"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Corpo Comparativo */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4 flex-1 text-xs">
          {/* Seletor quando múltiplos insumos homônimos foram detectados */}
          {allCandidates.length > 1 && (
            <div className="bg-[#FFF0F2] p-3 rounded-xl border border-[#F7C98B]/70 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#8A4A00]">
                <span className="material-symbols-outlined text-base">checklist</span>
                <span>{allCandidates.length} insumos similares detectados no estoque:</span>
              </div>
              <p className="text-[11px] text-[#544244]">
                Clique no insumo desejado para visualizar a simulação e unificar o Custo Médio Ponderado:
              </p>
              <div className="flex flex-wrap gap-2">
                {allCandidates.map((cand, idx) => (
                  <button
                    key={cand.ingredient.id}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
                      selectedIndex === idx
                        ? 'bg-[#B25E00] text-white border-[#B25E00] shadow-xs'
                        : 'bg-white text-[#544244] border-[#DAC1C2]/60 hover:bg-[#FBEAEC]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm">
                      {selectedIndex === idx ? 'radio_button_checked' : 'radio_button_unchecked'}
                    </span>
                    <span>{cand.ingredient.name}</span>
                    <span className="opacity-80 text-[10px] font-normal">
                      ({formatGrams(cand.ingredient.stockGrams)})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Grid Comparativo: Insumo Existente vs Nova Entrada */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Cartão 1: Insumo Existente */}
            <div className="bg-white p-3.5 rounded-xl border border-[#DAC1C2]/40 shadow-2xs space-y-2">
              <div className="flex items-center justify-between border-b border-[#DAC1C2]/20 pb-1.5">
                <span className="font-bold text-[#544244] text-[11px] flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm text-[#877273]">inventory_2</span>
                  Insumo Existente no Estoque
                </span>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#E6FAF7] text-[#006B5F]">
                  Ativo
                </span>
              </div>

              <div>
                <h4 className="font-bold text-[#22191B] text-sm truncate" title={existing.name}>
                  {existing.name}
                </h4>
                <p className="text-[11px] text-[#877273]">
                  {existing.brandOrSupplier || 'Fornecedor Local'} • {existing.category}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#DAC1C2]/20 text-[11px]">
                <div>
                  <span className="text-[#877273] block text-[10px]">Saldo Atual:</span>
                  <strong className="text-[#22191B] font-mono block">
                    {(existingWeight / 1000).toFixed(1)} kg{' '}
                    <span className="text-[10px] text-[#877273]">({formatGrams(existingWeight)})</span>
                  </strong>
                </div>
                <div>
                  <span className="text-[#877273] block text-[10px]">Custo Atual:</span>
                  <strong className="text-[#98434F] font-mono block">
                    {formatBRL(cmp.existingCostPerKg)}/kg
                  </strong>
                </div>
              </div>

              <div className="pt-1 text-[10px] text-[#544244] bg-[#FFF8F8] p-1.5 rounded-lg border border-[#DAC1C2]/30">
                Valor total estocado: <strong>{formatBRL(cmp.existingTotalCost)}</strong>
                {existing.fatPercentage > 0 && (
                  <span className="ml-2 font-semibold text-[#712532]">
                    • {existing.fatPercentage}% gordura
                  </span>
                )}
              </div>
            </div>

            {/* Cartão 2: Nova Entrada */}
            <div className="bg-[#FFF0F2] p-3.5 rounded-xl border border-[#F58D99]/40 shadow-2xs space-y-2">
              <div className="flex items-center justify-between border-b border-[#DAC1C2]/20 pb-1.5">
                <span className="font-bold text-[#712532] text-[11px] flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm text-[#98434F]">add_box</span>
                  Nova Entrada Informada
                </span>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#F58D99] text-white">
                  Novo Lote
                </span>
              </div>

              <div>
                <h4 className="font-bold text-[#22191B] text-sm truncate" title={newIngredient.name || 'Novo Insumo'}>
                  {newIngredient.name || 'Novo Insumo'}
                </h4>
                <p className="text-[11px] text-[#877273]">
                  {newIngredient.brandOrSupplier || 'Nova Marca / Fornecedor'} • {newIngredient.category || existing.category}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#DAC1C2]/20 text-[11px]">
                <div>
                  <span className="text-[#877273] block text-[10px]">Entrada:</span>
                  <strong className="text-[#22191B] font-mono block">
                    {(newWeightGrams / 1000).toFixed(1)} kg{' '}
                    <span className="text-[10px] text-[#877273]">({formatGrams(newWeightGrams)})</span>
                  </strong>
                </div>
                <div>
                  <span className="text-[#877273] block text-[10px]">Custo da Entrada:</span>
                  <strong className="text-[#98434F] font-mono block">
                    {formatBRL(cmp.newCostPerKg)}/kg
                  </strong>
                </div>
              </div>

              <div className="pt-1 text-[10px] text-[#712532] bg-white p-1.5 rounded-lg border border-[#DAC1C2]/30">
                Valor deste novo lote: <strong>{formatBRL(cmp.newTotalCost)}</strong>
                {(newIngredient.totalFatPercentage !== undefined || newIngredient.fatPercentage !== undefined) && (
                  <span className="ml-2 font-semibold">
                    • {newIngredient.totalFatPercentage ?? newIngredient.fatPercentage}% gordura
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Painel de Demonstração do Custo Médio Ponderado (CMP) */}
          <div className="p-3.5 bg-gradient-to-br from-[#E6FAF7] to-[#d6f6f1] rounded-xl border border-[#006B5F]/30 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#006B5F] text-xs flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">functions</span>
                Simulação: Custo Médio Ponderado (CMP)
              </span>
              <span className="text-[10px] font-mono font-bold bg-[#006B5F] text-white px-2 py-0.5 rounded-full">
                Unificação de Estoque
              </span>
            </div>

            <p className="text-[11px] text-[#00544a] leading-relaxed">
              Ao somar ao estoque existente, o saldo e o custo unitário são unificados conforme a média contábil:
            </p>

            <div className="grid grid-cols-3 gap-2 bg-white/90 p-2.5 rounded-lg border border-[#006B5F]/20 text-center">
              <div>
                <span className="text-[10px] text-[#544244] block">Novo Saldo Total</span>
                <strong className="text-sm sm:text-base font-bold font-mono text-[#22191B] block">
                  {(cmp.combinedWeightGrams / 1000).toFixed(1)} kg
                </strong>
                <span className="text-[9px] text-[#006B5F] font-semibold">
                  {formatGrams(existingWeight)} + {formatGrams(newWeightGrams)}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-[#544244] block">Novo Custo Médio</span>
                <strong className="text-sm sm:text-base font-bold font-mono text-[#006B5F] block">
                  {formatBRL(cmp.weightedCostPerKg)}/kg
                </strong>
                <span className="text-[9px] text-[#006B5F] font-semibold font-mono">
                  R$ {cmp.weightedCostPerGram.toFixed(4)}/g
                </span>
              </div>

              <div>
                <span className="text-[10px] text-[#544244] block">Valor Total Estocado</span>
                <strong className="text-sm sm:text-base font-bold font-mono text-[#98434F] block">
                  {formatBRL(cmp.combinedTotalCost)}
                </strong>
                <span className="text-[9px] text-[#544244] font-semibold">
                  {formatBRL(cmp.existingTotalCost)} + {formatBRL(cmp.newTotalCost)}
                </span>
              </div>
            </div>
          </div>

          {/* Seção das 3 Ações de Decisão (Cenários BDD) */}
          <div className="space-y-2 pt-1">
            <span className="font-bold text-[#22191B] text-xs block mb-1">
              Selecione a ação desejada:
            </span>

            {/* Opção 1: Somar ao estoque existente (Cenário 1) */}
            <button
              type="button"
              onClick={handleUnifyClick}
              className="w-full text-left p-3 rounded-xl border-2 border-[#006B5F] bg-[#E6FAF7] hover:bg-[#cbf7f0] active:scale-[0.99] transition-all flex items-start gap-3 shadow-xs cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-[#006B5F] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-2xs group-hover:scale-105 transition-transform">
                <span className="material-symbols-outlined text-lg">merge_type</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#006B5F] text-xs sm:text-sm">
                    Somar ao estoque existente ({existing.name})
                  </span>
                  <span className="text-[10px] font-bold bg-[#006B5F] text-white px-2 py-0.5 rounded-full shrink-0">
                    Recomendado
                  </span>
                </div>
                <p className="text-[11px] text-[#00544a] mt-0.5 leading-snug">
                  Atualiza o saldo total de <strong>{existing.name}</strong> para <strong>{(cmp.combinedWeightGrams / 1000).toFixed(1)} kg</strong> e recalcula o custo médio para <strong>{formatBRL(cmp.weightedCostPerKg)}/kg</strong>. Nenhum novo insumo será criado no catálogo.
                </p>
              </div>
            </button>

            {/* Opção 2: Cadastrar como novo insumo (Cenário 2) */}
            <button
              type="button"
              onClick={onCreateAsNew}
              className="w-full text-left p-3 rounded-xl border border-[#98434F]/40 bg-white hover:bg-[#FFF0F2] active:scale-[0.99] transition-all flex items-start gap-3 shadow-2xs cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-[#98434F] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-2xs group-hover:scale-105 transition-transform">
                <span className="material-symbols-outlined text-lg">library_add</span>
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-bold text-[#98434F] text-xs sm:text-sm block">
                  Cadastrar como novo insumo separado
                </span>
                <p className="text-[11px] text-[#544244] mt-0.5 leading-snug">
                  Salva o item <strong>&quot;{newIngredient.name}&quot;</strong> como um registro independente devido a especificações técnicas, teor de gordura ou marcas diferentes. O estoque e custo de <strong>{existing.name}</strong> permanecerão inalterados.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Rodapé: Botão Cancelar / Voltar (Cenário 3) */}
        <div className="p-3 sm:p-4 bg-[#FFF8F8] border-t border-[#DAC1C2]/30 flex items-center justify-between gap-2">
          <p className="text-[11px] text-[#877273] hidden sm:block">
            Nenhuma alteração é gravada até você confirmar sua escolha.
          </p>
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-[#DAC1C2]/60 text-[#544244] hover:bg-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ml-auto"
          >
            <span className="material-symbols-outlined text-base">undo</span>
            <span>Cancelar / Voltar</span>
          </button>
        </div>
      </div>
    </div>
  );
};
