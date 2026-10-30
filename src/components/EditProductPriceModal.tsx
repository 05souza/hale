import React, { useState, useEffect, useMemo } from 'react';
import { Recipe, Ingredient } from '../types';
import { formatBRL, scaleIngredients } from '../utils/gelatoMath';

interface EditProductPriceModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipe: Recipe | null;
  onSave: (updatedRecipe: Recipe) => void;
  inventoryMap: Record<string, Ingredient>;
}

export const EditProductPriceModal: React.FC<EditProductPriceModalProps> = ({
  isOpen,
  onClose,
  recipe,
  onSave,
  inventoryMap,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [tubLitres, setTubLitres] = useState<number>(5);
  const [autoScaleIngredients, setAutoScaleIngredients] = useState<boolean>(true);
  const [priceStr, setPriceStr] = useState('16.00');
  const [portionWeightStr, setPortionWeightStr] = useState('120');
  const [considerStock, setConsiderStock] = useState<boolean>(true);
  const [showInCatalog, setShowInCatalog] = useState<boolean>(true);

  useEffect(() => {
    if (recipe) {
      setName(recipe.name);
      setCategory(recipe.category || 'Clássicos');
      setTubLitres(recipe.tubCapacityLitres || 5);
      setAutoScaleIngredients(true);
      setPriceStr((recipe.targetPortionPrice || 16.0).toFixed(2));
      setPortionWeightStr((recipe.portionWeightGrams || 120).toString());
      setConsiderStock(recipe.considerStock !== false);
      setShowInCatalog(recipe.showInCatalog !== false);
    }
  }, [recipe, isOpen]);

  // Calculate portion cost accurately from recipe ingredients and inventory
  const portionCost = useMemo(() => {
    if (!recipe) return 4.80;

    let totalBatchCost = 0;
    let totalBatchWeight = 0;

    if (recipe.ingredients && recipe.ingredients.length > 0) {
      recipe.ingredients.forEach((ing) => {
        const inv = inventoryMap[ing.ingredientId];
        const costPerGram = inv ? inv.costPerGram : ing.costPerGram || 0.02;
        totalBatchCost += ing.weightGrams * costPerGram;
        totalBatchWeight += ing.weightGrams;
      });
    }

    const batchWeight = totalBatchWeight || recipe.targetBatchWeightGrams || 4500;
    const pWeight = parseFloat(portionWeightStr) || 120;

    if (batchWeight > 0 && totalBatchCost > 0) {
      return (totalBatchCost / batchWeight) * pWeight;
    }

    // Default fallback based on standard gelato production cost (~32% of price)
    return (recipe.targetPortionPrice || 16.0) * 0.32;
  }, [recipe, inventoryMap, portionWeightStr]);

  if (!isOpen || !recipe) return null;

  const currentPrice = parseFloat(priceStr.replace(',', '.')) || 0;
  const currentPortionWeight = parseFloat(portionWeightStr) || 120;
  const grossProfit = currentPrice - portionCost;
  const marginPercent = currentPrice > 0 ? (grossProfit / currentPrice) * 100 : 0;

  // Margin target helper: calculates price required for target margin
  const applyTargetMargin = (targetMarginDecimal: number) => {
    if (targetMarginDecimal >= 1) return;
    const neededPrice = portionCost / (1 - targetMarginDecimal);
    // Round to nearest 0.50
    const rounded = Math.round(neededPrice * 2) / 2;
    setPriceStr(rounded.toFixed(2));
  };

  const adjustPriceDelta = (delta: number) => {
    const next = Math.max(0, currentPrice + delta);
    setPriceStr(next.toFixed(2));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const finalPrice = Math.max(0, parseFloat(priceStr.replace(',', '.')) || 16.0);
    const finalPortion = Math.max(10, parseFloat(portionWeightStr) || 120);

    let updatedIngredients = recipe.ingredients;
    let targetBatchWeight = recipe.targetBatchWeightGrams || 4500;

    if (tubLitres !== (recipe.tubCapacityLitres || 5)) {
      if (tubLitres === 60) targetBatchWeight = 54000;
      else if (tubLitres === 10) targetBatchWeight = 9000;
      else if (tubLitres === 5) targetBatchWeight = 4500;
      else if (tubLitres === 2.5) targetBatchWeight = 2250;
      else targetBatchWeight = Math.round(tubLitres * 900);

      if (autoScaleIngredients && updatedIngredients && updatedIngredients.length > 0) {
        updatedIngredients = scaleIngredients(updatedIngredients, targetBatchWeight);
      }
    }

    const updated: Recipe = {
      ...recipe,
      name: name.trim(),
      category: category.trim() || 'Gelato Artesanal',
      tubCapacityLitres: tubLitres,
      targetBatchWeightGrams: targetBatchWeight,
      ingredients: updatedIngredients,
      targetPortionPrice: finalPrice,
      portionWeightGrams: finalPortion,
      targetGrossMarginPercent: Math.round(marginPercent),
      considerStock,
      showInCatalog,
    };

    onSave(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-2xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl my-auto animate-in fade-in zoom-in-95">
        
        {/* Header */}
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F] text-xl">payments</span>
            <div>
              <h3 className="font-bold text-[#22191B] text-base leading-tight">
                Ajustar Preço de Venda
              </h3>
              <p className="text-[11px] text-[#544244]">
                Defina o preço ao consumidor e avalie a margem de lucro
              </p>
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs">
          
          {/* Sabor & Categoria */}
          <div className="space-y-2">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Nome do Sabor / Gelato</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ex: Pistache Siciliano Puro"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] text-xs font-semibold focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="font-bold text-[#22191B] block mb-1">Categoria</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] text-xs focus:ring-1 focus:ring-[#98434F] outline-none"
                >
                  <option value="Clássicos">Clássicos</option>
                  <option value="Frutas & Sorbets">Frutas & Sorbets</option>
                  <option value="Chocolates & Especiais">Chocolates & Especiais</option>
                  <option value="Linha Tradizionale">Linha Tradizionale</option>
                  <option value="Edição Especial">Edição Especial</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-[#22191B] block mb-1">Capacidade da Cuba</label>
                <select
                  value={tubLitres}
                  onChange={(e) => setTubLitres(parseFloat(e.target.value) || 5)}
                  className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] text-xs focus:ring-1 focus:ring-[#98434F] outline-none font-medium"
                >
                  <option value={60}>Tina 60L (54kg)</option>
                  <option value={10}>Cuba 10L (9kg)</option>
                  <option value={5}>Cuba 5L (4,5kg)</option>
                  <option value={2.5}>Cuba 2.5L (2,25kg)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-[#22191B] block mb-1">Peso Porção (g)</label>
                <input
                  type="number"
                  required
                  min="10"
                  max="1000"
                  value={portionWeightStr}
                  onChange={(e) => setPortionWeightStr(e.target.value)}
                  placeholder="120"
                  className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] text-xs font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
                />
              </div>
            </div>

            {recipe && tubLitres !== (recipe.tubCapacityLitres || 5) && (
              <div className="p-2.5 bg-[#FFF0F2] border border-[#F58D99]/40 rounded-lg flex items-center justify-between text-[11px] animate-in fade-in">
                <span className="text-[#712532] font-medium flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm text-[#98434F]">sync</span>
                  {tubLitres === 60
                    ? 'Ajustar para Tina de 60L (54.000g / 12 cubas)'
                    : `Redimensionar batelada para ${tubLitres}L`}
                </span>
                <label className="flex items-center gap-1.5 font-bold text-[#98434F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoScaleIngredients}
                    onChange={(e) => setAutoScaleIngredients(e.target.checked)}
                    className="accent-[#98434F] rounded w-3.5 h-3.5"
                  />
                  Escalar insumos
                </label>
              </div>
            )}
          </div>

          {/* PREÇO DE VENDA PRINCIPAL */}
          <div className="bg-white p-3.5 rounded-xl border border-[#DAC1C2]/50 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-bold text-[#22191B] flex items-center gap-1">
                <span className="material-symbols-outlined text-sm text-[#006B5F]">attach_money</span>
                Preço de Venda da Porção (R$) *
              </label>
              <span className="text-[11px] text-[#544244]">
                Porção padrão: {currentPortionWeight}g
              </span>
            </div>

            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-base text-[#98434F]">
                R$
              </span>
              <input
                type="text"
                required
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                placeholder="16.00"
                className="w-full h-12 pl-10 pr-4 bg-[#FFF8F8] border-2 border-[#98434F]/40 rounded-xl text-xl font-bold font-mono text-[#22191B] focus:border-[#98434F] outline-none"
              />
            </div>

            {/* Quick Adjustment Shortcuts */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => adjustPriceDelta(1.0)}
                className="px-2.5 py-1 rounded-lg bg-[#FBEAEC] hover:bg-[#98434F] hover:text-white text-[#98434F] font-bold text-[11px] transition-colors"
              >
                + R$ 1,00
              </button>
              <button
                type="button"
                onClick={() => adjustPriceDelta(2.0)}
                className="px-2.5 py-1 rounded-lg bg-[#FBEAEC] hover:bg-[#98434F] hover:text-white text-[#98434F] font-bold text-[11px] transition-colors"
              >
                + R$ 2,00
              </button>
              <button
                type="button"
                onClick={() => adjustPriceDelta(-1.0)}
                className="px-2.5 py-1 rounded-lg border border-[#DAC1C2]/60 hover:bg-[#FBEAEC] text-[#544244] font-bold text-[11px] transition-colors"
              >
                - R$ 1,00
              </button>
              <button
                type="button"
                onClick={() => applyTargetMargin(0.65)}
                className="px-2.5 py-1 rounded-lg bg-[#E6FAF7] hover:bg-[#006B5F] hover:text-white text-[#006B5F] font-bold text-[11px] transition-colors"
                title="Ajusta o preço para atingir 65% de margem bruta"
              >
                🎯 Meta 65%
              </button>
              <button
                type="button"
                onClick={() => applyTargetMargin(0.70)}
                className="px-2.5 py-1 rounded-lg bg-[#E6FAF7] hover:bg-[#006B5F] hover:text-white text-[#006B5F] font-bold text-[11px] transition-colors"
                title="Ajusta o preço para atingir 70% de margem bruta"
              >
                🎯 Meta 70%
              </button>
            </div>
          </div>

          {/* PAINEL DE SIMULAÇÃO DE MARGEM */}
          <div className="bg-[#FFF0F2] p-3.5 rounded-xl border border-[#DAC1C2]/40 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#22191B] flex items-center gap-1">
                <span className="material-symbols-outlined text-sm text-[#98434F]">analytics</span>
                Demonstrativo da Porção
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  marginPercent >= 60
                    ? 'bg-[#E6FAF7] text-[#006B5F]'
                    : marginPercent >= 45
                    ? 'bg-[#FFF3E6] text-[#E67E22]'
                    : 'bg-[#FFDAD6] text-[#BA1A1A]'
                }`}
              >
                {marginPercent.toFixed(1)}% Margem Bruta
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#DAC1C2]/30 text-[11px]">
              <div>
                <span className="text-[#544244] block">Custo Insumos:</span>
                <span className="font-bold font-mono text-[#22191B]">
                  {formatBRL(portionCost)}
                </span>
              </div>
              <div>
                <span className="text-[#544244] block">Preço Venda:</span>
                <span className="font-bold font-mono text-[#98434F]">
                  {formatBRL(currentPrice)}
                </span>
              </div>
              <div>
                <span className="text-[#544244] block">Lucro Bruto:</span>
                <span
                  className={`font-bold font-mono ${
                    grossProfit >= 0 ? 'text-[#006B5F]' : 'text-[#BA1A1A]'
                  }`}
                >
                  {formatBRL(grossProfit)}
                </span>
              </div>
            </div>

            {/* Visual Margin Bar */}
            <div className="space-y-1 pt-1">
              <div className="w-full bg-white h-2 rounded-full overflow-hidden border border-[#DAC1C2]/30">
                <div
                  className={`h-full rounded-full transition-all ${
                    marginPercent >= 60
                      ? 'bg-[#006B5F]'
                      : marginPercent >= 45
                      ? 'bg-[#E67E22]'
                      : 'bg-[#BA1A1A]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, marginPercent))}%` }}
                ></div>
              </div>
              <p className="text-[10px] text-[#544244]">
                {marginPercent >= 60
                  ? '✓ Excelente margem para absorver custos fixos da gelateria.'
                  : marginPercent >= 45
                  ? '⚠️ Margem moderada. Considere ajustar o preço para cobrir energia e folha.'
                  : '🚨 Atenção: Margem muito baixa para gelato artesanal.'}
              </p>
            </div>
          </div>

          {/* Diretrizes de Estoque e Destinação (Critério do Usuário) */}
          <div className="p-3 bg-white rounded-xl border border-[#DAC1C2]/40 space-y-2">
            <span className="text-[11px] font-bold text-[#712532] flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">tune</span>
              Flags de Estoque e Exibição
            </span>

            <div className="space-y-1.5 text-xs">
              <label className="flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-[#FFF8F8] cursor-pointer">
                <span className="text-[#22191B] font-semibold flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm text-[#006B5F]">inventory_2</span>
                  Considerar no estoque (dar baixa nos insumos)
                </span>
                <input
                  type="checkbox"
                  checked={considerStock}
                  onChange={(e) => setConsiderStock(e.target.checked)}
                  className="w-4 h-4 rounded text-[#006B5F] accent-[#006B5F] cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-[#FFF8F8] cursor-pointer">
                <span className="text-[#22191B] font-semibold flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm text-[#98434F]">storefront</span>
                  Mostrar no catálogo de produtos
                </span>
                <input
                  type="checkbox"
                  checked={showInCatalog}
                  onChange={(e) => setShowInCatalog(e.target.checked)}
                  className="w-4 h-4 rounded text-[#98434F] accent-[#98434F] cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Modal Footer */}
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
              className="px-5 py-2 rounded-full bg-[#98434F] text-white text-xs font-bold shadow-xs hover:brightness-110 active:scale-95 flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-xs">save</span>
              <span>Salvar Preço</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
