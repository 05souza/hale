import React, { useState } from 'react';
import { Recipe, RecipeIngredientRow, Ingredient, RecipeVersion } from '../types';
import {
  calculateGelatoBalance,
  createRecipeVersionSnapshot,
  formatBRL,
  formatGrams,
  formatPercent,
  scaleIngredients,
  exportToCSV,
} from '../utils/gelatoMath';
import { RecipeBalancerModal } from './RecipeBalancerModal';
import { RecipeVersionHistoryModal } from './RecipeVersionHistoryModal';
import { NutritionalLabelModal } from './NutritionalLabelModal';

interface BatchesViewProps {
  recipes: Recipe[];
  activeRecipeId: string;
  onSelectRecipe: (id: string) => void;
  onUpdateRecipe: (updated: Recipe) => void;
  onDeleteRecipe?: (id: string) => void;
  onDuplicateRecipe: (recipeId: string) => void;
  onOpenAddRecipe: () => void;
  inventoryMap: Record<string, Ingredient>;
  ingredients?: Ingredient[];
  onSaveAsNewRecipe?: (recipe: Recipe) => void;
}

export const BatchesView: React.FC<BatchesViewProps> = ({
  recipes,
  activeRecipeId,
  onSelectRecipe,
  onUpdateRecipe,
  onDeleteRecipe,
  onDuplicateRecipe,
  onOpenAddRecipe,
  inventoryMap,
  ingredients = [],
  onSaveAsNewRecipe,
}) => {
  const currentRecipe =
    recipes.find((r) => r.id === activeRecipeId) || recipes[0] || null;

  const [viewMode, setViewMode] = useState<'grid' | 'cards'>('grid');
  const [selectedScale, setSelectedScale] = useState<'5L' | '10L' | 'custom'>('5L');
  const [customScaleInput, setCustomScaleInput] = useState<string>('4500');
  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Modais de Balanceador, Histórico de Versões e Etiqueta Nutricional
  const [isBalancerOpen, setIsBalancerOpen] = useState(false);
  const [isVersionHistoryOpen, setIsVersionHistoryOpen] = useState(false);
  const [isNutritionLabelOpen, setIsNutritionLabelOpen] = useState(false);

  // Editing recipe name & deleting
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Undo/Redo stack
  const [history, setHistory] = useState<RecipeIngredientRow[][]>([]);

  if (!currentRecipe) {
    return (
      <div className="p-8 text-center text-[#544244]">
        Nenhuma receita encontrada.
      </div>
    );
  }

  // Calculate live balance
  const balance = calculateGelatoBalance(currentRecipe.ingredients, inventoryMap);

  // Update ingredient weight
  const handleWeightChange = (index: number, newWeightStr: string) => {
    const cleanNum = parseFloat(newWeightStr.replace(/\./g, '').replace(',', '.')) || 0;
    const newIngredients = [...currentRecipe.ingredients];
    // Push current to history for undo
    setHistory((prev) => [...prev.slice(-10), currentRecipe.ingredients]);

    newIngredients[index] = {
      ...newIngredients[index],
      weightGrams: Math.max(0, cleanNum),
    };

    onUpdateRecipe({
      ...currentRecipe,
      ingredients: newIngredients,
    });
  };

  // Undo
  const handleUndo = () => {
    if (history.length > 0) {
      const prev = history[history.length - 1];
      setHistory((old) => old.slice(0, -1));
      onUpdateRecipe({
        ...currentRecipe,
        ingredients: prev,
      });
    }
  };

  // Scale batch
  const handleScaleBatch = (scaleType: '5L' | '10L' | 'custom', customWeight?: number) => {
    setSelectedScale(scaleType);
    let targetGrams = 4500;
    if (scaleType === '10L') targetGrams = 9000;
    if (scaleType === 'custom' && customWeight) targetGrams = customWeight;

    const scaled = scaleIngredients(currentRecipe.ingredients, targetGrams);
    onUpdateRecipe({
      ...currentRecipe,
      targetBatchWeightGrams: targetGrams,
      ingredients: scaled,
    });
  };

  // Delete row
  const handleDeleteRow = (index: number) => {
    if (currentRecipe.ingredients.length <= 1) return;
    const updated = currentRecipe.ingredients.filter((_, i) => i !== index);
    onUpdateRecipe({
      ...currentRecipe,
      ingredients: updated,
    });
  };

  // Add new row from inventory
  const handleAddRow = () => {
    const available = Object.values(inventoryMap);
    const unused = available.find(
      (inv) => !currentRecipe.ingredients.some((r) => r.ingredientId === inv.id)
    ) || available[0];

    if (!unused) return;

    const newRow: RecipeIngredientRow = {
      ingredientId: unused.id,
      name: unused.name,
      weightGrams: 100,
      costPerGram: unused.costPerGram,
    };

    onUpdateRecipe({
      ...currentRecipe,
      ingredients: [...currentRecipe.ingredients, newRow],
    });
  };

  // Duplicate selected row
  const handleDuplicateRow = () => {
    if (currentRecipe.ingredients.length === 0) return;
    const last = currentRecipe.ingredients[currentRecipe.ingredients.length - 1];
    const cloned = { ...last, weightGrams: Math.round(last.weightGrams / 2) };
    onUpdateRecipe({
      ...currentRecipe,
      ingredients: [...currentRecipe.ingredients, cloned],
    });
  };

  // Save recipe confirmation with version snapshot (Critérios 5 e 6)
  const handleSaveRecipe = () => {
    const versionSnapshot = createRecipeVersionSnapshot(
      currentRecipe,
      `Ajuste manual da formulação (${formatGrams(balance.totalWeight)})`,
      inventoryMap
    );

    const nextVer = (currentRecipe.version || (currentRecipe.versionHistory?.length || 0)) + 1;
    onUpdateRecipe({
      ...currentRecipe,
      version: nextVer,
      versionHistory: [...(currentRecipe.versionHistory || []), versionSnapshot],
    });

    setSaveToast(`Formulação "${currentRecipe.name}" (v${nextVer}) salva no histórico!`);
    setTimeout(() => setSaveToast(null), 3500);
  };

  const handleRestoreVersion = (ver: RecipeVersion) => {
    onUpdateRecipe({
      ...currentRecipe,
      targetBatchWeightGrams: ver.totalWeightGrams,
      ingredients: ver.ingredients,
    });
    setSaveToast(`Versão "${ver.versionNumber}" de ${ver.createdAt} restaurada com sucesso!`);
    setTimeout(() => setSaveToast(null), 3500);
  };

  // Export Excel / CSV
  const handleExport = () => {
    const header = [
      '#',
      'Insumo',
      'Peso (g)',
      '% Calda',
      'Custo/g (R$)',
      'Custo Total (R$)',
    ];
    const rows = currentRecipe.ingredients.map((ing, idx) => {
      const pct = balance.totalWeight > 0 ? (ing.weightGrams / balance.totalWeight) * 100 : 0;
      const totalCost = ing.weightGrams * ing.costPerGram;
      return [
        idx + 1,
        ing.name,
        ing.weightGrams,
        pct.toFixed(2) + '%',
        ing.costPerGram.toFixed(4),
        totalCost.toFixed(2),
      ];
    });

    // Summary row
    rows.push([
      'TOTAL',
      'Soma da Calda',
      balance.totalWeight,
      '100%',
      balance.costPerGram.toFixed(4),
      balance.totalCost.toFixed(2),
    ]);

    rows.push(['', '', '', '', '', '']);
    rows.push(['PAC', balance.pac, 'Alvo: 250-280', '', '', '']);
    rows.push(['POD', balance.pod + '%', 'Alvo: 16-19%', '', '', '']);
    rows.push(['Gordura', balance.fatPercent + '%', 'Alvo: 6-10%', '', '', '']);

    exportToCSV(`Ficha_Tecnica_${currentRecipe.name.replace(/\s+/g, '_')}.csv`, [
      header,
      ...rows,
    ]);
  };

  // Dynamic calculations for suggestion
  const suggestedPrice120g = currentRecipe.targetPortionPrice || 16.0;
  const portionCost = balance.portionCost120g;
  const grossProfitPortion = suggestedPrice120g - portionCost;
  const marginPercent = suggestedPrice120g > 0 ? (grossProfitPortion / suggestedPrice120g) * 100 : 0;

  return (
    <div className="space-y-5 w-full pb-24">
      {/* Toast Notification */}
      {saveToast && (
        <div className="p-3 bg-[#E6FAF7] border border-[#006B5F]/30 rounded-xl flex items-center justify-between text-xs font-bold text-[#006B5F] shadow-md animate-in slide-in-from-top">
          <span className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-base">check_circle</span>
            {saveToast}
          </span>
          <button onClick={() => setSaveToast(null)} className="text-[#006B5F] hover:opacity-70">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Confirmation Modal: Delete Recipe */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-[#DAC1C2]/50 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-[#FFDAD6] text-[#BA1A1A] flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-2xl">delete_forever</span>
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-[#22191B]">Excluir Receita?</h3>
              <p className="text-xs text-[#544244]">
                Deseja realmente excluir a receita e ficha técnica de <strong>{currentRecipe.name}</strong>?
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2 px-3 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteRecipe) {
                    onDeleteRecipe(currentRecipe.id);
                  }
                  setShowDeleteConfirm(false);
                }}
                className="flex-1 py-2 px-3 rounded-full bg-[#BA1A1A] text-white hover:bg-[#93000A] text-xs font-bold shadow-xs active:scale-95"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recipe Selector / Sheets Tab Bar */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 bg-white p-2 rounded-xl border border-[#DAC1C2]/30 shadow-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto flex-1 py-0.5 no-scrollbar">
            {recipes.map((rec) => {
              const isSelected = rec.id === activeRecipeId;
              return (
                <button
                  key={rec.id}
                  onClick={() => onSelectRecipe(rec.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold flex-shrink-0 transition-all ${
                    isSelected
                      ? 'bg-[#98434F] text-white shadow-xs'
                      : 'bg-[#FFF0F2] text-[#544244] hover:text-[#98434F] hover:bg-[#FBEAEC]'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm">table_chart</span>
                  <span className="truncate max-w-[140px] sm:max-w-[200px]">{rec.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 border-l border-[#DAC1C2]/30 pl-2 flex-shrink-0">
            <button
              onClick={() => onDuplicateRecipe(currentRecipe.id)}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#544244] hover:bg-[#F5E4E7] hover:text-[#98434F] active:scale-95 transition-all"
              title="Duplicar Receita"
            >
              <span className="material-symbols-outlined text-base">content_copy</span>
            </button>
            <button
              onClick={onOpenAddRecipe}
              className="w-8 h-8 rounded-lg bg-[#F58D99]/30 text-[#712532] hover:bg-[#F58D99] hover:text-white flex items-center justify-center active:scale-95 transition-all"
              title="Nova Planilha / Receita"
            >
              <span className="material-symbols-outlined text-base">add</span>
            </button>
          </div>
        </div>

        {/* Active Recipe Name Editable Bar */}
        <div className="bg-white px-3 py-2.5 rounded-xl border border-[#DAC1C2]/30 shadow-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-[160px]">
            <div className="w-8 h-8 rounded-lg bg-[#FBEAEC] flex items-center justify-center text-[#98434F] flex-shrink-0">
              <span className="material-symbols-outlined text-base">icecream</span>
            </div>

            {isEditingName ? (
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (editedName.trim()) {
                        onUpdateRecipe({ ...currentRecipe, name: editedName.trim() });
                        setIsEditingName(false);
                        setSaveToast(`Nome atualizado para "${editedName.trim()}"!`);
                        setTimeout(() => setSaveToast(null), 3000);
                      }
                    }
                    if (e.key === 'Escape') setIsEditingName(false);
                  }}
                  autoFocus
                  className="flex-1 min-w-0 px-2.5 py-0.5 text-xs font-bold bg-[#FFF8F8] border-2 border-[#98434F] rounded text-[#22191B] outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (editedName.trim()) {
                      onUpdateRecipe({ ...currentRecipe, name: editedName.trim() });
                      setIsEditingName(false);
                      setSaveToast(`Nome atualizado para "${editedName.trim()}"!`);
                      setTimeout(() => setSaveToast(null), 3000);
                    }
                  }}
                  className="w-7 h-7 rounded bg-[#006B5F] text-white flex items-center justify-center active:scale-95 shrink-0"
                >
                  <span className="material-symbols-outlined text-sm">check</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  className="w-7 h-7 rounded bg-gray-100 text-[#544244] flex items-center justify-center shrink-0"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <h3 className="text-xs md:text-sm font-bold text-[#22191B] truncate">
                  {currentRecipe.name}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditedName(currentRecipe.name);
                    setIsEditingName(true);
                  }}
                  title="Editar Nome da Receita"
                  className="w-5 h-5 rounded hover:bg-[#FBEAEC] text-[#544244] hover:text-[#98434F] flex items-center justify-center transition-colors shrink-0"
                >
                  <span className="material-symbols-outlined text-xs">edit</span>
                </button>
                <span className="hidden sm:inline-block text-[10px] px-1.5 py-0.2 rounded font-semibold bg-[#FBEAEC] text-[#98434F] shrink-0">
                  {currentRecipe.category || 'Artesanal'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-end">
            {/* Etiqueta Nutricional ANVISA Button */}
            <button
              type="button"
              onClick={() => setIsNutritionLabelOpen(true)}
              className="px-2 sm:px-2.5 py-1 rounded-lg bg-[#E6FAF7] hover:bg-[#006B5F] text-[#006B5F] hover:text-white border border-[#006B5F]/30 text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1 active:scale-95"
              title="Etiqueta Nutricional ANVISA (RDC 713/2022 e IN 75/2020)"
            >
              <span className="material-symbols-outlined text-sm">fact_check</span>
              <span className="hidden sm:inline">Etiqueta Nutricional</span>
              <span className="sm:hidden">Rótulo</span>
            </button>

            {/* Version History Button */}
            <button
              type="button"
              onClick={() => setIsVersionHistoryOpen(true)}
              className="px-2 sm:px-2.5 py-1 rounded-lg bg-[#FFF0F2] hover:bg-[#FBEAEC] text-[#98434F] text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1 active:scale-95"
              title="Histórico de Versões e Auditoria"
            >
              <span className="material-symbols-outlined text-sm">history</span>
              <span>v{currentRecipe.version || (currentRecipe.versionHistory?.length || 1)}</span>
            </button>

            {/* Balancer Action Button */}
            <button
              type="button"
              onClick={() => setIsBalancerOpen(true)}
              className="px-2.5 sm:px-3 py-1 rounded-lg bg-[#98434F] hover:brightness-110 text-white text-[11px] sm:text-xs font-bold shadow-xs transition-all flex items-center gap-1 active:scale-95"
              title="Balanceamento Automático ao Adicionar Flavorizante"
            >
              <span className="material-symbols-outlined text-sm">balance</span>
              <span className="hidden sm:inline">Balancear Sabor</span>
              <span className="sm:hidden">Balancear</span>
            </button>

            {onDeleteRecipe && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                title="Excluir Receita"
                className="px-1.5 sm:px-2 py-1 rounded text-[#BA1A1A] hover:bg-[#FFDAD6] text-xs font-bold transition-all flex items-center gap-1 active:scale-95"
              >
                <span className="material-symbols-outlined text-sm">delete</span>
                <span className="hidden sm:inline">Excluir</span>
              </button>
            )}
          </div>
        </div>

        {/* View mode toggle & Spreadsheet Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          {/* Undo / Redo & Formula Indicator */}
          <div className="flex items-center gap-1">
            <button
              onClick={handleUndo}
              disabled={history.length === 0}
              className="w-7 h-7 rounded bg-white border border-[#DAC1C2]/30 flex items-center justify-center text-[#544244] disabled:opacity-30 hover:text-[#98434F] active:scale-95 shrink-0"
              title="Desfazer"
            >
              <span className="material-symbols-outlined text-sm">undo</span>
            </button>

            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-[#006B5F] bg-[#E6FAF7] px-2 py-0.5 rounded ml-0.5">
              <span className="font-mono font-bold">fx</span> Auto-Calc: ON
            </span>
          </div>

          {/* Quick Scaler Batelada (Batch Auto-Scale) */}
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-[#877273] uppercase font-bold mr-0.5 hidden xs:inline">Escalar:</span>
            <button
              onClick={() => handleScaleBatch('5L')}
              className={`px-2 py-0.5 text-[11px] sm:text-xs font-bold rounded ${
                selectedScale === '5L'
                  ? 'bg-[#98434F] text-white shadow-2xs'
                  : 'bg-white border border-[#DAC1C2]/30 text-[#544244]'
              }`}
            >
              5L
            </button>
            <button
              onClick={() => handleScaleBatch('10L')}
              className={`px-2 py-0.5 text-[11px] sm:text-xs font-bold rounded ${
                selectedScale === '10L'
                  ? 'bg-[#98434F] text-white shadow-2xs'
                  : 'bg-white border border-[#DAC1C2]/30 text-[#544244]'
              }`}
            >
              10L
            </button>
            <button
              onClick={() => setShowCustomModal(true)}
              className={`px-2 py-0.5 text-[11px] sm:text-xs font-semibold rounded ${
                selectedScale === 'custom'
                  ? 'bg-[#98434F] text-white shadow-2xs'
                  : 'bg-white border border-[#DAC1C2]/30 text-[#544244]'
              }`}
            >
              Personalizar
            </button>
          </div>
        </div>

        {/* View format switcher: Spreadsheet vs Executive Cards */}
        <div className="flex items-center gap-1 bg-[#FBEAEC] p-1 rounded-xl max-w-md">
          <button
            onClick={() => setViewMode('grid')}
            className={`flex-1 py-1 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              viewMode === 'grid'
                ? 'bg-white text-[#98434F] shadow-xs'
                : 'text-[#544244] hover:text-[#98434F]'
            }`}
          >
            <span className="material-symbols-outlined text-sm">table_rows</span>
            <span>Grade & Células de Peso</span>
          </button>
          <button
            onClick={() => setViewMode('cards')}
            className={`flex-1 py-1 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              viewMode === 'cards'
                ? 'bg-white text-[#98434F] shadow-xs'
                : 'text-[#544244] hover:text-[#98434F]'
            }`}
          >
            <span className="material-symbols-outlined text-sm">featured_play_list</span>
            <span>Ficha Executiva</span>
          </button>
        </div>
      </div>

      {/* DESKTOP 2-COLUMN WORKSPACE: LEFT = SPREADSHEET/CARD, RIGHT = BALANCE & PRICING */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* SPREADSHEET VIEW */}
          {viewMode === 'grid' ? (
        <section className="bg-white rounded-xl border border-[#DAC1C2]/30 shadow-xs overflow-hidden">
          {/* Sheet Meta Header */}
          <div className="p-3 bg-[#FFF8F8] border-b border-[#DAC1C2]/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[#98434F] text-lg">calculate</span>
              <div>
                <h2 className="text-xs font-bold text-[#22191B] leading-tight">
                  Grade de Formulação & Custos
                </h2>
                <p className="text-[11px] text-[#544244]">
                  Células de peso com cálculo dinâmico de % e custo
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F58D99]/20 text-[#98434F]">
              {currentRecipe.ingredients.length} Linhas
            </span>
          </div>

          {/* Table Container with Horizontal Scroll */}
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FFF0F2] border-b border-[#DAC1C2]/30 text-[11px] font-bold text-[#544244] uppercase tracking-wider">
                  <th className="py-2 px-2.5 text-center w-7 border-r border-[#DAC1C2]/20">#</th>
                  <th className="py-2 px-2.5 min-w-[130px]">Insumo</th>
                  <th className="py-2 px-2 text-right min-w-[76px] bg-[#F58D99]/10 text-[#98434F]">
                    Peso (g)
                  </th>
                  <th className="py-2 px-2 text-right min-w-[58px]">% Calda</th>
                  <th className="py-2 px-2 text-right min-w-[70px]">Custo/g</th>
                  <th className="py-2 px-2.5 text-right min-w-[74px] font-bold">Custo Total</th>
                  <th className="py-2 px-1 text-center w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DAC1C2]/20 text-xs">
                {currentRecipe.ingredients.map((row, idx) => {
                  const pct =
                    balance.totalWeight > 0 ? (row.weightGrams / balance.totalWeight) * 100 : 0;
                  const totalLineCost = row.weightGrams * row.costPerGram;

                  return (
                    <tr
                      key={`${row.ingredientId}-${idx}`}
                      className={`hover:bg-[#FFF0F2]/40 transition-colors group ${
                        row.isSpecialty ? 'bg-[#F58D99]/10' : ''
                      }`}
                    >
                      <td className="py-2 px-2 text-center text-[#877273] font-mono text-[10px] border-r border-[#DAC1C2]/20 bg-[#FFF8F8]">
                        {idx + 1}
                      </td>

                      <td className="py-1.5 px-2.5 font-semibold text-[#22191B]">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate">{row.name}</span>
                          {row.isSpecialty && (
                            <span className="text-[9px] bg-[#98434F] text-white px-1 rounded font-bold uppercase">
                              {row.specialtyTag || 'PREM'}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-1 px-1.5 text-right bg-[#F58D99]/5">
                        <input
                          type="text"
                          value={row.weightGrams.toLocaleString('pt-BR')}
                          onChange={(e) => handleWeightChange(idx, e.target.value)}
                          className="w-full text-right font-mono font-bold text-[#22191B] bg-[#FFF8F8] rounded border border-[#DAC1C2]/40 px-1.5 py-0.5 focus:border-[#98434F] focus:ring-1 focus:ring-[#98434F] outline-none transition-all"
                        />
                      </td>

                      <td className="py-2 px-2 text-right font-mono text-[#544244]">
                        {pct.toFixed(1).replace('.', ',')}%
                      </td>

                      <td className="py-2 px-2 text-right font-mono text-[11px] text-[#877273]">
                        <span className="text-[9px] font-bold px-1 rounded bg-[#62FAE3]/50 text-[#006B5F] mr-0.5">
                          fx
                        </span>
                        {row.costPerGram.toFixed(4).replace('.', ',')}
                      </td>

                      <td className="py-2 px-2.5 text-right font-mono font-bold text-[#22191B]">
                        {formatBRL(totalLineCost)}
                      </td>

                      <td className="py-1 px-1 text-center">
                        <button
                          onClick={() => handleDeleteRow(idx)}
                          className="text-[#877273] hover:text-[#BA1A1A] opacity-40 group-hover:opacity-100 transition-opacity"
                          title="Remover linha"
                        >
                          <span className="material-symbols-outlined text-sm">close</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Inline Row Insertion Bar */}
          <div className="p-2 bg-[#FFF8F8] border-t border-dashed border-[#DAC1C2]/30 flex items-center justify-between gap-2">
            <button
              onClick={handleAddRow}
              type="button"
              className="flex-1 py-1.5 px-3 rounded-lg border border-dashed border-[#F58D99] text-[#98434F] hover:bg-[#F5E4E7]/40 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors active:scale-98"
            >
              <span className="material-symbols-outlined text-sm">add_box</span>
              <span>+ Inserir Linha de Insumo</span>
            </button>
            <button
              onClick={handleDuplicateRow}
              type="button"
              className="py-1.5 px-2.5 rounded-lg bg-[#FFF0F2] text-[#544244] hover:text-[#98434F] text-xs font-semibold flex items-center gap-1 border border-[#DAC1C2]/20 active:scale-95 transition-all"
              title="Duplicar Linha Selecionada"
            >
              <span className="material-symbols-outlined text-xs">control_point_duplicate</span>
              <span>Duplicar</span>
            </button>
          </div>

          {/* SPREADSHEET TOTAL ROW (PINNED SUMMARY) */}
          <div className="bg-[#F5E4E7]/60 border-t border-[#DAC1C2]/30 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#22191B] uppercase tracking-wider flex items-center gap-1">
                <span className="font-mono font-bold text-[#98434F]">Σ</span> TOTAIS DA FORMULAÇÃO
              </span>
              <span className="text-[11px] font-bold text-[#98434F] bg-[#F58D99]/30 px-2 py-0.5 rounded-full">
                100% da Calda
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/20 min-w-0 overflow-hidden">
                <span className="text-[10px] text-[#544244] block font-medium truncate">Soma Peso</span>
                <span className="text-xs font-bold text-[#22191B] font-mono block truncate">
                  {formatGrams(balance.totalWeight)}
                </span>
              </div>
              <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/20 min-w-0 overflow-hidden">
                <span className="text-[10px] text-[#544244] block font-medium truncate">Custo Batelada</span>
                <span className="text-xs font-bold text-[#98434F] font-mono block truncate">
                  {formatBRL(balance.totalCost)}
                </span>
              </div>
              <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/20 min-w-0 overflow-hidden">
                <span className="text-[10px] text-[#544244] block font-medium truncate">Custo Médio/g</span>
                <span className="text-xs font-bold text-[#22191B] font-mono block truncate">
                  R$ {balance.costPerGram.toFixed(4).replace('.', ',')}
                </span>
              </div>
              <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/20 min-w-0 overflow-hidden">
                <span className="text-[10px] text-[#544244] block font-medium truncate">Porção (120g)</span>
                <span className="text-xs font-bold text-[#006B5F] font-mono block truncate">
                  {formatBRL(balance.portionCost120g)}
                </span>
              </div>
            </div>
          </div>
        </section>
      ) : (
        /* EXECUTIVE RECIPE CARD VIEW */
        <div className="space-y-4">
          <section className="bg-white rounded-xl p-4 border border-[#DAC1C2]/30 shadow-xs relative overflow-hidden">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F5E4E7] text-[#98434F] mb-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#98434F] animate-pulse"></span>
                  {currentRecipe.category}
                </span>
                <h2 className="text-lg md:text-xl font-bold text-[#22191B] leading-tight">
                  {currentRecipe.name}
                </h2>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#F58D99]/30 flex items-center justify-center text-[#98434F] flex-shrink-0">
                <span className="material-symbols-outlined material-symbols-fill">icecream</span>
              </div>
            </div>

            {/* Batch Yield */}
            <div className="mt-3.5 p-3 bg-[#FFF0F2] rounded-lg flex items-center justify-between border border-[#DAC1C2]/20">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#98434F]">soup_kitchen</span>
                <div>
                  <p className="text-xs text-[#544244]">Rendimento da Calda / Batelada</p>
                  <p className="text-sm font-bold text-[#22191B]">
                    {formatGrams(balance.totalWeight)}{' '}
                    <span className="text-xs text-[#544244] font-normal">
                      (Equivale a 1 cuba de {currentRecipe.tubCapacityLitres}L)
                    </span>
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#E6FAF7] text-[#006B5F]">
                Cuba {currentRecipe.tubCapacityLitres}L
              </span>
            </div>

            {/* Financial Metrics Bento */}
            <div className="grid grid-cols-2 gap-2.5 mt-3">
              <div className="p-3 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/30">
                <p className="text-xs text-[#544244]">Custo da Batelada</p>
                <p className="text-base font-bold text-[#98434F] mt-0.5 font-mono">
                  {formatBRL(balance.totalCost)}
                </p>
                <p className="text-xs text-[#544244] mt-0.5">
                  R$ {balance.costPerGram.toFixed(4).replace('.', ',')} / grama
                </p>
              </div>
              <div className="p-3 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/30">
                <p className="text-xs text-[#544244]">Custo por Porção (120g)</p>
                <p className="text-base font-bold text-[#22191B] mt-0.5 font-mono">
                  {formatBRL(balance.portionCost120g)}
                </p>
                <p className="text-xs text-[#544244] mt-0.5">Casquinha / Copinho</p>
              </div>
            </div>
          </section>

          {/* Ingredient list detailed */}
          <section className="bg-white rounded-xl p-4 border border-[#DAC1C2]/30 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#DAC1C2]/20">
              <div>
                <h3 className="text-sm font-bold text-[#22191B]">Ingredientes Calculados</h3>
                <p className="text-xs text-[#544244]">
                  {currentRecipe.ingredients.length} componentes na receita
                </p>
              </div>
              <span className="text-xs font-bold text-[#98434F] bg-[#F58D99]/20 px-2.5 py-1 rounded-full font-mono">
                Total: {formatGrams(balance.totalWeight)}
              </span>
            </div>

            <div className="divide-y divide-[#DAC1C2]/20 mt-1">
              {currentRecipe.ingredients.map((ing, idx) => {
                const pct =
                  balance.totalWeight > 0 ? (ing.weightGrams / balance.totalWeight) * 100 : 0;
                const cost = ing.weightGrams * ing.costPerGram;
                return (
                  <div
                    key={`${ing.ingredientId}-${idx}`}
                    className={`py-2.5 flex items-center justify-between px-1 rounded-lg ${
                      ing.isSpecialty ? 'bg-[#F58D99]/10 -mx-1 px-2 my-1 border border-[#F58D99]/30' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                          ing.isSpecialty ? 'bg-[#98434F] text-white' : 'bg-[#F5E4E7] text-[#544244]'
                        }`}
                      >
                        {idx + 1}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-[#22191B]">{ing.name}</p>
                          {ing.isSpecialty && (
                            <span className="text-[9px] bg-[#98434F] text-white px-1.5 py-0.2 rounded font-bold uppercase">
                              {ing.specialtyTag || 'PREMIUM'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#544244]">
                          {formatGrams(ing.weightGrams)}{' '}
                          <span className="text-[11px] text-[#877273]">
                            · R$ {ing.costPerGram.toFixed(4).replace('.', ',')}/g
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-[#22191B] font-mono">
                        {formatBRL(cost)}
                      </span>
                      <span className="block text-[11px] text-[#544244]">
                        {pct.toFixed(1).replace('.', ',')}% da calda
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Maturation Instructions Card */}
          <section className="bg-[#FFF0F2] rounded-xl p-4 border border-[#DAC1C2]/30 flex items-start gap-3 shadow-xs">
            <span className="material-symbols-outlined text-[#98434F] text-xl flex-shrink-0 mt-0.5">
              info
            </span>
            <div>
              <h4 className="text-xs font-bold text-[#22191B]">Instruções de Maturação & Batelada</h4>
              <p className="text-xs text-[#544244] mt-0.5 leading-relaxed">
                {currentRecipe.maturationInstructions}
              </p>
              {currentRecipe.churningNotes && (
                <p className="text-xs text-[#006B5F] mt-1.5 font-medium">
                  <strong>Dica de Produtora:</strong> {currentRecipe.churningNotes}
                </p>
              )}
            </div>
          </section>
        </div>
      )}
        </div>

        {/* RIGHT COLUMN ON DESKTOP: LIVE GELATO BALANCE + PRICING + ACTIONS */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-20">
          {/* LIVE GELATO BALANCE FORMULA ENGINE PANEL (5 FAIXAS-ALVO OFICIAIS + PAC/POD) */}
          <section className="bg-white rounded-xl p-4 border border-[#DAC1C2]/30 shadow-xs space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F] text-xl">tune</span>
            <div>
              <h3 className="text-xs font-bold text-[#22191B]">
                Balanço Físico-Químico Técnico do Gelato
              </h3>
              <p className="text-[11px] text-[#544244]">
                Validação automática contra as faixas técnicas da formulação artesanal
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsBalancerOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-[#98434F] text-white hover:brightness-110 text-xs font-bold shadow-2xs flex items-center gap-1 active:scale-95"
            >
              <span className="material-symbols-outlined text-sm">balance</span>
              <span>Balancear Sabor</span>
            </button>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                balance.isBalanced
                  ? 'text-[#006B5F] bg-[#E6FAF7]'
                  : 'text-[#BA1A1A] bg-[#FFDAD6]'
              }`}
            >
              {balance.isBalanced ? '✓ Equilibrada' : '⚠ Ajustar Parâmetros'}
            </span>
          </div>
        </div>

        {/* 5 Faixas-Alvo Oficiais do Gelato */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2 text-center">
          {/* Açúcares 16-20% */}
          <div
            className={`p-2 rounded-lg border flex flex-col justify-between min-w-0 overflow-hidden ${
              balance.sugars.status === 'ideal'
                ? 'bg-[#E6FAF7]/60 border-[#006B5F]/20 text-[#006B5F]'
                : 'bg-[#FFDAD6]/60 border-[#BA1A1A]/20 text-[#BA1A1A]'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] gap-1">
              <span className="font-bold truncate">Açúcares</span>
              <span className="text-[10px] font-bold shrink-0">
                {balance.sugars.status === 'ideal' ? '✓' : '⚠'}
              </span>
            </div>
            <span className="text-sm sm:text-base font-bold my-0.5 font-mono truncate">
              {formatPercent(balance.sugarsPercent, 1)}
            </span>
            <span className="text-[10px] text-[#544244] truncate">Alvo: 16%–20%</span>
          </div>

          {/* Gordura 5-8% */}
          <div
            className={`p-2 rounded-lg border flex flex-col justify-between min-w-0 overflow-hidden ${
              balance.fat.status === 'ideal'
                ? 'bg-[#E6FAF7]/60 border-[#006B5F]/20 text-[#006B5F]'
                : 'bg-[#FFDAD6]/60 border-[#BA1A1A]/20 text-[#BA1A1A]'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] gap-1">
              <span className="font-bold truncate">Gordura</span>
              <span className="text-[10px] font-bold shrink-0">
                {balance.fat.status === 'ideal' ? '✓' : '⚠'}
              </span>
            </div>
            <span className="text-sm sm:text-base font-bold my-0.5 font-mono truncate">
              {formatPercent(balance.fatPercent, 1)}
            </span>
            <span className="text-[10px] text-[#544244] truncate">Alvo: 5%–8%</span>
          </div>

          {/* SLNG 9-11% */}
          <div
            className={`p-2 rounded-lg border flex flex-col justify-between min-w-0 overflow-hidden ${
              balance.msnf.status === 'ideal'
                ? 'bg-[#E6FAF7]/60 border-[#006B5F]/20 text-[#006B5F]'
                : 'bg-[#FFDAD6]/60 border-[#BA1A1A]/20 text-[#BA1A1A]'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] gap-1">
              <span className="font-bold truncate">SLNG (Lácteos)</span>
              <span className="text-[10px] font-bold shrink-0">
                {balance.msnf.status === 'ideal' ? '✓' : '⚠'}
              </span>
            </div>
            <span className="text-sm sm:text-base font-bold my-0.5 font-mono truncate">
              {formatPercent(balance.msnfPercent, 1)}
            </span>
            <span className="text-[10px] text-[#544244] truncate">Alvo: 9%–11%</span>
          </div>

          {/* Estabilizante 0.2-0.4% */}
          <div
            className={`p-2 rounded-lg border flex flex-col justify-between min-w-0 overflow-hidden ${
              balance.stabilizer.status === 'ideal'
                ? 'bg-[#E6FAF7]/60 border-[#006B5F]/20 text-[#006B5F]'
                : 'bg-[#FFDAD6]/60 border-[#BA1A1A]/20 text-[#BA1A1A]'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] gap-1">
              <span className="font-bold truncate">Estabilizante</span>
              <span className="text-[10px] font-bold shrink-0">
                {balance.stabilizer.status === 'ideal' ? '✓' : '⚠'}
              </span>
            </div>
            <span className="text-sm sm:text-base font-bold my-0.5 font-mono truncate">
              {formatPercent(balance.stabilizerPercent, 2)}
            </span>
            <span className="text-[10px] text-[#544244] truncate">Alvo: 0,2%–0,4%</span>
          </div>

          {/* Sólidos Totais 34-38% */}
          <div
            className={`col-span-2 sm:col-span-2 xl:col-span-1 p-2 rounded-lg border flex flex-col justify-between min-w-0 overflow-hidden ${
              balance.solids.status === 'ideal'
                ? 'bg-[#E6FAF7]/60 border-[#006B5F]/20 text-[#006B5F]'
                : 'bg-[#FFDAD6]/60 border-[#BA1A1A]/20 text-[#BA1A1A]'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] gap-1">
              <span className="font-bold truncate">Sólidos Totais</span>
              <span className="text-[10px] font-bold shrink-0">
                {balance.solids.status === 'ideal' ? '✓' : '⚠'}
              </span>
            </div>
            <span className="text-sm sm:text-base font-bold my-0.5 font-mono truncate">
              {formatPercent(balance.solidsPercent, 1)}
            </span>
            <span className="text-[10px] text-[#544244] truncate">Alvo: 34%–38%</span>
          </div>
        </div>

        {/* PAC & POD */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-center pt-1 border-t border-[#DAC1C2]/20">
          <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/30 flex items-center justify-between px-3">
            <span className="text-[11px] font-bold text-[#544244]">PAC (Poder Anticongelante):</span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#877273]">Alvo: 250–280</span>
              <span className="text-sm font-bold font-mono text-[#98434F]">{balance.pac}</span>
            </div>
          </div>

          <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/30 flex items-center justify-between px-3">
            <span className="text-[11px] font-bold text-[#544244]">POD (Poder Adoçante):</span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#877273]">Alvo: 16–19%</span>
              <span className="text-sm font-bold font-mono text-[#006B5F]">{balance.pod.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        {/* Sugestões do Mestre Sorveteiro (Critério 3) */}
        {balance.suggestions.length > 0 && (
          <div className="p-2.5 bg-[#FFF0F2] rounded-lg border border-[#DAC1C2]/40 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#712532]">
              <span className="material-symbols-outlined text-sm">lightbulb</span>
              <span>Dicas & Sugestões de Ajuste:</span>
            </div>
            {balance.suggestions.map((sug, i) => (
              <p key={i} className="text-[11px] text-[#544244] leading-relaxed pl-1">
                • {sug}
              </p>
            ))}
          </div>
        )}
      </section>

      {/* PRICING & MARGIN SIMULATOR CALLOUT */}
      <div className="p-3 bg-[#F5E4E7]/40 rounded-xl border border-[#F58D99]/30 flex items-center justify-between shadow-2xs">
        <div>
          <p className="text-xs font-bold text-[#544244]">Preço Sugerido (120g)</p>
          <p className="text-xl font-bold text-[#22191B] mt-0.5 font-mono">
            {formatBRL(suggestedPrice120g)}
          </p>
          <p className="text-xs text-[#544244]">
            Lucro Bruto: <strong className="text-[#22191B]">{formatBRL(grossProfitPortion)}</strong>/copo
          </p>
        </div>
        <div className="text-right flex flex-col items-end gap-1.5">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-[#E6FAF7] text-[#006B5F]">
            Margem: {marginPercent.toFixed(1).replace('.', ',')}%
          </span>
          <span className="text-[11px] text-[#877273] flex items-center gap-1 font-medium">
            <span className="material-symbols-outlined text-xs">sync</span> Sincronizado
          </span>
        </div>
      </div>

      {/* SAVE & EXPORT ACTION BUTTONS */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          onClick={handleExport}
          type="button"
          className="h-12 bg-white border border-[#DAC1C2]/40 text-[#22191B] text-xs font-bold rounded-full flex items-center justify-center gap-1.5 active:scale-98 hover:bg-[#FBEAEC] transition-all shadow-xs"
        >
          <span className="material-symbols-outlined text-lg">file_download</span>
          Exportar Excel
        </button>
        <button
          onClick={handleSaveRecipe}
          type="button"
          className="h-12 bg-[#F58D99] text-[#712532] text-xs font-bold rounded-full shadow-[0_8px_20px_-4px_rgba(245,141,153,0.35)] flex items-center justify-center gap-1.5 active:scale-98 hover:brightness-105 transition-all"
        >
          <span className="material-symbols-outlined text-lg">save</span>
          Salvar Formulação
        </button>
      </div>
        </div>
      </div>

      {/* Custom Scale Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-4 max-w-xs w-full border border-[#DAC1C2]/40 shadow-xl space-y-3">
            <h4 className="font-bold text-sm text-[#22191B]">Escalar Batelada Personalizada</h4>
            <p className="text-xs text-[#544244]">
              Digite o peso final total da calda desejada (ex: 6.000g):
            </p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={customScaleInput}
                onChange={(e) => setCustomScaleInput(e.target.value)}
                className="w-full h-10 px-3 border border-[#DAC1C2] rounded-lg font-mono text-sm focus:ring-1 focus:ring-[#98434F] outline-none"
                placeholder="4500"
              />
              <span className="text-xs font-bold">gramas</span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowCustomModal(false)}
                className="px-3 py-1.5 rounded-lg border text-xs font-bold text-[#544244]"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  const weight = parseFloat(customScaleInput) || 4500;
                  handleScaleBatch('custom', weight);
                  setShowCustomModal(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#98434F] text-white text-xs font-bold"
              >
                Aplicar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Balanceamento Automático com Flavorizante */}
      {isBalancerOpen && (
        <RecipeBalancerModal
          isOpen={isBalancerOpen}
          onClose={() => setIsBalancerOpen(false)}
          recipes={recipes}
          activeRecipeId={currentRecipe.id}
          ingredients={ingredients.length > 0 ? ingredients : Object.values(inventoryMap)}
          inventoryMap={inventoryMap}
          onSaveAsNewRecipe={(newRec) => {
            if (onSaveAsNewRecipe) {
              onSaveAsNewRecipe(newRec);
            } else {
              onUpdateRecipe(newRec);
            }
            onSelectRecipe(newRec.id);
            setSaveToast(`Nova receita balanceada "${newRec.name}" criada com sucesso!`);
            setTimeout(() => setSaveToast(null), 3500);
          }}
          onUpdateExistingRecipe={(updatedRec) => {
            onUpdateRecipe(updatedRec);
            setSaveToast(`Receita "${updatedRec.name}" atualizada e balanceada!`);
            setTimeout(() => setSaveToast(null), 3500);
          }}
          onOpenVersionHistory={(rec) => {
            setIsVersionHistoryOpen(true);
          }}
        />
      )}

      {/* Modal: Histórico de Versões e Auditoria */}
      {isVersionHistoryOpen && (
        <RecipeVersionHistoryModal
          isOpen={isVersionHistoryOpen}
          onClose={() => setIsVersionHistoryOpen(false)}
          recipe={currentRecipe}
          onRestoreVersion={handleRestoreVersion}
          inventoryMap={inventoryMap}
        />
      )}

      {/* Modal: Etiqueta Nutricional ANVISA */}
      <NutritionalLabelModal
        isOpen={isNutritionLabelOpen}
        onClose={() => setIsNutritionLabelOpen(false)}
        recipe={currentRecipe}
        inventoryMap={inventoryMap}
      />
    </div>
  );
};
