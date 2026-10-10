import React, { useState, useMemo, useEffect } from 'react';
import { Recipe, Ingredient, RecipeIngredientRow, RecipeVersion } from '../types';
import {
  balanceRecipeWithFlavoring,
  calculateGelatoBalance,
  createRecipeVersionSnapshot,
  formatBRL,
  formatGrams,
  formatPercent,
  scaleIngredients,
  DetailedGelatoBalance,
  FlavoringBalancingResult,
} from '../utils/gelatoMath';

interface RecipeBalancerModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipes: Recipe[];
  activeRecipeId: string;
  ingredients: Ingredient[];
  inventoryMap: Record<string, Ingredient>;
  onSaveAsNewRecipe: (newRecipe: Recipe) => void;
  onUpdateExistingRecipe: (updated: Recipe) => void;
  onOpenVersionHistory?: (recipe: Recipe) => void;
}

export const RecipeBalancerModal: React.FC<RecipeBalancerModalProps> = ({
  isOpen,
  onClose,
  recipes,
  activeRecipeId,
  ingredients,
  inventoryMap,
  onSaveAsNewRecipe,
  onUpdateExistingRecipe,
  onOpenVersionHistory,
}) => {
  // Step 1: Base Recipe Selection
  const [selectedBaseRecipeId, setSelectedBaseRecipeId] = useState<string>(activeRecipeId);
  const baseRecipe = useMemo(() => {
    return (
      recipes.find((r) => r.id === selectedBaseRecipeId) ||
      recipes.find((r) => r.id === 'rec-base-branca') ||
      recipes[0]
    );
  }, [recipes, selectedBaseRecipeId]);

  // Flavoring Selection & Quantity
  const availableFlavors = useMemo(() => {
    return ingredients.filter(
      (ing) =>
        ing.category === 'Pastas & Sabores' ||
        ing.category === 'Frutas' ||
        ing.name.toLowerCase().includes('doce de leite') ||
        ing.name.toLowerCase().includes('pistache') ||
        ing.name.toLowerCase().includes('chocolate') ||
        ing.name.toLowerCase().includes('variegato')
    );
  }, [ingredients]);

  const defaultFlavorId = useMemo(() => {
    const ddl = availableFlavors.find((f) => f.name.toLowerCase().includes('doce de leite'));
    if (ddl) return ddl.id;
    return availableFlavors[0]?.id || ingredients[0]?.id || '';
  }, [availableFlavors, ingredients]);

  const [selectedFlavorId, setSelectedFlavorId] = useState<string>(defaultFlavorId);
  const [flavorWeightGrams, setFlavorWeightGrams] = useState<string>('500'); // User example: 500g doce de leite
  const [batchTargetWeight, setBatchTargetWeight] = useState<string>('4500');

  // Saving Options
  const [saveMode, setSaveMode] = useState<'new' | 'update'>('new');
  const [newRecipeName, setNewRecipeName] = useState<string>('Gelato de Doce de Leite Artesanal');
  const [newRecipeCategory, setNewRecipeCategory] = useState<string>('Linha Clássica Artesanal');
  const [versionNote, setVersionNote] = useState<string>(
    'Balanceamento automático: adição de 500g de Doce de Leite com redução compensatória de açúcar e MSNF.'
  );

  // Scaler Options
  const [selectedScale, setSelectedScale] = useState<'original' | '2.5L' | '5L' | '10L' | 'custom'>('original');
  const [customScaleGrams, setCustomScaleGrams] = useState<string>('4500');

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Editable override weights (for manual fine-tuning by the master gelato maker)
  const [manualOverrides, setManualOverrides] = useState<Record<string, number>>({});

  // Update batchTargetWeight only when selectedBaseRecipeId changes
  useEffect(() => {
    if (baseRecipe) {
      setBatchTargetWeight(baseRecipe.targetBatchWeightGrams.toString());
    }
  }, [selectedBaseRecipeId, baseRecipe]);

  // Sync with activeRecipeId when modal opens
  useEffect(() => {
    if (isOpen && activeRecipeId) {
      setSelectedBaseRecipeId(activeRecipeId);
      setManualOverrides({});
    }
  }, [isOpen, activeRecipeId]);

  useEffect(() => {
    if (defaultFlavorId && !selectedFlavorId) {
      setSelectedFlavorId(defaultFlavorId);
    }
  }, [defaultFlavorId, selectedFlavorId]);

  // Update suggested recipe name when flavor changes
  useEffect(() => {
    const flavor = inventoryMap[selectedFlavorId];
    if (flavor) {
      setNewRecipeName(`Gelato de ${flavor.name.replace(/Tradicional|Puro|Callebaut|DOP/gi, '').trim()}`);
      setVersionNote(`Balanceamento com adição de ${flavorWeightGrams}g de ${flavor.name}.`);
    }
  }, [selectedFlavorId, flavorWeightGrams, inventoryMap]);

  if (!isOpen || !baseRecipe) return null;

  const currentFlavor = inventoryMap[selectedFlavorId] || availableFlavors[0] || ingredients[0];
  const flavorGramsNum = Math.max(0, parseFloat(flavorWeightGrams.replace(',', '.')) || 0);
  const targetBatchGramsNum = Math.max(100, parseFloat(batchTargetWeight.replace(',', '.')) || 4500);

  // Core automatic balancing computation
  const balancingResult: FlavoringBalancingResult = balanceRecipeWithFlavoring(
    baseRecipe.ingredients,
    currentFlavor,
    flavorGramsNum,
    inventoryMap,
    targetBatchGramsNum
  );

  // Apply any manual fine-tuning overrides
  const effectiveIngredients = balancingResult.adjustedIngredients.map((row) => {
    if (manualOverrides[row.ingredientId] !== undefined) {
      return {
        ...row,
        weightGrams: manualOverrides[row.ingredientId],
      };
    }
    return row;
  });

  // Calculate live balance of final mix
  const liveBalance = calculateGelatoBalance(effectiveIngredients, {
    ...inventoryMap,
    [currentFlavor.id]: currentFlavor,
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // One-click apply suggestion (Critério 3)
  const handleApplySuggestion = (suggestion: string) => {
    const newOverrides = { ...manualOverrides };

    if (suggestion.includes('Leite em Pó Desnatado')) {
      const match = suggestion.match(/(\d+)\s*g/);
      const grams = match ? parseInt(match[1]) : 30;
      const isAdd = suggestion.includes('Adicione');
      const smpRow = effectiveIngredients.find((r) => r.name.toLowerCase().includes('leite em p'));
      if (smpRow) {
        const cur = manualOverrides[smpRow.ingredientId] ?? smpRow.weightGrams;
        newOverrides[smpRow.ingredientId] = Math.max(0, isAdd ? cur + grams : cur - grams);
      }
    } else if (suggestion.includes('Sacarose')) {
      const match = suggestion.match(/(\d+)\s*g/);
      const grams = match ? parseInt(match[1]) : 150;
      const isAdd = suggestion.includes('Adicione');
      const sucroseRow = effectiveIngredients.find(
        (r) => r.name.toLowerCase().includes('sacarose') || r.name.toLowerCase().includes('açúcar')
      );
      if (sucroseRow) {
        const cur = manualOverrides[sucroseRow.ingredientId] ?? sucroseRow.weightGrams;
        newOverrides[sucroseRow.ingredientId] = Math.max(0, isAdd ? cur + grams : cur - grams);
      }
    } else if (suggestion.includes('Creme de Leite')) {
      const match = suggestion.match(/(\d+)\s*g/);
      const grams = match ? parseInt(match[1]) : 60;
      const isAdd = suggestion.includes('Adicione');
      const creamRow = effectiveIngredients.find((r) => r.name.toLowerCase().includes('creme de leite'));
      if (creamRow) {
        const cur = manualOverrides[creamRow.ingredientId] ?? creamRow.weightGrams;
        newOverrides[creamRow.ingredientId] = Math.max(0, isAdd ? cur + grams : cur - grams);
      }
    } else if (suggestion.includes('Base Neutra')) {
      const match = suggestion.match(/(\d+)\s*g/);
      const grams = match ? parseInt(match[1]) : 5;
      const isAdd = suggestion.includes('Adicione');
      const stabRow = effectiveIngredients.find(
        (r) => r.name.toLowerCase().includes('base neutra') || r.name.toLowerCase().includes('estabilizante')
      );
      if (stabRow) {
        const cur = manualOverrides[stabRow.ingredientId] ?? stabRow.weightGrams;
        newOverrides[stabRow.ingredientId] = Math.max(0, isAdd ? cur + grams : cur - grams);
      }
    }

    setManualOverrides(newOverrides);
    showToast('Ajuste sugerido aplicado com sucesso!');
  };

  // Reset fine-tuning
  const handleResetBalancing = () => {
    setManualOverrides({});
    showToast('Receita redefinida para os cálculos automáticos padrão.');
  };

  // Linear scaling handler (Critério 5)
  const handleScaleBatch = (scaleType: 'original' | '2.5L' | '5L' | '10L' | 'custom', customWeight?: number) => {
    setSelectedScale(scaleType);
    let targetGrams = 4500;
    if (scaleType === '2.5L') targetGrams = 2250;
    if (scaleType === '5L') targetGrams = 4500;
    if (scaleType === '10L') targetGrams = 9000;
    if (scaleType === 'custom' && customWeight) targetGrams = customWeight;
    if (scaleType === 'original') targetGrams = baseRecipe.targetBatchWeightGrams || 4500;

    const scaled = scaleIngredients(effectiveIngredients, targetGrams);
    const overrides: Record<string, number> = {};
    scaled.forEach((r) => {
      overrides[r.ingredientId] = r.weightGrams;
    });
    setManualOverrides(overrides);
    setBatchTargetWeight(targetGrams.toString());
    showToast(`Batelada escalada linearmente para ${formatGrams(targetGrams)} mantendo percentuais!`);
  };

  // Save recipe
  const handleSave = () => {
    const finalBatchWeight = liveBalance.totalWeight;

    if (saveMode === 'new') {
      if (!newRecipeName.trim()) return;

      const newId = 'rec-' + Date.now();
      const initialSnapshot: RecipeVersion = {
        id: 'ver-' + Date.now(),
        versionNumber: 1,
        createdAt: new Date().toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        name: newRecipeName.trim(),
        note: versionNote.trim() || `Criação a partir de ${baseRecipe.name} com adição de ${flavorWeightGrams}g de ${currentFlavor.name}`,
        totalWeightGrams: finalBatchWeight,
        ingredients: effectiveIngredients,
        metrics: {
          sugarsPercent: liveBalance.sugarsPercent,
          fatPercent: liveBalance.fatPercent,
          msnfPercent: liveBalance.msnfPercent,
          stabilizerPercent: liveBalance.stabilizerPercent,
          solidsPercent: liveBalance.solidsPercent,
          pac: liveBalance.pac,
          pod: liveBalance.pod,
        },
      };

      const newRecipe: Recipe = {
        id: newId,
        name: newRecipeName.trim(),
        category: newRecipeCategory.trim() || 'Linha Especial Balanceada',
        targetBatchWeightGrams: finalBatchWeight,
        tubCapacityLitres: finalBatchWeight >= 8000 ? 10 : finalBatchWeight <= 3000 ? 2.5 : 5,
        portionWeightGrams: 120,
        targetPortionPrice: 16.0,
        targetTempCelsius: -13.5,
        realOverrunPercentage: 35.0,
        version: 1,
        versionHistory: [initialSnapshot],
        baseRecipeId: baseRecipe.id,
        ingredients: effectiveIngredients,
        maturationInstructions: `Pasteurizar base láctea a 85°C. Resfriar rapidamente a 4°C. Adicionar ${flavorWeightGrams}g de ${currentFlavor.name} e maturar por 6 horas antes da extração na produtora.`,
        churningNotes: `Calda balanceada física-quimicamente: açúcares ${liveBalance.sugarsPercent}%, gordura ${liveBalance.fatPercent}%, MSNF ${liveBalance.msnfPercent}%.`,
      };

      onSaveAsNewRecipe(newRecipe);
      onClose();
    } else {
      // Update existing recipe: create version snapshot and append to history
      const versionSnapshot = createRecipeVersionSnapshot(
        {
          ...baseRecipe,
          name: baseRecipe.name,
          ingredients: effectiveIngredients,
        },
        versionNote,
        inventoryMap
      );

      const updatedRecipe: Recipe = {
        ...baseRecipe,
        targetBatchWeightGrams: finalBatchWeight,
        ingredients: effectiveIngredients,
        version: (baseRecipe.version || (baseRecipe.versionHistory?.length || 0)) + 1,
        versionHistory: [...(baseRecipe.versionHistory || []), versionSnapshot],
      };

      onUpdateExistingRecipe(updatedRecipe);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-2xl w-full max-w-4xl max-h-[86vh] sm:max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Cabeçalho do Balanceador */}
        <div className="p-3.5 sm:p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#98434F] text-white flex items-center justify-center shadow-xs flex-shrink-0">
              <span className="material-symbols-outlined text-xl">balance</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-[#22191B] text-base leading-tight">
                  Balanceamento Automático com Flavorizante
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    liveBalance.isBalanced
                      ? 'bg-[#E6FAF7] text-[#006B5F]'
                      : 'bg-[#FFDAD6] text-[#BA1A1A]'
                  }`}
                >
                  {liveBalance.isBalanced ? '✓ Equilibrado' : '⚠ Requer Ajuste'}
                </span>
              </div>
              <p className="text-[11px] text-[#544244]">
                Compensação físico-química inteligente de açúcares, gordura, sólidos lácteos (SLNG) e sólidos totais
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {baseRecipe.versionHistory && baseRecipe.versionHistory.length > 0 && onOpenVersionHistory && (
              <button
                type="button"
                onClick={() => onOpenVersionHistory(baseRecipe)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DAC1C2]/40 text-[#544244] hover:text-[#98434F] text-xs font-semibold flex items-center gap-1 transition-all"
                title="Consultar Histórico de Versões"
              >
                <span className="material-symbols-outlined text-sm">history</span>
                <span className="hidden sm:inline">Versões ({baseRecipe.versionHistory.length})</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244] transition-colors"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
        </div>

        {/* Toast Feedback */}
        {toastMessage && (
          <div className="mx-4 mt-2 p-2.5 bg-[#E6FAF7] border border-[#006B5F]/30 rounded-xl flex items-center justify-between text-xs font-bold text-[#006B5F] shadow-xs shrink-0">
            <span className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-base">check_circle</span>
              {toastMessage}
            </span>
            <button onClick={() => setToastMessage(null)} className="text-[#006B5F]">
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        )}

        {/* Corpo Scrollável do Balanceador */}
        <div className="p-3 sm:p-4 overflow-y-auto custom-scrollbar space-y-4 flex-1 min-h-0 text-xs overscroll-contain">
          
          {/* SELEÇÃO: Base da Receita + Flavorizante a Adicionar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-3.5 rounded-xl border border-[#DAC1C2]/40 shadow-2xs">
            {/* Escolha da Receita Base */}
            <div>
              <label className="font-bold text-[#22191B] block mb-1 flex items-center justify-between">
                <span>1. Receita Base Principal:</span>
                <span className="text-[11px] text-[#877273] font-normal font-mono">
                  Base: {formatGrams(baseRecipe.targetBatchWeightGrams)}
                </span>
              </label>
              <select
                value={selectedBaseRecipeId}
                onChange={(e) => {
                  setSelectedBaseRecipeId(e.target.value);
                  setManualOverrides({});
                }}
                className="w-full h-10 px-3 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
              >
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({formatGrams(r.targetBatchWeightGrams)})
                  </option>
                ))}
              </select>
            </div>

            {/* Escolha do Flavorizante & Quantidade */}
            <div>
              <label className="font-bold text-[#22191B] block mb-1 flex items-center justify-between">
                <span>2. Flavorizante / Sabor a Adicionar:</span>
                <span className="text-[11px] text-[#006B5F] font-bold">Ex: 500g Doce de Leite</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={selectedFlavorId}
                  onChange={(e) => {
                    setSelectedFlavorId(e.target.value);
                    setManualOverrides({});
                  }}
                  className="col-span-2 h-10 px-3 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                >
                  <optgroup label="Pastas & Sabores">
                    {availableFlavors.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Todos os Insumos">
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} ({ing.category})
                      </option>
                    ))}
                  </optgroup>
                </select>

                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    step="10"
                    value={flavorWeightGrams}
                    onChange={(e) => {
                      setFlavorWeightGrams(e.target.value);
                      setManualOverrides({});
                    }}
                    placeholder="500"
                    className="w-full h-10 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                  />
                  <span className="absolute right-2 top-2.5 text-[#877273] font-bold pointer-events-none">
                    g
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* PAINEL DINÂMICO: O que o flavorizante traz para a receita */}
          <div className="p-3 bg-gradient-to-r from-[#FFF0F2] via-[#FDF3F4] to-[#F5E4E7] border border-[#F58D99]/40 rounded-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#712532] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">nutrition</span>
                Aporte Físico-Químico de {formatGrams(flavorGramsNum)} de {currentFlavor.name}:
              </span>
              <span className="text-[11px] font-mono text-[#544244]">
                Compensação Automática Ativa
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="bg-white/80 p-2 rounded-lg border border-[#F58D99]/20">
                <span className="text-[10px] text-[#544244] block">Açúcares Adicionados</span>
                <span className="text-xs font-bold text-[#BA1A1A] font-mono">
                  +{formatGrams(balancingResult.flavorContributions.sugarsGrams)}
                </span>
                <span className="text-[9px] text-[#877273] block mt-0.5">
                  ({formatPercent(currentFlavor.sugarsPercentage ?? 55, 0)})
                </span>
              </div>

              <div className="bg-white/80 p-2 rounded-lg border border-[#F58D99]/20">
                <span className="text-[10px] text-[#544244] block">Gordura Adicionada</span>
                <span className="text-xs font-bold text-[#98434F] font-mono">
                  +{formatGrams(balancingResult.flavorContributions.fatGrams)}
                </span>
                <span className="text-[9px] text-[#877273] block mt-0.5">
                  ({formatPercent(currentFlavor.fatPercentage ?? 6.5, 1)})
                </span>
              </div>

              <div className="bg-white/80 p-2 rounded-lg border border-[#F58D99]/20">
                <span className="text-[10px] text-[#544244] block">SLNG (Sólidos Lácteos)</span>
                <span className="text-xs font-bold text-[#006B5F] font-mono">
                  +{formatGrams(balancingResult.flavorContributions.msnfGrams)}
                </span>
                <span className="text-[9px] text-[#877273] block mt-0.5">
                  ({formatPercent(currentFlavor.msnfPercentage ?? 14, 0)})
                </span>
              </div>

              <div className="bg-white/80 p-2 rounded-lg border border-[#F58D99]/20">
                <span className="text-[10px] text-[#544244] block">Sólidos Totais</span>
                <span className="text-xs font-bold text-[#22191B] font-mono">
                  +{formatGrams(balancingResult.flavorContributions.solidsGrams)}
                </span>
                <span className="text-[9px] text-[#877273] block mt-0.5">
                  ({formatPercent(currentFlavor.solidsPercentage ?? 70, 0)})
                </span>
              </div>
            </div>
          </div>

          {/* TABELA COMPARATIVA INGREDIENTE A INGREDIENTE (Critério 1 do Aceite) */}
          <div className="bg-white rounded-xl border border-[#DAC1C2]/40 shadow-xs overflow-hidden">
            <div className="p-3 bg-[#FFF8F8] border-b border-[#DAC1C2]/30 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-[#22191B] text-xs leading-tight">
                  Receita Ajustada Ingrediente a Ingrediente
                </h4>
                <p className="text-[11px] text-[#544244]">
                  Visualização das variações de compensação (ex: doce de leite 500g → reduz açúcar e leite em pó)
                </p>
              </div>

              {Object.keys(manualOverrides).length > 0 && (
                <button
                  type="button"
                  onClick={handleResetBalancing}
                  className="text-[11px] font-bold text-[#BA1A1A] hover:underline flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-xs">restart_alt</span>
                  Restaurar Cálculo Automático
                </button>
              )}
            </div>

            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FFF0F2] border-b border-[#DAC1C2]/30 text-[11px] font-bold text-[#544244] uppercase tracking-wider">
                    <th className="py-2 px-2.5">Insumo</th>
                    <th className="py-2 px-2 text-right">Receita Base</th>
                    <th className="py-2 px-2 text-right bg-[#F58D99]/10 text-[#98434F]">
                      Ajustado (g)
                    </th>
                    <th className="py-2 px-2 text-center min-w-[75px]">Variação (Δ)</th>
                    <th className="py-2 px-2 text-right">% Calda</th>
                    <th className="py-2 px-3 min-w-[200px]">Compensação Técnica</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DAC1C2]/20">
                  {balancingResult.comparisonRows.map((row) => {
                    const currentWeight =
                      manualOverrides[row.ingredientId] !== undefined
                        ? manualOverrides[row.ingredientId]
                        : row.adjustedWeightGrams;
                    const liveDelta = currentWeight - row.originalWeightGrams;
                    const pct =
                      liveBalance.totalWeight > 0
                        ? (currentWeight / liveBalance.totalWeight) * 100
                        : 0;

                    return (
                      <tr
                        key={row.ingredientId}
                        className={`hover:bg-[#FFF0F2]/40 transition-colors ${
                          row.isFlavoring ? 'bg-[#E6FAF7]/40 font-bold' : ''
                        }`}
                      >
                        <td className="py-2 px-2.5 font-semibold text-[#22191B]">
                          <div className="flex items-center gap-1.5">
                            <span>{row.name}</span>
                            {row.isFlavoring && (
                              <span className="text-[9px] bg-[#006B5F] text-white px-1.5 py-0.2 rounded font-bold uppercase">
                                SABOR
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2 px-2 text-right font-mono text-[#544244]">
                          {row.originalWeightGrams > 0 ? formatGrams(row.originalWeightGrams) : '-'}
                        </td>

                        <td className="py-1.5 px-2 text-right bg-[#F58D99]/5">
                          <input
                            type="number"
                            value={currentWeight}
                            onChange={(e) => {
                              const val = Math.max(0, parseInt(e.target.value) || 0);
                              setManualOverrides((prev) => ({
                                ...prev,
                                [row.ingredientId]: val,
                              }));
                            }}
                            className="w-20 text-right font-mono font-bold text-[#22191B] bg-[#FFF8F8] rounded border border-[#DAC1C2]/50 px-1.5 py-0.5 focus:border-[#98434F] outline-none"
                          />
                        </td>

                        <td className="py-2 px-2 text-center font-mono">
                          {liveDelta === 0 ? (
                            <span className="text-[10px] text-[#877273]">0g</span>
                          ) : liveDelta < 0 ? (
                            <span className="text-[11px] font-bold text-[#BA1A1A] bg-[#FFDAD6] px-1.5 py-0.5 rounded">
                              {liveDelta}g
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-[#006B5F] bg-[#E6FAF7] px-1.5 py-0.5 rounded">
                              +{liveDelta}g
                            </span>
                          )}
                        </td>

                        <td className="py-2 px-2 text-right font-mono text-[#544244]">
                          {pct.toFixed(1).replace('.', ',')}%
                        </td>

                        <td className="py-2 px-3 text-[11px] text-[#544244]">
                          {row.reason}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Totais do Lote */}
            <div className="p-2.5 bg-[#F5E4E7]/60 border-t border-[#DAC1C2]/30 flex items-center justify-between text-xs font-bold">
              <span className="text-[#22191B]">Peso Total da Calda Ajustada:</span>
              <span className="text-[#98434F] font-mono text-sm">
                {formatGrams(liveBalance.totalWeight)} (Custo: {formatBRL(liveBalance.totalCost)})
              </span>
            </div>
          </div>

          {/* PAINEL DOS 5 PARÂMETROS TÉCNICOS DO GELATO (Critério 2 do Aceite) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[#98434F] text-base">tune</span>
                <h4 className="font-bold text-[#22191B] text-xs">
                  Faixas-Alvo Oficiais do Gelato Artesanal (Critérios Técnicos)
                </h4>
              </div>
              <span className="text-[10px] text-[#877273]">
                Verde = Dentro da Faixa • Vermelho = Fora
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {/* 1. Açúcares */}
              <div
                className={`p-2.5 rounded-xl border flex flex-col justify-between transition-all ${
                  liveBalance.sugars.status === 'ideal'
                    ? 'bg-[#E6FAF7] border-[#006B5F]/30 text-[#006B5F]'
                    : 'bg-[#FFDAD6] border-[#BA1A1A]/30 text-[#BA1A1A]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold">Açúcares</span>
                  <span className="text-[10px] font-bold">
                    {liveBalance.sugars.status === 'ideal' ? '✓ OK' : '⚠ Fora'}
                  </span>
                </div>
                <div className="my-1.5">
                  <span className="text-lg font-bold font-mono block">
                    {formatPercent(liveBalance.sugarsPercent, 1)}
                  </span>
                  <span className="text-[10px] text-[#544244] font-medium">Alvo: 16% – 20%</span>
                </div>
                <div className="w-full bg-white/60 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      liveBalance.sugars.status === 'ideal' ? 'bg-[#006B5F]' : 'bg-[#BA1A1A]'
                    }`}
                    style={{ width: `${Math.min(100, (liveBalance.sugarsPercent / 24) * 100)}%` }}
                  ></div>
                </div>
              </div>

              {/* 2. Gordura */}
              <div
                className={`p-2.5 rounded-xl border flex flex-col justify-between transition-all ${
                  liveBalance.fat.status === 'ideal'
                    ? 'bg-[#E6FAF7] border-[#006B5F]/30 text-[#006B5F]'
                    : 'bg-[#FFDAD6] border-[#BA1A1A]/30 text-[#BA1A1A]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold">Gordura</span>
                  <span className="text-[10px] font-bold">
                    {liveBalance.fat.status === 'ideal' ? '✓ OK' : '⚠ Fora'}
                  </span>
                </div>
                <div className="my-1.5">
                  <span className="text-lg font-bold font-mono block">
                    {formatPercent(liveBalance.fatPercent, 1)}
                  </span>
                  <span className="text-[10px] text-[#544244] font-medium">Alvo: 5% – 8%</span>
                </div>
                <div className="w-full bg-white/60 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      liveBalance.fat.status === 'ideal' ? 'bg-[#006B5F]' : 'bg-[#BA1A1A]'
                    }`}
                    style={{ width: `${Math.min(100, (liveBalance.fatPercent / 10) * 100)}%` }}
                  ></div>
                </div>
              </div>

              {/* 3. SLNG (Sólidos Lácteos Não Gordurosos) */}
              <div
                className={`p-2.5 rounded-xl border flex flex-col justify-between transition-all ${
                  liveBalance.msnf.status === 'ideal'
                    ? 'bg-[#E6FAF7] border-[#006B5F]/30 text-[#006B5F]'
                    : 'bg-[#FFDAD6] border-[#BA1A1A]/30 text-[#BA1A1A]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold">SLNG (Lácteos)</span>
                  <span className="text-[10px] font-bold">
                    {liveBalance.msnf.status === 'ideal' ? '✓ OK' : '⚠ Fora'}
                  </span>
                </div>
                <div className="my-1.5">
                  <span className="text-lg font-bold font-mono block">
                    {formatPercent(liveBalance.msnfPercent, 1)}
                  </span>
                  <span className="text-[10px] text-[#544244] font-medium">Alvo: 9% – 11%</span>
                </div>
                <div className="w-full bg-white/60 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      liveBalance.msnf.status === 'ideal' ? 'bg-[#006B5F]' : 'bg-[#BA1A1A]'
                    }`}
                    style={{ width: `${Math.min(100, (liveBalance.msnfPercent / 14) * 100)}%` }}
                  ></div>
                </div>
              </div>

              {/* 4. Estabilizante */}
              <div
                className={`p-2.5 rounded-xl border flex flex-col justify-between transition-all ${
                  liveBalance.stabilizer.status === 'ideal'
                    ? 'bg-[#E6FAF7] border-[#006B5F]/30 text-[#006B5F]'
                    : 'bg-[#FFDAD6] border-[#BA1A1A]/30 text-[#BA1A1A]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold">Estabilizante</span>
                  <span className="text-[10px] font-bold">
                    {liveBalance.stabilizer.status === 'ideal' ? '✓ OK' : '⚠ Fora'}
                  </span>
                </div>
                <div className="my-1.5">
                  <span className="text-lg font-bold font-mono block">
                    {formatPercent(liveBalance.stabilizerPercent, 2)}
                  </span>
                  <span className="text-[10px] text-[#544244] font-medium">Alvo: 0,2% – 0,4%</span>
                </div>
                <div className="w-full bg-white/60 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      liveBalance.stabilizer.status === 'ideal' ? 'bg-[#006B5F]' : 'bg-[#BA1A1A]'
                    }`}
                    style={{
                      width: `${Math.min(100, (liveBalance.stabilizerPercent / 0.5) * 100)}%`,
                    }}
                  ></div>
                </div>
              </div>

              {/* 5. Sólidos Totais */}
              <div
                className={`col-span-2 sm:col-span-1 p-2.5 rounded-xl border flex flex-col justify-between transition-all ${
                  liveBalance.solids.status === 'ideal'
                    ? 'bg-[#E6FAF7] border-[#006B5F]/30 text-[#006B5F]'
                    : 'bg-[#FFDAD6] border-[#BA1A1A]/30 text-[#BA1A1A]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold">Sólidos Totais</span>
                  <span className="text-[10px] font-bold">
                    {liveBalance.solids.status === 'ideal' ? '✓ OK' : '⚠ Fora'}
                  </span>
                </div>
                <div className="my-1.5">
                  <span className="text-lg font-bold font-mono block">
                    {formatPercent(liveBalance.solidsPercent, 1)}
                  </span>
                  <span className="text-[10px] text-[#544244] font-medium">Alvo: 34% – 38%</span>
                </div>
                <div className="w-full bg-white/60 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      liveBalance.solids.status === 'ideal' ? 'bg-[#006B5F]' : 'bg-[#BA1A1A]'
                    }`}
                    style={{ width: `${Math.min(100, (liveBalance.solidsPercent / 45) * 100)}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          {/* DICAS & SUGESTÕES DE AJUSTE (Critério 3 do Aceite) */}
          <div className="p-3.5 bg-gradient-to-br from-[#FFF0F2] to-[#FFF8F8] border border-[#DAC1C2]/60 rounded-xl space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#712532]">
              <span className="material-symbols-outlined text-base">lightbulb</span>
              <span>Dicas & Sugestões do Mestre Sorveteiro:</span>
            </div>

            <div className="space-y-1.5">
              {liveBalance.suggestions.map((sug, idx) => (
                <div
                  key={idx}
                  className="p-2.5 bg-white rounded-lg border border-[#DAC1C2]/30 flex items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-[#98434F] text-sm mt-0.5">
                      info
                    </span>
                    <span className="text-xs text-[#22191B] font-medium">{sug}</span>
                  </div>

                  {!liveBalance.isBalanced && (sug.includes('Adicione') || sug.includes('Reduza')) && (
                    <button
                      type="button"
                      onClick={() => handleApplySuggestion(sug)}
                      className="px-2.5 py-1 rounded-full bg-[#98434F] text-white hover:brightness-110 text-[10px] font-bold flex-shrink-0 active:scale-95 transition-all"
                    >
                      Aplicar
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* ESCALAR QUALQUER LOTE LINEARMENTE (Critério 5 do Aceite) */}
          <div className="p-3 bg-white border border-[#DAC1C2]/40 rounded-xl space-y-2 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#22191B] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base text-[#98434F]">scale</span>
                Escalar Lote (Multiplicação Linear Mantendo Percentuais):
              </span>
              <span className="text-[10px] text-[#006B5F] font-bold">100% Proporcional</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleScaleBatch('2.5L')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                  selectedScale === '2.5L'
                    ? 'bg-[#98434F] text-white border-[#98434F]'
                    : 'bg-[#FFF8F8] text-[#544244] border-[#DAC1C2]/40 hover:bg-[#FBEAEC]'
                }`}
              >
                Cuba 2.5L (2.250g)
              </button>

              <button
                type="button"
                onClick={() => handleScaleBatch('5L')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                  selectedScale === '5L'
                    ? 'bg-[#98434F] text-white border-[#98434F]'
                    : 'bg-[#FFF8F8] text-[#544244] border-[#DAC1C2]/40 hover:bg-[#FBEAEC]'
                }`}
              >
                Cuba 5L (4.500g Padrão)
              </button>

              <button
                type="button"
                onClick={() => handleScaleBatch('10L')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                  selectedScale === '10L'
                    ? 'bg-[#98434F] text-white border-[#98434F]'
                    : 'bg-[#FFF8F8] text-[#544244] border-[#DAC1C2]/40 hover:bg-[#FBEAEC]'
                }`}
              >
                Cuba 10L (9.000g Produção)
              </button>

              <div className="flex items-center gap-1 ml-auto">
                <input
                  type="number"
                  value={customScaleGrams}
                  onChange={(e) => setCustomScaleGrams(e.target.value)}
                  placeholder="ex: 6000"
                  className="w-24 h-8 px-2 bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-lg text-xs font-mono font-bold outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const w = parseFloat(customScaleGrams) || 4500;
                    handleScaleBatch('custom', w);
                  }}
                  className="h-8 px-2.5 rounded-lg bg-[#544244] text-white text-xs font-bold hover:bg-[#22191B] active:scale-95"
                >
                  Escalar g
                </button>
              </div>
            </div>
          </div>

          {/* OPÇÕES DE SALVAMENTO & HISTÓRICO DE VERSÕES (Critérios 5 e 6 do Aceite) */}
          <div className="p-3.5 bg-[#FFF0F2] border border-[#DAC1C2]/60 rounded-xl space-y-3">
            <h4 className="font-bold text-[#22191B] text-xs">Salvar Receita Balanceada & Versão</h4>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="saveMode"
                  checked={saveMode === 'new'}
                  onChange={() => setSaveMode('new')}
                  className="text-[#98434F] focus:ring-[#98434F]"
                />
                <span className="font-bold text-[#22191B]">Salvar como Nova Receita</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="saveMode"
                  checked={saveMode === 'update'}
                  onChange={() => setSaveMode('update')}
                  className="text-[#98434F] focus:ring-[#98434F]"
                />
                <span className="font-bold text-[#22191B]">
                  Atualizar Receita Existente ({baseRecipe.name})
                </span>
              </label>
            </div>

            {saveMode === 'new' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-[#22191B] block mb-1">Nome do Novo Gelato *</label>
                  <input
                    type="text"
                    value={newRecipeName}
                    onChange={(e) => setNewRecipeName(e.target.value)}
                    placeholder="ex: Gelato de Doce de Leite Artesanal"
                    className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#22191B] block mb-1">Categoria / Linha</label>
                  <input
                    type="text"
                    value={newRecipeCategory}
                    onChange={(e) => setNewRecipeCategory(e.target.value)}
                    placeholder="Linha Clássica Artesanal"
                    className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="font-bold text-[#22191B] block mb-1">
                Nota da Versão & Ajustes (Histórico de Auditoria):
              </label>
              <input
                type="text"
                value={versionNote}
                onChange={(e) => setVersionNote(e.target.value)}
                placeholder="Descreva as alterações efetuadas nesta versão..."
                className="w-full h-9 px-3 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] text-xs focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>
          </div>
        </div>

        {/* Rodapé do Modal / Ações */}
        <div className="p-3.5 sm:p-4 border-t border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2] shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#544244]">
              Total Calda:{' '}
              <strong className="text-[#22191B] font-mono">
                {formatGrams(liveBalance.totalWeight)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-full bg-[#98434F] text-white hover:brightness-110 text-xs font-bold shadow-xs active:scale-95 transition-all flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-base">save</span>
              <span>{saveMode === 'new' ? 'Salvar Nova Receita' : 'Atualizar Receita & Salvar Versão'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
