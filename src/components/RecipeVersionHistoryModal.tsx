import React from 'react';
import { Recipe, RecipeVersion, Ingredient } from '../types';
import { formatBRL, formatGrams, formatPercent } from '../utils/gelatoMath';

interface RecipeVersionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipe: Recipe;
  onRestoreVersion: (version: RecipeVersion) => void;
  inventoryMap: Record<string, Ingredient>;
}

export const RecipeVersionHistoryModal: React.FC<RecipeVersionHistoryModalProps> = ({
  isOpen,
  onClose,
  recipe,
  onRestoreVersion,
  inventoryMap,
}) => {
  if (!isOpen) return null;

  const versions = recipe.versionHistory || [];

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 md:p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Cabeçalho */}
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#98434F] text-white flex items-center justify-center shadow-xs">
              <span className="material-symbols-outlined text-lg">history</span>
            </div>
            <div>
              <h3 className="font-bold text-[#22191B] text-base leading-tight">
                Histórico de Versões & Auditoria
              </h3>
              <p className="text-[11px] text-[#544244]">
                Registro de ajustes e formulações salvas para <strong>{recipe.name}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244] transition-colors"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Lista de Versões */}
        <div className="p-4 overflow-y-auto custom-scrollbar space-y-3 flex-1 min-h-0 text-xs overscroll-contain">
          {versions.length === 0 ? (
            <div className="p-8 text-center text-[#544244] bg-white rounded-xl border border-[#DAC1C2]/30">
              <span className="material-symbols-outlined text-3xl text-[#98434F] mb-1">
                manage_history
              </span>
              <p className="font-bold text-[#22191B]">Nenhuma versão anterior registrada</p>
              <p className="text-[11px] text-[#877273] mt-1">
                Ao salvar ajustes ou balanceamentos no sistema, um snapshot completo da receita e
                seus parâmetros será arquivado aqui automaticamente.
              </p>
            </div>
          ) : (
            versions
              .slice()
              .reverse()
              .map((ver, idx) => {
                const isCurrent = idx === 0;
                return (
                  <div
                    key={ver.id || `ver-${idx}`}
                    className={`bg-white rounded-xl p-3.5 border transition-all ${
                      isCurrent
                        ? 'border-[#98434F]/40 shadow-xs ring-1 ring-[#98434F]/10'
                        : 'border-[#DAC1C2]/40 hover:border-[#DAC1C2]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isCurrent
                                ? 'bg-[#98434F] text-white'
                                : 'bg-[#F5E4E7] text-[#98434F]'
                            }`}
                          >
                            v{ver.versionNumber || versions.length - idx}
                          </span>
                          <h4 className="font-bold text-[#22191B] text-xs sm:text-sm">
                            {ver.name}
                          </h4>
                          {isCurrent && (
                            <span className="text-[10px] text-[#006B5F] font-bold bg-[#E6FAF7] px-1.5 py-0.2 rounded">
                              Atual
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#544244] mt-0.5">
                          {ver.note || 'Ajuste de formulação e calibração físico-química.'}
                        </p>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <span className="text-[10px] text-[#877273] block font-mono">
                          {ver.createdAt}
                        </span>
                        <span className="text-xs font-bold text-[#22191B] font-mono">
                          {formatGrams(ver.totalWeightGrams)}
                        </span>
                      </div>
                    </div>

                    {/* Métricas salvas da versão */}
                    <div className="grid grid-cols-5 gap-1.5 p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/20 text-center my-2.5">
                      <div>
                        <span className="text-[9px] text-[#877273] block">Açúcares</span>
                        <span className="font-bold font-mono text-[11px] text-[#22191B]">
                          {ver.metrics?.sugarsPercent ? `${ver.metrics.sugarsPercent}%` : '-'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] text-[#877273] block">Gordura</span>
                        <span className="font-bold font-mono text-[11px] text-[#22191B]">
                          {ver.metrics?.fatPercent ? `${ver.metrics.fatPercent}%` : '-'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] text-[#877273] block">SLNG (Lácteos)</span>
                        <span className="font-bold font-mono text-[11px] text-[#22191B]">
                          {ver.metrics?.msnfPercent ? `${ver.metrics.msnfPercent}%` : '-'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] text-[#877273] block">Estabiliz.</span>
                        <span className="font-bold font-mono text-[11px] text-[#22191B]">
                          {ver.metrics?.stabilizerPercent
                            ? `${ver.metrics.stabilizerPercent}%`
                            : '-'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] text-[#877273] block">Sólidos</span>
                        <span className="font-bold font-mono text-[11px] text-[#006B5F]">
                          {ver.metrics?.solidsPercent ? `${ver.metrics.solidsPercent}%` : '-'}
                        </span>
                      </div>
                    </div>

                    {/* Linhas de Ingredientes Resumidas */}
                    <div className="text-[11px] text-[#544244] border-t border-dashed border-[#DAC1C2]/30 pt-2 flex flex-wrap gap-x-3 gap-y-1">
                      {ver.ingredients.map((ing, i) => (
                        <span key={i} className="inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#DAC1C2]"></span>
                          <span>{ing.name}:</span>
                          <strong className="font-mono text-[#22191B]">
                            {formatGrams(ing.weightGrams)}
                          </strong>
                        </span>
                      ))}
                    </div>

                    {/* Botão de Restauração */}
                    {!isCurrent && (
                      <div className="mt-2.5 pt-2 border-t border-[#DAC1C2]/20 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreVersion(ver);
                            onClose();
                          }}
                          className="px-3 py-1 rounded-full bg-[#FFF0F2] text-[#98434F] hover:bg-[#98434F] hover:text-white text-xs font-bold transition-all flex items-center gap-1 active:scale-95"
                        >
                          <span className="material-symbols-outlined text-sm">settings_backup_restore</span>
                          <span>Restaurar Esta Versão</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
          )}
        </div>

        {/* Rodapé */}
        <div className="p-3 border-t border-[#DAC1C2]/30 flex justify-end bg-[#FFF0F2]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-full bg-white border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC] transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
