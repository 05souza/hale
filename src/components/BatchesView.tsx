import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Recipe, RecipeIngredientRow, Ingredient, RecipeVersion, ProductionBatchLog } from '../types';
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
  batchLogs?: ProductionBatchLog[];
  onSelectRecipe: (id: string) => void;
  onUpdateRecipe: (updated: Recipe) => void;
  onDeleteRecipe?: (id: string) => void;
  onDuplicateRecipe: (recipeId: string) => void;
  onOpenAddRecipe: () => void;
  onOpenAddIngredient?: () => void;
  inventoryMap: Record<string, Ingredient>;
  ingredients?: Ingredient[];
  onProduceBatch?: (
    recipe: Recipe,
    producedWeightGrams: number,
    customLot?: string
  ) => { success: boolean; deductedCount: number; message: string; lowStockWarnings: string[] };
  onSaveAsNewRecipe?: (recipe: Recipe) => void;
  onRestoreInitialRecipes?: () => void;
  onUpdateBatchLog?: (logId: string, newRecipeName: string, newLotNumber?: string) => void;
  onDeleteBatchLog?: (logId: string) => void;
}

export const BatchesView: React.FC<BatchesViewProps> = ({
  recipes,
  activeRecipeId,
  batchLogs = [],
  onSelectRecipe,
  onUpdateRecipe,
  onDeleteRecipe,
  onDuplicateRecipe,
  onOpenAddRecipe,
  onOpenAddIngredient,
  inventoryMap,
  ingredients = [],
  onProduceBatch,
  onSaveAsNewRecipe,
  onRestoreInitialRecipes,
  onUpdateBatchLog,
  onDeleteBatchLog,
}) => {
  const currentRecipe =
    recipes.find((r) => r.id === activeRecipeId) || recipes[0] || null;

  // Estado para edição e exclusão de Lotes Recentes Produzidos
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [editingBatchName, setEditingBatchName] = useState<string>('');
  const [batchToDelete, setBatchToDelete] = useState<ProductionBatchLog | null>(null);

  const handleStartEditBatch = (log: ProductionBatchLog) => {
    setEditingBatchId(log.id);
    setEditingBatchName(log.recipeName);
  };

  const handleSaveBatchName = (log: ProductionBatchLog) => {
    if (!editingBatchName.trim()) return;
    if (onUpdateBatchLog) {
      onUpdateBatchLog(log.id, editingBatchName.trim());
    }
    setEditingBatchId(null);
    setSaveToast(`Nome do lote alterado para "${editingBatchName.trim()}"!`);
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleConfirmDeleteBatch = () => {
    if (!batchToDelete) return;
    if (onDeleteBatchLog) {
      onDeleteBatchLog(batchToDelete.id);
    }
    setBatchToDelete(null);
    setSaveToast(`Registro de lote excluído com sucesso.`);
    setTimeout(() => setSaveToast(null), 3000);
  };

  // Visão Clean vs Visão Detalhada/Edição:
  // false = Visão Clean (apenas nomes das receitas, cartões limpos e ações)
  // true = Visão de Edição/Formulação (tabela de insumos, balanço, dicas e preço)
  const [isEditingRecipe, setIsEditingRecipe] = useState<boolean>(false);
  const [recipeSearchTerm, setRecipeSearchTerm] = useState<string>('');
  const [recipeCategoryFilter, setRecipeCategoryFilter] = useState<string>('Todas');

  // Ao criar nova batelada, abre direto no modo de edição/formulação
  const prevRecipesCount = useRef(recipes.length);
  useEffect(() => {
    if (recipes.length > prevRecipesCount.current) {
      setIsEditingRecipe(true);
      setIsEditingFormulation(true);
    }
    prevRecipesCount.current = recipes.length;
  }, [recipes.length]);

  // Controle de exibição da grade: se já produziu, oculta grade a menos que edite ou crie nova batelada
  const [isEditingFormulation, setIsEditingFormulation] = useState<boolean>(false);

  // Histórico de IDs de receitas produzidas
  const [producedRecipeIds, setProducedRecipeIds] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('halehana_produced_recipe_ids');
    if (saved) {
      try {
        return new Set(JSON.parse(saved));
      } catch {
        // fallback
      }
    }
    return new Set(['rec-baunilha', 'rec-fior-di-latte', 'rec-cioccolato']);
  });

  const latestBatchLog = useMemo(() => {
    if (!currentRecipe) return null;
    return (batchLogs || []).find((b) => b.recipeId === currentRecipe.id) || null;
  }, [batchLogs, currentRecipe]);

  const isProduced = useMemo(() => {
    if (!currentRecipe) return false;
    if (currentRecipe.isProduced) return true;
    if (producedRecipeIds.has(currentRecipe.id)) return true;
    if (latestBatchLog) return true;
    return false;
  }, [currentRecipe, producedRecipeIds, latestBatchLog]);

  // Ao alternar entre receitas, reseta o modo de edição
  useEffect(() => {
    setIsEditingFormulation(false);
  }, [activeRecipeId]);

  // A grade de formulação só é exibida se:
  // 1. A batelada AINDA NÃO foi produzida (!isProduced)
  // 2. OU se o usuário clicar em "Editar Batelada Pronta" (isEditingFormulation)
  const showFormulationGrid = !isProduced || isEditingFormulation;

  const [viewMode, setViewMode] = useState<'grid' | 'cards'>('grid');
  const [selectedScale, setSelectedScale] = useState<'5L' | '10L' | '60L' | 'custom'>('5L');
  const [customScaleInput, setCustomScaleInput] = useState<string>('4500');
  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Modais de Balanceador, Histórico de Versões e Etiqueta Nutricional
  const [isBalancerOpen, setIsBalancerOpen] = useState(false);
  const [isVersionHistoryOpen, setIsVersionHistoryOpen] = useState(false);
  const [isNutritionLabelOpen, setIsNutritionLabelOpen] = useState(false);

  // Modal de Seleção Completa de Insumos para Inserir na Batelada
  const [isSelectIngredientModalOpen, setIsSelectIngredientModalOpen] = useState(false);
  const [modalSearchTerm, setModalSearchTerm] = useState('');
  const [modalCategoryFilter, setModalCategoryFilter] = useState('Todos');
  const [selectedIngredientIdToAdd, setSelectedIngredientIdToAdd] = useState<string>('');
  const [weightToAddInput, setWeightToAddInput] = useState<string>('200');

  // Inline Quick Selector (na barra de inserção da grade de formulação)
  const [inlineSelectedIngId, setInlineSelectedIngId] = useState<string>('');
  const [inlineWeightInput, setInlineWeightInput] = useState<string>('200');

  // Modal de Produção da Batelada & Baixa no Estoque
  const [isProduceModalOpen, setIsProduceModalOpen] = useState(false);
  const [produceWeightInput, setProduceWeightInput] = useState<string>('4500');
  const [produceLotInput, setProduceLotInput] = useState<string>('');
  const [produceConsiderStock, setProduceConsiderStock] = useState<boolean>(true);
  const [produceShowInCatalog, setProduceShowInCatalog] = useState<boolean>(true);

  // Editing recipe name & deleting
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Undo/Redo stack
  const [history, setHistory] = useState<RecipeIngredientRow[][]>([]);

  if (!currentRecipe) {
    return (
      <div className="space-y-6 w-full max-w-2xl mx-auto py-8 px-4 text-center animate-in fade-in">
        {saveToast && (
          <div className="p-3 bg-[#E6FAF7] border border-[#006B5F]/30 rounded-xl flex items-center justify-between text-xs font-bold text-[#006B5F] shadow-md mb-4">
            <span className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-base">check_circle</span>
              {saveToast}
            </span>
            <button onClick={() => setSaveToast(null)} className="text-[#006B5F] hover:opacity-70">
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        )}

        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#DAC1C2]/40 shadow-sm space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#FFF0F2] text-[#98434F] flex items-center justify-center mx-auto border border-[#F58D99]/30 shadow-2xs">
            <span className="material-symbols-outlined text-3xl">soup_kitchen</span>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg sm:text-xl font-bold text-[#22191B]">
              Nenhuma Batelada Cadastrada
            </h2>
            <p className="text-xs sm:text-sm text-[#544244] max-w-md mx-auto leading-relaxed">
              Você removeu todas as fichas de bateladas. Clique no botão abaixo para incluir uma nova batelada de calda artesanal ou restabelecer as formulações padrão.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAddRecipe}
              className="w-full sm:w-auto h-12 px-6 rounded-full bg-[#98434F] text-white hover:brightness-110 active:scale-95 text-xs sm:text-sm font-bold shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">add</span>
              + Incluir Nova Batelada
            </button>

            {onRestoreInitialRecipes && (
              <button
                type="button"
                onClick={onRestoreInitialRecipes}
                className="w-full sm:w-auto h-12 px-5 rounded-full bg-[#FFF8F8] border border-[#DAC1C2]/60 hover:bg-[#FBEAEC] text-[#544244] hover:text-[#98434F] active:scale-95 text-xs sm:text-sm font-bold shadow-2xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                title="Recarregar receitas padrão de Fior di Latte, Pistache, etc."
              >
                <span className="material-symbols-outlined text-lg">history</span>
                Restaurar Bateladas Padrão
              </button>
            )}
          </div>

          {/* Dicas Técnicas de Bateladas */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 border-t border-[#DAC1C2]/20 text-left">
            <div className="p-3 bg-[#FFF8F8] rounded-xl border border-[#DAC1C2]/30">
              <span className="material-symbols-outlined text-[#98434F] text-lg mb-1 block">calculate</span>
              <p className="text-xs font-bold text-[#22191B]">Auto-Cálculo PAC/POD</p>
              <p className="text-[11px] text-[#544244] mt-0.5 leading-tight">
                Equilíbrio de açúcares, gorduras, MSNF e ponto de congelamento (-13,5°C).
              </p>
            </div>

            <div className="p-3 bg-[#FFF8F8] rounded-xl border border-[#DAC1C2]/30">
              <span className="material-symbols-outlined text-[#006B5F] text-lg mb-1 block">valve</span>
              <p className="text-xs font-bold text-[#22191B]">Escala 5L, 10L e 60L</p>
              <p className="text-[11px] text-[#544244] mt-0.5 leading-tight">
                Ajuste para cubas panetta ou tina industrial de maturação com 1 clique.
              </p>
            </div>

            <div className="p-3 bg-[#FFF8F8] rounded-xl border border-[#DAC1C2]/30">
              <span className="material-symbols-outlined text-[#712532] text-lg mb-1 block">receipt_long</span>
              <p className="text-xs font-bold text-[#22191B]">Ficha Técnica & Custo</p>
              <p className="text-[11px] text-[#544244] mt-0.5 leading-tight">
                Custo exato por grama e porção (120g) sincronizado ao estoque de insumos.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Calculate live balance
  const balance = calculateGelatoBalance(currentRecipe.ingredients, inventoryMap);

  // Lista de categorias disponíveis nas receitas
  const categoriesList = useMemo(() => {
    const set = new Set<string>();
    recipes.forEach((r) => {
      if (r.category) set.add(r.category);
    });
    return ['Todas', ...Array.from(set)];
  }, [recipes]);

  // Receitas filtradas para a Visão Clean
  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      const matchSearch =
        !recipeSearchTerm ||
        r.name.toLowerCase().includes(recipeSearchTerm.toLowerCase()) ||
        r.category.toLowerCase().includes(recipeSearchTerm.toLowerCase());
      const matchCat =
        recipeCategoryFilter === 'Todas' || r.category === recipeCategoryFilter;
      return matchSearch && matchCat;
    });
  }, [recipes, recipeSearchTerm, recipeCategoryFilter]);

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
  const handleScaleBatch = (
    scaleType: '5L' | '10L' | '60L' | 'custom',
    customWeight?: number
  ) => {
    setSelectedScale(scaleType);
    let targetGrams = 4500;
    let tubLitres = 5;

    if (scaleType === '10L') {
      targetGrams = 9000;
      tubLitres = 10;
    } else if (scaleType === '60L') {
      targetGrams = 54000;
      tubLitres = 60;
    } else if (scaleType === 'custom' && customWeight) {
      targetGrams = customWeight;
      tubLitres = Math.round((customWeight / 900) * 10) / 10;
    }

    const scaled = scaleIngredients(currentRecipe.ingredients, targetGrams);
    onUpdateRecipe({
      ...currentRecipe,
      targetBatchWeightGrams: targetGrams,
      tubCapacityLitres: tubLitres,
      ingredients: scaled,
    });
  };

  // Lista de todos os insumos cadastrados no almoxarifado (exceto embalagens/descartáveis)
  const allIngredients = useMemo(() => {
    const list = ingredients && ingredients.length > 0 ? ingredients : Object.values(inventoryMap);
    return list.filter((i) => i.category !== 'Embalagens');
  }, [ingredients, inventoryMap]);

  // Agrupamento por categorias para o select da tabela e modal de seleção
  const categorizedIngredients = useMemo(() => {
    const categoriesOrder = [
      'Laticínios',
      'Açúcares/Bases',
      'Pastas & Sabores',
      'Frutas',
      'Água',
    ];
    return categoriesOrder
      .map((cat) => ({
        category:
          cat === 'Açúcares/Bases'
            ? '🍬 Açúcares & Bases'
            : cat === 'Laticínios'
            ? '🥛 Laticínios'
            : cat === 'Pastas & Sabores'
            ? '🥜 Pastas & Sabores'
            : cat === 'Frutas'
            ? '🍓 Frutas'
            : '💧 Água',
        rawCategory: cat,
        items: allIngredients.filter((ing) => {
          if (cat === 'Açúcares/Bases') {
            return ing.category === 'Açúcares/Bases' || ing.category === 'Açúcares';
          }
          return ing.category === cat;
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [allIngredients]);

  // Insumos filtrados para o modal de seleção completa
  const filteredModalIngredients = useMemo(() => {
    return allIngredients.filter((ing) => {
      // Filtro por categoria
      if (modalCategoryFilter !== 'Todos') {
        if (modalCategoryFilter === 'Açúcares/Bases') {
          if (ing.category !== 'Açúcares/Bases' && ing.category !== 'Açúcares') return false;
        } else if (ing.category !== modalCategoryFilter) {
          return false;
        }
      }
      // Filtro por busca textual (sem acentos)
      if (modalSearchTerm.trim()) {
        const searchNorm = modalSearchTerm
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        const nameNorm = ing.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        const catNorm = (ing.category || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        if (!nameNorm.includes(searchNorm) && !catNorm.includes(searchNorm)) {
          return false;
        }
      }
      return true;
    });
  }, [allIngredients, modalCategoryFilter, modalSearchTerm]);

  // Inicializar o primeiro insumo sugerido para a barra rápida e modal
  useEffect(() => {
    if (allIngredients.length > 0) {
      if (!inlineSelectedIngId || !allIngredients.some((i) => i.id === inlineSelectedIngId)) {
        const unused = allIngredients.find(
          (inv) => !currentRecipe?.ingredients.some((r) => r.ingredientId === inv.id)
        );
        const chosen = unused?.id || allIngredients[0].id;
        setInlineSelectedIngId(chosen);
        setSelectedIngredientIdToAdd(chosen);
      }
    }
  }, [allIngredients, currentRecipe, inlineSelectedIngId]);

  // Delete row
  const handleDeleteRow = (index: number) => {
    if (currentRecipe.ingredients.length <= 1) return;
    const updated = currentRecipe.ingredients.filter((_, i) => i !== index);
    onUpdateRecipe({
      ...currentRecipe,
      ingredients: updated,
    });
  };

  // Inserir insumo específico escolhido pelo usuário (pelo modal ou pela barra rápida)
  const handleAddSpecificIngredient = (ingredientId: string, grams: number = 200) => {
    const selected = inventoryMap[ingredientId] || allIngredients.find((i) => i.id === ingredientId);
    if (!selected || !currentRecipe) return;

    const newRow: RecipeIngredientRow = {
      ingredientId: selected.id,
      name: selected.name,
      weightGrams: Math.max(1, Math.round(grams)),
      costPerGram: selected.costPerGram,
    };

    onUpdateRecipe({
      ...currentRecipe,
      ingredients: [...currentRecipe.ingredients, newRow],
    });

    setSaveToast(`Insumo "${selected.name}" (${Math.round(grams)}g) adicionado à calda!`);
    setTimeout(() => setSaveToast(null), 3000);
  };

  // Trocar insumo em linha já existente da batelada
  const handleSwapIngredient = (index: number, newIngId: string) => {
    const selected = inventoryMap[newIngId] || allIngredients.find((i) => i.id === newIngId);
    if (!selected || !currentRecipe) return;

    const oldName = currentRecipe.ingredients[index]?.name;
    const updated = currentRecipe.ingredients.map((row, i) => {
      if (i === index) {
        return {
          ...row,
          ingredientId: selected.id,
          name: selected.name,
          costPerGram: selected.costPerGram,
        };
      }
      return row;
    });

    onUpdateRecipe({
      ...currentRecipe,
      ingredients: updated,
    });

    setSaveToast(`Linha ${index + 1} alterada para "${selected.name}"!`);
    setTimeout(() => setSaveToast(null), 3000);
  };

  // Add new row: abre o modal de seleção para o usuário escolher conscientemente
  const handleAddRow = () => {
    setIsSelectIngredientModalOpen(true);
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

  // Handlers para Produção da Batelada com Baixa no Estoque (Critério do Usuário)
  const handleOpenProduceModal = () => {
    const defaultWeight = Math.round(
      balance.totalWeight || currentRecipe.targetBatchWeightGrams || 4500
    );
    setProduceWeightInput(String(defaultWeight));
    const now = new Date();
    const autoLot = `#${now.getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    setProduceLotInput(autoLot);
    setProduceConsiderStock(currentRecipe.considerStock !== false);
    setProduceShowInCatalog(currentRecipe.showInCatalog !== false);
    setIsProduceModalOpen(true);
  };

  const handleConfirmProduce = () => {
    const weight = parseFloat(produceWeightInput) || currentRecipe.targetBatchWeightGrams || 4500;
    const now = new Date();
    const dateStr = `Hoje, ${now.getHours().toString().padStart(2, '0')}:${now
      .getMinutes()
      .toString()
      .padStart(2, '0')}`;
    const lotUsed = produceLotInput || `#${now.getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

    const updatedRecipe: Recipe = {
      ...currentRecipe,
      considerStock: produceConsiderStock,
      showInCatalog: produceShowInCatalog,
      isProduced: true,
      lastProducedLot: lotUsed,
      lastProducedAt: dateStr,
    };
    onUpdateRecipe(updatedRecipe);

    setProducedRecipeIds((prev) => {
      const next = new Set(prev);
      next.add(currentRecipe.id);
      localStorage.setItem('halehana_produced_recipe_ids', JSON.stringify([...next]));
      return next;
    });

    // Ao produzir, oculta a grade de formulação e exibe o resumo da batelada pronta
    setIsEditingFormulation(false);

    if (onProduceBatch) {
      const res = onProduceBatch(updatedRecipe, weight, lotUsed);
      let msg = res.message;
      if (res.lowStockWarnings && res.lowStockWarnings.length > 0) {
        msg += ` ⚠️ Atenção estoque crítico: ${res.lowStockWarnings.slice(0, 2).join(', ')}`;
      }
      setSaveToast(msg);
      setTimeout(() => setSaveToast(null), 5500);
    } else {
      setSaveToast(`Batelada "${currentRecipe.name}" produzida com sucesso!`);
      setTimeout(() => setSaveToast(null), 3500);
    }
    setIsProduceModalOpen(false);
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

      {/* Confirmation Modal: Delete Batch Log */}
      {batchToDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-[#DAC1C2]/50 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-[#FFDAD6] text-[#BA1A1A] flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-2xl">delete</span>
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-[#22191B]">Excluir Lote Produzido?</h3>
              <p className="text-xs text-[#544244]">
                Deseja excluir o registro do lote <strong>{batchToDelete.lotNumber}</strong> ({batchToDelete.recipeName})?
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBatchToDelete(null)}
                className="flex-1 py-2 px-3 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBatch}
                className="flex-1 py-2 px-3 rounded-full bg-[#BA1A1A] text-white hover:bg-[#93000A] text-xs font-bold shadow-xs active:scale-95"
              >
                Excluir Lote
              </button>
            </div>
          </div>
        </div>
      )}

      {!isEditingRecipe ? (
        /* VISÃO CLEAN DE RECEITAS (APENAS NOMES DAS RECEITAS E AÇÕES DIRETAS) */
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Header Superior da Visão Clean */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DAC1C2]/40 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#FFF0F2] text-[#98434F] flex items-center justify-center border border-[#F58D99]/30">
                  <span className="material-symbols-outlined text-xl">menu_book</span>
                </div>
                <div>
                  <h1 className="text-lg sm:text-xl font-black text-[#22191B] tracking-tight">
                    Minhas Bateladas & Receitas
                  </h1>
                  <p className="text-xs text-[#544244]">
                    {recipes.length} {recipes.length === 1 ? 'receita cadastrada' : 'receitas cadastradas'} no catálogo
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onOpenAddRecipe();
                  setIsEditingRecipe(true);
                  setIsEditingFormulation(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#98434F] hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
                title="Cadastrar uma nova batelada ou sabor"
              >
                <span className="material-symbols-outlined text-base">add_circle</span>
                <span>+ Nova Batelada</span>
              </button>
            </div>
          </div>

          {/* Dica da Visão Clean */}
          <div className="p-3 bg-[#FFF8F8] rounded-xl border border-[#DAC1C2]/30 flex items-center gap-2.5 text-xs text-[#544244]">
            <span className="material-symbols-outlined text-[#006B5F] text-base shrink-0">info</span>
            <span>
              Visão limpa do catálogo. Clique em <strong>"Editar"</strong> em qualquer receita para abrir a <strong>tabela de composição de insumos, balanço físico-químico, dicas e precificação</strong>.
            </span>
          </div>

          {/* Filtros e Busca Rápida */}
          <div className="bg-white rounded-xl p-3 border border-[#DAC1C2]/30 shadow-2xs flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-[#877273] text-sm">search</span>
              <input
                type="text"
                value={recipeSearchTerm}
                onChange={(e) => setRecipeSearchTerm(e.target.value)}
                placeholder="Buscar receita por nome ou categoria..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-lg outline-none focus:border-[#98434F] text-[#22191B]"
              />
              {recipeSearchTerm && (
                <button
                  onClick={() => setRecipeSearchTerm('')}
                  className="absolute right-2.5 top-2 text-[#877273] hover:text-[#22191B]"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              )}
            </div>

            {/* Categorias Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5 no-scrollbar">
              {categoriesList.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setRecipeCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                    recipeCategoryFilter === cat
                      ? 'bg-[#98434F] text-white shadow-2xs'
                      : 'bg-[#FFF0F2] text-[#544244] hover:bg-[#FBEAEC]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Cards de Receitas */}
          {filteredRecipes.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-[#DAC1C2]/40 text-center space-y-3">
              <span className="material-symbols-outlined text-3xl text-[#877273]">search_off</span>
              <p className="text-sm font-bold text-[#22191B]">Nenhuma receita encontrada</p>
              <p className="text-xs text-[#544244]">Tente buscar por outro termo ou limpe os filtros.</p>
              <button
                onClick={() => {
                  setRecipeSearchTerm('');
                  setRecipeCategoryFilter('Todas');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#FFF0F2] text-[#98434F] text-xs font-bold cursor-pointer"
              >
                Limpar Filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredRecipes.map((rec) => {
                const recBalance = calculateGelatoBalance(rec.ingredients, inventoryMap);
                const recIsProduced =
                  rec.isProduced ||
                  producedRecipeIds.has(rec.id) ||
                  (batchLogs || []).some((b) => b.recipeId === rec.id);

                return (
                  <div
                    key={rec.id}
                    className="bg-white rounded-2xl p-4 border border-[#DAC1C2]/40 shadow-xs hover:shadow-md hover:border-[#98434F]/40 transition-all flex flex-col justify-between group"
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[11px] font-semibold text-[#877273] bg-[#FFF0F2] px-2 py-0.5 rounded-md truncate max-w-[170px]">
                          {rec.category || 'Artesanal'}
                        </span>
                        {recIsProduced ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#006B5F] bg-[#E6FAF7] border border-[#006B5F]/20 px-2 py-0.5 rounded-full">
                            <span className="material-symbols-outlined text-xs">check_circle</span>
                            Pronta
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#98434F] bg-[#FBEAEC] px-2 py-0.5 rounded-full">
                            <span className="material-symbols-outlined text-xs">science</span>
                            Em Formulação
                          </span>
                        )}
                      </div>

                      {/* Nome da Receita */}
                      <h3
                        onClick={() => {
                          onSelectRecipe(rec.id);
                          setIsEditingRecipe(true);
                          setIsEditingFormulation(true);
                        }}
                        className="text-base font-black text-[#22191B] group-hover:text-[#98434F] transition-colors cursor-pointer leading-snug tracking-tight"
                        title="Clique para abrir e editar a receita"
                      >
                        {rec.name}
                      </h3>

                      {/* Detalhes de volume e insumos */}
                      <div className="flex items-center gap-2 text-xs text-[#544244] mt-2 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm text-[#877273]">
                            {rec.tubCapacityLitres >= 60 ? 'valve' : 'soup_kitchen'}
                          </span>
                          {rec.tubCapacityLitres >= 60
                            ? `Tina ${rec.tubCapacityLitres}L`
                            : `Cuba ${rec.tubCapacityLitres}L (${formatGrams(recBalance.totalWeight)})`}
                        </span>
                        <span>•</span>
                        <span>{rec.ingredients.length} insumos</span>
                      </div>

                      {/* Mini resumo financeiro */}
                      <div className="mt-3 p-2.5 bg-[#FFF8F8] rounded-xl border border-[#DAC1C2]/30 grid grid-cols-2 gap-2 text-center">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-[#877273] block">Custo Batelada</span>
                          <span className="text-xs font-bold text-[#98434F] font-mono">
                            {formatBRL(recBalance.totalCost)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-[#877273] block">Porção (120g)</span>
                          <span className="text-xs font-bold text-[#22191B] font-mono">
                            {formatBRL(recBalance.portionCost120g)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Botões de Ação */}
                    <div className="pt-3.5 mt-3 border-t border-[#DAC1C2]/20 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRecipe(rec.id);
                          setIsEditingRecipe(true);
                          setIsEditingFormulation(true);
                        }}
                        className="flex-1 py-1.5 px-3 rounded-xl bg-[#98434F] hover:brightness-110 text-white text-xs font-bold shadow-2xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                        title="Abrir tabela de insumos, balanço, dicas e preço"
                      >
                        <span className="material-symbols-outlined text-sm">menu_book</span>
                        <span>Ficha Técnica</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectRecipe(rec.id);
                          handleOpenProduceModal();
                        }}
                        className="py-1.5 px-2.5 rounded-xl bg-[#006B5F] hover:bg-[#00544a] text-white text-xs font-bold shadow-2xs flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                        title="Produzir lote e baixar insumos do estoque"
                      >
                        <span className="material-symbols-outlined text-sm">precision_manufacturing</span>
                        <span className="hidden sm:inline">Produzir</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDuplicateRecipe(rec.id)}
                        className="w-8 h-8 rounded-xl bg-[#FFF0F2] hover:bg-[#FBEAEC] text-[#544244] hover:text-[#98434F] flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                        title="Duplicar Receita"
                      >
                        <span className="material-symbols-outlined text-sm">content_copy</span>
                      </button>

                      {onDeleteRecipe && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectRecipe(rec.id);
                            setShowDeleteConfirm(true);
                          }}
                          className="w-8 h-8 rounded-xl bg-[#FFF0F2] hover:bg-[#FFDAD6] text-[#BA1A1A] flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                          title="Excluir Receita"
                        >
                          <span className="material-symbols-outlined text-sm">delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* VISÃO COMPLETA DE FORMULAÇÃO & EDIÇÃO (TABELA DE INSUMOS, BALANÇO, DICAS E PREÇO) */
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Barra de Navegação Superior: Retorno à Lista Clean */}
          <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#DAC1C2]/40 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsEditingRecipe(false);
                  setIsEditingFormulation(false);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#FFF0F2] hover:bg-[#FBEAEC] text-[#98434F] border border-[#F58D99]/50 text-xs font-bold shadow-2xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                title="Voltar para a visão limpa com todas as receitas"
              >
                <span className="material-symbols-outlined text-base">arrow_back</span>
                <span>Voltar para Minhas Receitas</span>
              </button>

              <div className="h-5 w-px bg-[#DAC1C2]/40 hidden sm:block"></div>

              <div className="flex items-center gap-1.5">
                <span className="hidden md:inline-block text-xs font-semibold text-[#877273]">
                  Receita Ativa:
                </span>
                <span className="text-xs sm:text-sm font-black text-[#22191B] truncate max-w-[180px] sm:max-w-xs">
                  {currentRecipe.name}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#006B5F] bg-[#E6FAF7] border border-[#006B5F]/20 px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-2xs">
                <span className="material-symbols-outlined text-xs">sync_saved_locally</span>
                <span>Auto-Salvo</span>
              </span>
            </div>
          </div>

      {/* Recipe Selector / Sheets Tab Bar */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 bg-white p-2 rounded-xl border border-[#DAC1C2]/30 shadow-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto flex-1 py-0.5 no-scrollbar">
            {recipes.map((rec) => {
              const isSelected = rec.id === activeRecipeId;
              const recIsProduced =
                rec.isProduced ||
                producedRecipeIds.has(rec.id) ||
                (batchLogs || []).some((b) => b.recipeId === rec.id);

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
                  <span className="material-symbols-outlined text-sm">
                    {recIsProduced ? 'check_circle' : 'table_chart'}
                  </span>
                  <span className="truncate max-w-[140px] sm:max-w-[200px]">{rec.name}</span>
                  {recIsProduced && (
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-[#E6FAF7] text-[#006B5F]'
                      }`}
                    >
                      Pronta
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 border-l border-[#DAC1C2]/30 pl-2 flex-shrink-0">
            <button
              onClick={() => onDuplicateRecipe(currentRecipe.id)}
              className="h-8 px-2 rounded-lg flex items-center gap-1 text-[#544244] hover:bg-[#F5E4E7] hover:text-[#98434F] active:scale-95 transition-all text-xs font-semibold"
              title="Duplicar Batelada / Receita Atual"
            >
              <span className="material-symbols-outlined text-base">content_copy</span>
              <span className="hidden md:inline">Duplicar</span>
            </button>
            <button
              onClick={onOpenAddRecipe}
              className="h-8 px-2.5 rounded-lg bg-[#98434F] text-white hover:brightness-110 flex items-center gap-1 text-xs font-bold active:scale-95 transition-all shadow-xs"
              title="Incluir Nova Batelada / Receita"
            >
              <span className="material-symbols-outlined text-base">add</span>
              <span>+ Nova Batelada</span>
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

        {/* Recipe Production & Catalog Flags Bar (Critério do Usuário: Estoque e Catálogo) */}
        <div className="bg-[#FFF8F8] px-3 py-2 rounded-xl border border-[#DAC1C2]/40 shadow-2xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap text-xs">
            <span className="text-[11px] font-bold text-[#544244] flex items-center gap-1">
              <span className="material-symbols-outlined text-sm text-[#98434F]">tune</span>
              Flags da Batelada:
            </span>

            {/* Flag 1: Considerar no Estoque */}
            <button
              type="button"
              onClick={() => {
                const nextVal = currentRecipe.considerStock === false ? true : false;
                onUpdateRecipe({ ...currentRecipe, considerStock: nextVal });
                setSaveToast(
                  nextVal
                    ? 'Flag "Considerar no Estoque" ATIVADA: as produções darão baixa nos insumos do almoxarifado.'
                    : 'Flag "Considerar no Estoque" DESATIVADA: produção sem baixa automática no estoque.'
                );
                setTimeout(() => setSaveToast(null), 3500);
              }}
              title="Clique para alternar: Com baixa automática no estoque de insumos ou sem baixa"
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                currentRecipe.considerStock !== false
                  ? 'bg-[#E6FAF7] text-[#006B5F] border border-[#006B5F]/30 hover:bg-[#cbf7f0]'
                  : 'bg-white text-[#786E70] border border-[#DAC1C2]/60 hover:bg-gray-100'
              }`}
            >
              <span className="material-symbols-outlined text-sm">
                {currentRecipe.considerStock !== false ? 'inventory_2' : 'inventory'}
              </span>
              <span>
                Estoque: {currentRecipe.considerStock !== false ? 'Baixa Ativa' : 'Sem Baixa'}
              </span>
            </button>

            {/* Flag 2: Mostrar no Catálogo */}
            <button
              type="button"
              onClick={() => {
                const nextVal = currentRecipe.showInCatalog === false ? true : false;
                onUpdateRecipe({ ...currentRecipe, showInCatalog: nextVal });
                setSaveToast(
                  nextVal
                    ? 'Receita agora é exibida no Catálogo de Produtos!'
                    : 'Receita definida como Base Intermediária (oculta do catálogo de vendas).'
                );
                setTimeout(() => setSaveToast(null), 3500);
              }}
              title="Clique para alternar: Exibir no catálogo ou manter como base intermediária de produção"
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                currentRecipe.showInCatalog !== false
                  ? 'bg-[#FBEAEC] text-[#98434F] border border-[#F58D99]/40 hover:bg-[#fae2e5]'
                  : 'bg-[#FEF7EC] text-[#B25E00] border border-[#F7C98B]/50 hover:bg-[#fdebc8]'
              }`}
            >
              <span className="material-symbols-outlined text-sm">
                {currentRecipe.showInCatalog !== false ? 'storefront' : 'science'}
              </span>
              <span>
                {currentRecipe.showInCatalog !== false
                  ? 'Exibir no Catálogo'
                  : 'Base Intermediária (Oculta no Catálogo)'}
              </span>
            </button>
          </div>

          {/* Actions: Editar Batelada Pronta / Concluir Edição */}
          <div className="flex items-center gap-2 ml-auto">
            {isProduced && !isEditingFormulation ? (
              <button
                type="button"
                onClick={() => setIsEditingFormulation(true)}
                className="px-3 py-1.5 rounded-lg bg-[#FFF0F2] hover:bg-[#FBEAEC] text-[#98434F] border border-[#F58D99]/60 text-xs font-bold shadow-2xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                title="Abrir grade de formulação e liberar edição de pesos e insumos"
              >
                <span className="material-symbols-outlined text-base">edit_document</span>
                <span>Editar Batelada Pronta</span>
              </button>
            ) : isEditingFormulation ? (
              <button
                type="button"
                onClick={() => setIsEditingFormulation(false)}
                className="px-3.5 py-1.5 rounded-lg bg-[#006B5F] hover:bg-[#00544a] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                title="Concluir modo de edição e proteger a receita"
              >
                <span className="material-symbols-outlined text-base">done_all</span>
                <span>Concluir Edição</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* View mode toggle & Spreadsheet Toolbar (exibido apenas ao formular nova ou editar batelada) */}
        {showFormulationGrid && (
          <>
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
                  className={`px-2 py-0.5 text-[11px] sm:text-xs font-bold rounded transition-colors ${
                    selectedScale === '5L'
                      ? 'bg-[#98434F] text-white shadow-2xs'
                      : 'bg-white border border-[#DAC1C2]/30 text-[#544244] hover:bg-[#FBEAEC]'
                  }`}
                  title="Escalar para Cuba 5L padrão (4.500g)"
                >
                  5L
                </button>
                <button
                  onClick={() => handleScaleBatch('10L')}
                  className={`px-2 py-0.5 text-[11px] sm:text-xs font-bold rounded transition-colors ${
                    selectedScale === '10L'
                      ? 'bg-[#98434F] text-white shadow-2xs'
                      : 'bg-white border border-[#DAC1C2]/30 text-[#544244] hover:bg-[#FBEAEC]'
                  }`}
                  title="Escalar para Cuba 10L / Produção Dobrada (9.000g)"
                >
                  10L
                </button>
                <button
                  onClick={() => handleScaleBatch('60L')}
                  className={`px-2.5 py-0.5 text-[11px] sm:text-xs font-bold rounded flex items-center gap-1 transition-colors ${
                    selectedScale === '60L'
                      ? 'bg-[#98434F] text-white shadow-2xs ring-1 ring-[#98434F]'
                      : 'bg-[#FFF0F2] border border-[#F58D99]/60 text-[#98434F] hover:bg-[#98434F] hover:text-white'
                  }`}
                  title="Escalar para Tina de Maturação / Batelada de 60 Litros (54.000g)"
                >
                  <span className="material-symbols-outlined text-[13px]">valve</span>
                  60L (Tina)
                </button>
                <button
                  onClick={() => setShowCustomModal(true)}
                  className={`px-2 py-0.5 text-[11px] sm:text-xs font-semibold rounded transition-colors ${
                    selectedScale === 'custom'
                      ? 'bg-[#98434F] text-white shadow-2xs'
                      : 'bg-white border border-[#DAC1C2]/30 text-[#544244] hover:bg-[#FBEAEC]'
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
          </>
        )}
      </div>

      {/* DESKTOP 2-COLUMN WORKSPACE: LEFT = SPREADSHEET/CARD, RIGHT = BALANCE & PRICING */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {!showFormulationGrid ? (
            /* VISUALIZAÇÃO EXECUTIVA DE BATELADA PRONTA (Grade de Formulação Oculta por Padrão) */
            <div className="space-y-4">
              {/* Header Card de Batelada Já Produzida */}
              <div className="bg-white rounded-xl p-5 border border-[#DAC1C2]/40 shadow-xs relative overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#E6FAF7] text-[#006B5F] border border-[#006B5F]/20">
                        <span className="material-symbols-outlined text-sm">check_circle</span>
                        Batelada Já Produzida
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F5E4E7] text-[#98434F]">
                        {currentRecipe.category || 'Gelato Artesanal'}
                      </span>
                      {currentRecipe.tubCapacityLitres >= 60 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#98434F] text-white">
                          <span className="material-symbols-outlined text-xs">valve</span>
                          Tina Industrial 60L
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FBEAEC] text-[#98434F]">
                          Cuba {currentRecipe.tubCapacityLitres}L
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-[#22191B] tracking-tight mt-1">
                      {currentRecipe.name}
                    </h2>
                    <p className="text-xs text-[#544244]">
                      Receita executada e lote arquivado com rastreabilidade de insumos no estoque.
                    </p>
                  </div>

                  {/* Status Indicator */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#006B5F] bg-[#E6FAF7] border border-[#006B5F]/20 px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 shadow-2xs">
                      <span className="material-symbols-outlined text-sm">inventory</span>
                      <span>Disponível em Cuba</span>
                    </span>
                  </div>
                </div>

                {/* Lote & Produção Metadata Strip */}
                <div className="mt-4 p-3.5 bg-[#FFF8F8] rounded-xl border border-[#DAC1C2]/30 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#E6FAF7] flex items-center justify-center text-[#006B5F] shrink-0">
                      <span className="material-symbols-outlined text-base">tag</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-[#877273] block">Lote Produzido</span>
                      <span className="text-xs font-bold text-[#22191B] font-mono">
                        {latestBatchLog?.lotNumber || currentRecipe.lastProducedLot || 'LOT-2026-0312-01'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FBEAEC] flex items-center justify-center text-[#98434F] shrink-0">
                      <span className="material-symbols-outlined text-base">event</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-[#877273] block">Data da Produção</span>
                      <span className="text-xs font-bold text-[#22191B]">
                        {latestBatchLog?.date || currentRecipe.lastProducedAt || 'Hoje'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FEF7EC] flex items-center justify-center text-[#B25E00] shrink-0">
                      <span className="material-symbols-outlined text-base">inventory_2</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-[#877273] block">Baixa de Estoque</span>
                      <span className="text-xs font-bold text-[#22191B]">
                        {currentRecipe.considerStock !== false ? '✓ Insumos Baixados' : 'Sem Baixa'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bento Indicadores de Produção */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
                  <div className="p-3 bg-white rounded-xl border border-[#DAC1C2]/30 shadow-2xs">
                    <p className="text-[11px] text-[#544244]">Volume Produzido</p>
                    <p className="text-base font-bold text-[#22191B] mt-0.5 font-mono">
                      {formatGrams(balance.totalWeight)}
                    </p>
                    <p className="text-[10px] text-[#877273] mt-0.5">
                      {currentRecipe.tubCapacityLitres >= 60
                        ? '~12 cubas (5L)'
                        : `1 cuba (${currentRecipe.tubCapacityLitres}L)`}
                    </p>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-[#DAC1C2]/30 shadow-2xs">
                    <p className="text-[11px] text-[#544244]">Custo da Batelada</p>
                    <p className="text-base font-bold text-[#98434F] mt-0.5 font-mono">
                      {formatBRL(balance.totalCost)}
                    </p>
                    <p className="text-[10px] text-[#877273] mt-0.5">Custo real de insumos</p>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-[#DAC1C2]/30 shadow-2xs">
                    <p className="text-[11px] text-[#544244]">Custo por Grama</p>
                    <p className="text-base font-bold text-[#22191B] mt-0.5 font-mono">
                      R$ {balance.costPerGram.toFixed(4).replace('.', ',')}
                    </p>
                    <p className="text-[10px] text-[#877273] mt-0.5">por grama de calda</p>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-[#DAC1C2]/30 shadow-2xs">
                    <p className="text-[11px] text-[#544244]">Porção (120g)</p>
                    <p className="text-base font-bold text-[#006B5F] mt-0.5 font-mono">
                      {formatBRL(balance.portionCost120g)}
                    </p>
                    <p className="text-[10px] text-[#877273] mt-0.5">Custo no copinho</p>
                  </div>
                </div>
              </div>

              {/* Insumos Utilizados nesta Batelada (Tabela Limpa Read-Only) */}
              <div className="bg-white rounded-xl border border-[#DAC1C2]/30 shadow-xs overflow-hidden">
                <div className="p-3.5 bg-[#FFF8F8] border-b border-[#DAC1C2]/30 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#006B5F] text-lg">receipt_long</span>
                    <div>
                      <h3 className="text-xs font-bold text-[#22191B]">
                        Composição de Insumos da Batelada
                      </h3>
                      <p className="text-[11px] text-[#544244]">
                        {currentRecipe.ingredients.length} insumos consumidos na fabricação
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingFormulation(true)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#DAC1C2]/60 hover:bg-[#FBEAEC] text-[#98434F] text-xs font-bold shadow-2xs flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">edit</span>
                    <span>Editar Formulação</span>
                  </button>
                </div>

                <div className="overflow-x-auto no-scrollbar">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FFF0F2] border-b border-[#DAC1C2]/30 text-[11px] font-bold text-[#544244] uppercase tracking-wider">
                        <th className="py-2.5 px-3 text-center w-8">#</th>
                        <th className="py-2.5 px-3">Insumo</th>
                        <th className="py-2.5 px-3 text-right">Peso Consumido</th>
                        <th className="py-2.5 px-3 text-right">% na Calda</th>
                        <th className="py-2.5 px-3 text-right">Custo Unitário</th>
                        <th className="py-2.5 px-3 text-right font-bold">Custo Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DAC1C2]/20">
                      {currentRecipe.ingredients.map((ing, idx) => {
                        const pct = balance.totalWeight > 0 ? (ing.weightGrams / balance.totalWeight) * 100 : 0;
                        const lineCost = ing.weightGrams * (ing.costPerGram || 0);
                        return (
                          <tr key={`${ing.ingredientId}-${idx}`} className="hover:bg-[#FFF8F8] transition-colors">
                            <td className="py-2 px-3 text-center text-[#877273] font-mono text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3 font-semibold text-[#22191B]">
                              <div className="flex items-center gap-1.5">
                                <span>{ing.name}</span>
                                {ing.isSpecialty && (
                                  <span className="text-[9px] bg-[#98434F] text-white px-1.5 py-0.2 rounded font-bold uppercase">
                                    {ing.specialtyTag || 'PREMIUM'}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#22191B]">
                              {formatGrams(ing.weightGrams)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-[#544244]">
                              {pct.toFixed(1).replace('.', ',')}%
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-[#544244]">
                              {formatBRL((ing.costPerGram || 0) * 1000)}/kg
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#98434F]">
                              {formatBRL(lineCost)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#FFF8F8] border-t-2 border-[#DAC1C2]/40 font-bold text-xs text-[#22191B]">
                        <td colSpan={2} className="py-2.5 px-3 uppercase text-[11px]">
                          Total da Batelada
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-sm text-[#98434F]">
                          {formatGrams(balance.totalWeight)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">100%</td>
                        <td className="py-2.5 px-3 text-right font-mono text-[11px] text-[#544244]">
                          R$ {balance.costPerGram.toFixed(4).replace('.', ',')}/g
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-sm text-[#98434F]">
                          {formatBRL(balance.totalCost)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Rastreabilidade e Dicas */}
              <div className="p-4 bg-[#FFF8F8] rounded-xl border border-[#DAC1C2]/30 flex items-start gap-3 shadow-xs">
                <span className="material-symbols-outlined text-[#006B5F] text-xl shrink-0 mt-0.5">
                  verified
                </span>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-[#22191B]">Rastreabilidade & Produção Segura</h4>
                  <p className="text-xs text-[#544244] leading-relaxed">
                    A grade de formulação e células de edição ficam ocultas para proteger o registro desta batelada pronta.
                    Para alterar componentes ou recalcular pesos, clique em <strong>"Editar Batelada Pronta"</strong> ou inicie <strong>"+ Nova Batelada"</strong>.
                  </p>
                  {currentRecipe.maturationInstructions && (
                    <p className="text-[11px] text-[#544244] pt-1">
                      <strong>Maturação:</strong> {currentRecipe.maturationInstructions}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              {isEditingFormulation && (
                <div className="p-3.5 bg-[#FFF0F2] border-2 border-[#F58D99] rounded-xl flex flex-wrap items-center justify-between gap-3 shadow-xs animate-in fade-in">
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-[#98434F] text-2xl">edit_note</span>
                    <div>
                      <h4 className="text-xs font-bold text-[#22191B]">
                        Modo de Edição da Batelada Pronta
                      </h4>
                      <p className="text-[11px] text-[#544244]">
                        Altere insumos, substitua componentes ou ajuste pesos na grade abaixo. Ao finalizar, clique em Concluir Edição.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsEditingFormulation(false)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#006B5F] hover:bg-[#00544a] text-white text-xs font-bold shadow-2xs flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm">done_all</span>
                      <span>Concluir Edição</span>
                    </button>
                  </div>
                </div>
              )}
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
                          <select
                            value={row.ingredientId}
                            onChange={(e) => handleSwapIngredient(idx, e.target.value)}
                            className="w-full text-xs font-semibold text-[#22191B] bg-transparent hover:bg-white focus:bg-white rounded border border-transparent hover:border-[#DAC1C2]/60 focus:border-[#98434F] py-1 px-1.5 outline-none transition-all cursor-pointer truncate"
                            title={`Insumo: ${row.name} - Clique para alterar para outro insumo cadastrado`}
                          >
                            {categorizedIngredients.map((grp) => (
                              <optgroup key={grp.rawCategory} label={grp.category}>
                                {grp.items.map((ing) => {
                                  const costKg = (ing.costPerGram || 0) * 1000;
                                  const stockG = ing.stockGrams ?? 0;
                                  return (
                                    <option key={ing.id} value={ing.id}>
                                      {ing.name} ({formatBRL(costKg)}/kg - Estoque: {formatGrams(stockG)})
                                    </option>
                                  );
                                })}
                              </optgroup>
                            ))}
                          </select>
                          {row.isSpecialty && (
                            <span className="text-[9px] bg-[#98434F] text-white px-1 rounded font-bold uppercase shrink-0">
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

          {/* Intelligent Row Insertion Bar with Ingredient Picker */}
          <div className="p-2.5 bg-[#FFF8F8] border-t border-dashed border-[#DAC1C2]/40 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
              {/* Dropdown com todos os insumos cadastrados */}
              <div className="relative flex-1 min-w-[190px]">
                <select
                  value={inlineSelectedIngId}
                  onChange={(e) => setInlineSelectedIngId(e.target.value)}
                  className="w-full text-xs font-semibold text-[#22191B] bg-white rounded-lg border border-[#DAC1C2]/60 hover:border-[#98434F] focus:border-[#98434F] py-1.5 pl-2 pr-7 outline-none shadow-2xs transition-all cursor-pointer truncate"
                  title="Selecione o insumo desejado para incluir na batelada"
                >
                  {categorizedIngredients.map((grp) => (
                    <optgroup key={grp.rawCategory} label={grp.category}>
                      {grp.items.map((ing) => {
                        const inRecipe = currentRecipe.ingredients.some((r) => r.ingredientId === ing.id);
                        const costKg = (ing.costPerGram || 0) * 1000;
                        const stockG = ing.stockGrams ?? 0;
                        return (
                          <option key={ing.id} value={ing.id}>
                            {inRecipe ? '✓ ' : ''}{ing.name} ({formatBRL(costKg)}/kg | {formatGrams(stockG)})
                          </option>
                        );
                      })}
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* Input de Gramas */}
              <div className="flex items-center gap-1 w-28 shrink-0">
                <input
                  type="number"
                  min="1"
                  step="10"
                  value={inlineWeightInput}
                  onChange={(e) => setInlineWeightInput(e.target.value)}
                  placeholder="Gramas"
                  className="w-full text-right font-mono text-xs font-bold text-[#22191B] bg-white rounded-lg border border-[#DAC1C2]/60 hover:border-[#98434F] focus:border-[#98434F] py-1.5 px-2 outline-none shadow-2xs transition-all"
                  title="Peso inicial do insumo em gramas"
                />
                <span className="text-xs font-bold text-[#877273]">g</span>
              </div>

              {/* Botão de Inserir Insumo Específico */}
              <button
                type="button"
                onClick={() => {
                  const targetId = inlineSelectedIngId || allIngredients[0]?.id;
                  if (!targetId) return;
                  const g = parseFloat(inlineWeightInput) || 200;
                  handleAddSpecificIngredient(targetId, g);
                }}
                className="py-1.5 px-3.5 rounded-lg bg-[#98434F] text-white hover:brightness-110 active:scale-95 text-xs font-bold flex items-center gap-1 shadow-2xs transition-all cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-sm">add</span>
                <span>+ Inserir Linha</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Botão para abrir o Modal Completo de Busca e Filtros */}
              <button
                type="button"
                onClick={() => {
                  if (inlineSelectedIngId) setSelectedIngredientIdToAdd(inlineSelectedIngId);
                  setIsSelectIngredientModalOpen(true);
                }}
                className="py-1.5 px-3 rounded-lg border border-[#F58D99] bg-[#FFF0F2] text-[#98434F] hover:bg-[#F5E4E7] text-xs font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer shadow-2xs"
                title="Abrir catálogo completo com busca, filtros por categoria e estoque detalhado"
              >
                <span className="material-symbols-outlined text-sm">search</span>
                <span>Explorar Todos</span>
              </button>

              {/* Botão de Duplicar Linha */}
              <button
                type="button"
                onClick={handleDuplicateRow}
                className="py-1.5 px-2.5 rounded-lg bg-white text-[#544244] hover:text-[#98434F] text-xs font-semibold flex items-center gap-1 border border-[#DAC1C2]/30 active:scale-95 transition-all shadow-2xs"
                title="Duplicar a última linha da formulação"
              >
                <span className="material-symbols-outlined text-xs">control_point_duplicate</span>
                <span>Duplicar</span>
              </button>
            </div>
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
              <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/20">
                <span className="text-[10px] text-[#544244] block font-medium">Soma Peso</span>
                <span className="text-xs font-bold text-[#22191B] font-mono block">
                  {formatGrams(balance.totalWeight)}
                </span>
              </div>
              <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/20">
                <span className="text-[10px] text-[#544244] block font-medium">Custo Batelada</span>
                <span className="text-xs font-bold text-[#98434F] font-mono block">
                  {formatBRL(balance.totalCost)}
                </span>
              </div>
              <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/20">
                <span className="text-[10px] text-[#544244] block font-medium">Custo Médio/g</span>
                <span className="text-xs font-bold text-[#22191B] font-mono block">
                  R$ {balance.costPerGram.toFixed(4).replace('.', ',')}
                </span>
              </div>
              <div className="p-2 bg-[#FFF8F8] rounded-lg border border-[#DAC1C2]/20">
                <span className="text-[10px] text-[#544244] block font-medium">Porção (120g)</span>
                <span className="text-xs font-bold text-[#006B5F] font-mono block">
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
                      {currentRecipe.tubCapacityLitres >= 60
                        ? `(Tina / Pasteurizador de ${currentRecipe.tubCapacityLitres}L • ~${Math.round(balance.totalWeight / 4500)} cubas padrão de 5L)`
                        : currentRecipe.tubCapacityLitres >= 10
                        ? `(Cuba 10L • Equivale a 2 cubas de 5L)`
                        : `(Equivale a 1 cuba de ${currentRecipe.tubCapacityLitres}L)`}
                    </span>
                  </p>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                currentRecipe.tubCapacityLitres >= 60
                  ? 'bg-[#98434F] text-white shadow-2xs'
                  : 'bg-[#E6FAF7] text-[#006B5F]'
              }`}>
                {currentRecipe.tubCapacityLitres >= 60
                  ? `Tina ${currentRecipe.tubCapacityLitres}L (12 cubas)`
                  : `Cuba ${currentRecipe.tubCapacityLitres}L`}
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
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsSelectIngredientModalOpen(true)}
                  className="py-1 px-2.5 rounded-full bg-[#98434F] text-white hover:brightness-110 active:scale-95 text-xs font-bold flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                  title="Inserir insumo cadastrado na receita"
                >
                  <span className="material-symbols-outlined text-xs">add</span>
                  <span>+ Inserir Insumo</span>
                </button>
                <span className="text-xs font-bold text-[#98434F] bg-[#F58D99]/20 px-2.5 py-1 rounded-full font-mono">
                  Total: {formatGrams(balance.totalWeight)}
                </span>
              </div>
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
            </>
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

      {/* SAVE, EXPORT & PRODUCE ACTION BUTTONS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
        <button
          onClick={handleExport}
          type="button"
          className="h-12 bg-white border border-[#DAC1C2]/40 text-[#22191B] text-xs font-bold rounded-full flex items-center justify-center gap-1.5 active:scale-98 hover:bg-[#FBEAEC] transition-all shadow-xs cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg">file_download</span>
          Exportar Excel
        </button>
        <button
          onClick={handleSaveRecipe}
          type="button"
          className="h-12 bg-[#FFF0F2] border border-[#F58D99]/60 text-[#712532] text-xs font-bold rounded-full flex items-center justify-center gap-1.5 active:scale-98 hover:bg-[#FBEAEC] transition-all shadow-xs cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg">save</span>
          Salvar Formulação
        </button>
        <button
          onClick={handleOpenProduceModal}
          type="button"
          className="h-12 bg-[#006B5F] text-white text-xs font-bold rounded-full shadow-[0_8px_20px_-4px_rgba(0,107,95,0.35)] flex items-center justify-center gap-1.5 active:scale-98 hover:brightness-110 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg">precision_manufacturing</span>
          Produzir & Baixar Estoque
        </button>
      </div>
        </div>
      </div>
    </div>
  )}

      {/* ======================================================== */}
      {/* LOTES RECENTES PRODUZIDOS (ÚLTIMAS CALDAS PASTEURIZADAS E BATIDAS) */}
      {/* ======================================================== */}
      <section className="space-y-3 pt-6 border-t border-[#DAC1C2]/30 mt-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E6FAF7] text-[#006B5F] flex items-center justify-center border border-[#006B5F]/20">
              <span className="material-symbols-outlined text-xl">history</span>
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#22191B]">Lotes Recentes Produzidos</h3>
              <p className="text-xs text-[#544244]">Últimas caldas pasteurizadas e batidas</p>
            </div>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#FFF0F2] text-[#98434F] self-start sm:self-auto border border-[#F58D99]/30">
            {batchLogs.length} {batchLogs.length === 1 ? 'lote registrado' : 'lotes registrados'}
          </span>
        </div>

        {batchLogs.length === 0 ? (
          <div className="bg-white rounded-xl p-6 border border-[#DAC1C2]/30 text-center space-y-3 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-[#FFF0F2] text-[#98434F] flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-2xl">soup_kitchen</span>
            </div>
            <div>
              <p className="text-sm font-bold text-[#22191B]">Nenhum lote recente de produção registrado</p>
              <p className="text-xs text-[#544244] mt-0.5">
                Produza caldas artesanais e bateladas para registrar lotes na câmara fria.
              </p>
            </div>
            <button
              onClick={handleOpenProduceModal}
              className="px-4 py-2 rounded-full bg-[#006B5F] hover:bg-[#00544a] text-white text-xs font-bold shadow-xs inline-flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">precision_manufacturing</span>
              <span>+ Produzir Batelada Agora</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {batchLogs.map((log) => {
              const isEditing = editingBatchId === log.id;
              return (
                <div
                  key={log.id}
                  className="bg-white rounded-xl p-3.5 border border-[#DAC1C2]/30 shadow-xs hover:border-[#F58D99] transition-all space-y-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#FBEAEC] flex items-center justify-center text-[#98434F] flex-shrink-0">
                        <span className="material-symbols-outlined text-xl">soup_kitchen</span>
                      </div>

                      <div className="flex-1 min-w-0">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingBatchName}
                              onChange={(e) => setEditingBatchName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveBatchName(log);
                                if (e.key === 'Escape') setEditingBatchId(null);
                              }}
                              autoFocus
                              className="px-2 py-0.5 text-xs font-bold bg-[#FFF8F8] border border-[#98434F] rounded outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveBatchName(log)}
                              className="w-6 h-6 rounded bg-[#006B5F] text-white flex items-center justify-center text-xs"
                            >
                              <span className="material-symbols-outlined text-xs">check</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBatchId(null)}
                              className="w-6 h-6 rounded bg-gray-200 text-[#544244] flex items-center justify-center text-xs"
                            >
                              <span className="material-symbols-outlined text-xs">close</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-sm font-bold text-[#22191B] truncate">
                              {log.recipeName}
                            </h4>
                            <button
                              type="button"
                              onClick={() => handleStartEditBatch(log)}
                              title="Editar Nome do Lote"
                              className="w-5 h-5 rounded hover:bg-[#FBEAEC] text-[#544244] hover:text-[#98434F] flex items-center justify-center transition-colors"
                            >
                              <span className="material-symbols-outlined text-xs">edit</span>
                            </button>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="inline-flex items-center px-2 py-0.2 rounded-full text-[10px] font-mono font-bold bg-[#FBEAEC] text-[#98434F]">
                            Lote {log.lotNumber}
                          </span>
                          <span className="text-[10px] text-[#877273]">
                            {log.date}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span className="text-sm font-bold text-[#22191B] font-mono block">
                        {formatBRL(log.totalCost)}
                      </span>
                      <p className="text-[10px] text-[#544244]">Custo total</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#DAC1C2]/20 flex items-center justify-between text-xs text-[#544244]">
                    <span className="flex items-center gap-1 font-medium text-[#22191B]">
                      <span className="material-symbols-outlined text-sm text-[#006B5F]">scale</span>
                      {log.producedWeightGrams.toLocaleString('pt-BR')}g
                      <span className="text-[#877273] font-normal hidden sm:inline">
                        ({log.panettaTubCount || 1} {log.panettaTubCount === 1 ? 'cuba' : 'cubas'})
                      </span>
                    </span>

                    <div className="flex items-center gap-2">
                      <span className="bg-[#F5E4E7] px-2 py-0.5 rounded text-[11px] font-mono text-[#22191B]">
                        {formatBRL(log.costPerGram)} / g
                      </span>
                      <button
                        type="button"
                        onClick={() => setBatchToDelete(log)}
                        title="Excluir Lote"
                        className="w-7 h-7 rounded hover:bg-[#FFDAD6] text-[#544244] hover:text-[#BA1A1A] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Custom Scale Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-4 max-w-xs w-full border border-[#DAC1C2]/40 shadow-xl space-y-3">
            <h4 className="font-bold text-sm text-[#22191B]">Escalar Batelada Personalizada</h4>
            <p className="text-xs text-[#544244]">
              Digite o peso final total da calda desejada ou clique em um atalho:
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setCustomScaleInput('4500')}
                className="px-2 py-1 rounded bg-[#FBEAEC] hover:bg-[#98434F] hover:text-white text-[#98434F] text-[10px] font-bold transition-colors"
              >
                5L (4,5kg)
              </button>
              <button
                type="button"
                onClick={() => setCustomScaleInput('9000')}
                className="px-2 py-1 rounded bg-[#FBEAEC] hover:bg-[#98434F] hover:text-white text-[#98434F] text-[10px] font-bold transition-colors"
              >
                10L (9kg)
              </button>
              <button
                type="button"
                onClick={() => setCustomScaleInput('54000')}
                className="px-2 py-1 rounded bg-[#FFF0F2] border border-[#F58D99] text-[#98434F] hover:bg-[#98434F] hover:text-white text-[10px] font-bold transition-colors"
                title="Batelada para Tina de Maturação / Pasteurizador de 60L"
              >
                60L Tina (54kg)
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={customScaleInput}
                onChange={(e) => setCustomScaleInput(e.target.value)}
                className="w-full h-10 px-3 border border-[#DAC1C2] rounded-lg font-mono text-sm focus:ring-1 focus:ring-[#98434F] outline-none"
                placeholder="4500"
              />
              <span className="text-xs font-bold text-[#544244]">gramas</span>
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

      {/* Modal: Selecionar Insumo Específico Cadastrado para a Batelada */}
      {isSelectIngredientModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-[#DAC1C2]/40 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-gradient-to-r from-[#FFF8F8] to-[#FFF0F2]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#98434F] text-white flex items-center justify-center shadow-xs shrink-0">
                  <span className="material-symbols-outlined text-xl">playlist_add</span>
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#22191B] flex items-center gap-2">
                    Inserir Insumo na Batelada
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#98434F]/10 text-[#98434F]">
                      {allIngredients.length} cadastrados
                    </span>
                  </h3>
                  <p className="text-xs text-[#544244]">
                    Escolha qualquer matéria-prima do almoxarifado para compor a receita com peso exato.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSelectIngredientModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-black/5 text-[#877273] hover:text-[#22191B] flex items-center justify-center transition-colors"
                title="Fechar"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            {/* Configuração de Quantidade / Gramas Iniciais */}
            <div className="p-3 sm:p-4 bg-[#FFF8F8] border-b border-[#DAC1C2]/20 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#98434F] text-lg">scale</span>
                <label className="text-xs font-bold text-[#22191B]">
                  Quantidade a adicionar nesta batelada:
                </label>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 w-32">
                  <input
                    type="number"
                    min="1"
                    step="10"
                    value={weightToAddInput}
                    onChange={(e) => setWeightToAddInput(e.target.value)}
                    className="w-full text-right font-mono text-sm font-bold text-[#22191B] bg-white rounded-lg border border-[#DAC1C2]/60 hover:border-[#98434F] focus:border-[#98434F] px-2.5 py-1 outline-none shadow-2xs"
                  />
                  <span className="text-xs font-bold text-[#877273]">g</span>
                </div>
                {/* Atalhos de peso */}
                <div className="hidden sm:flex items-center gap-1">
                  {[50, 100, 200, 500, 1000].map((quickGrams) => (
                    <button
                      key={quickGrams}
                      type="button"
                      onClick={() => setWeightToAddInput(String(quickGrams))}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold border transition-colors ${
                        weightToAddInput === String(quickGrams)
                          ? 'bg-[#98434F] text-white border-[#98434F]'
                          : 'bg-white text-[#544244] border-[#DAC1C2]/40 hover:bg-[#FFF0F2]'
                      }`}
                    >
                      {quickGrams >= 1000 ? `${quickGrams / 1000}kg` : `${quickGrams}g`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Barra de Busca e Filtros de Categoria */}
            <div className="p-3 sm:p-4 border-b border-[#DAC1C2]/20 space-y-3 bg-white">
              {/* Campo de Busca Textual */}
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#877273] text-lg">
                  search
                </span>
                <input
                  type="text"
                  value={modalSearchTerm}
                  onChange={(e) => setModalSearchTerm(e.target.value)}
                  placeholder="Pesquisar insumo por nome, sabor ou fornecedor..."
                  className="w-full pl-9 pr-8 py-2 text-xs font-medium text-[#22191B] bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-xl focus:border-[#98434F] focus:bg-white outline-none transition-all placeholder:text-[#877273]"
                  autoFocus
                />
                {modalSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setModalSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#877273] hover:text-[#22191B]"
                  >
                    <span className="material-symbols-outlined text-sm">cancel</span>
                  </button>
                )}
              </div>

              {/* Categorias em Pílulas */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
                {[
                  { id: 'Todos', label: `Todos (${allIngredients.length})` },
                  { id: 'Laticínios', label: '🥛 Laticínios' },
                  { id: 'Açúcares/Bases', label: '🍬 Açúcares & Bases' },
                  { id: 'Pastas & Sabores', label: '🥜 Pastas & Sabores' },
                  { id: 'Frutas', label: '🍓 Frutas' },
                  { id: 'Água', label: '💧 Água' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setModalCategoryFilter(cat.id)}
                    className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition-all text-xs cursor-pointer ${
                      modalCategoryFilter === cat.id
                        ? 'bg-[#98434F] text-white shadow-2xs'
                        : 'bg-[#FFF0F2] text-[#544244] hover:bg-[#F5E4E7]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Lista dos Insumos Disponíveis */}
            <div className="p-3 sm:p-4 overflow-y-auto flex-1 divide-y divide-[#DAC1C2]/20 space-y-1">
              {filteredModalIngredients.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#FFF0F2] text-[#98434F] flex items-center justify-center mx-auto">
                    <span className="material-symbols-outlined text-2xl">search_off</span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#22191B]">Nenhum insumo encontrado</p>
                    <p className="text-xs text-[#544244] max-w-xs mx-auto mt-1">
                      {modalSearchTerm
                        ? `Não encontramos insumos correspondentes a "${modalSearchTerm}".`
                        : 'Nenhum insumo cadastrado nesta categoria.'}
                    </p>
                  </div>
                  {onOpenAddIngredient && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsSelectIngredientModalOpen(false);
                        onOpenAddIngredient();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#98434F] text-white text-xs font-bold hover:brightness-110 shadow-xs"
                    >
                      <span className="material-symbols-outlined text-sm">add_box</span>
                      Cadastrar Novo Insumo
                    </button>
                  )}
                </div>
              ) : (
                filteredModalIngredients.map((ing) => {
                  const isSelected = selectedIngredientIdToAdd === ing.id;
                  const alreadyInRecipe = currentRecipe.ingredients.find(
                    (r) => r.ingredientId === ing.id
                  );
                  const costKg = (ing.costPerGram || 0) * 1000;
                  const stockG = ing.stockGrams ?? 0;
                  const isLowStock = stockG <= 500;
                  const isOutOfStock = stockG <= 0;

                  return (
                    <div
                      key={ing.id}
                      onClick={() => setSelectedIngredientIdToAdd(ing.id)}
                      onDoubleClick={() => {
                        const g = parseFloat(weightToAddInput) || 200;
                        handleAddSpecificIngredient(ing.id, g);
                        setIsSelectIngredientModalOpen(false);
                      }}
                      className={`p-3 rounded-xl transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border ${
                        isSelected
                          ? 'bg-[#FFF0F2] border-[#98434F] ring-2 ring-[#98434F]/20 shadow-xs'
                          : 'bg-white hover:bg-[#FFF8F8] border-transparent hover:border-[#DAC1C2]/30'
                      }`}
                    >
                      {/* Lado Esquerdo: Identificação e Dados */}
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            isSelected
                              ? 'bg-[#98434F] text-white'
                              : 'border-2 border-[#DAC1C2] bg-white'
                          }`}
                        >
                          {isSelected && (
                            <span className="material-symbols-outlined text-xs">check</span>
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-xs sm:text-sm text-[#22191B]">
                              {ing.name}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#DAC1C2]/30 text-[#544244] font-semibold">
                              {ing.category}
                            </span>
                            {alreadyInRecipe && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E6FAF7] text-[#006B5F] font-bold">
                                Já na receita ({formatGrams(alreadyInRecipe.weightGrams)})
                              </span>
                            )}
                          </div>

                          {/* Parâmetros técnicos do insumo (PAC/POD, Gordura, Açúcar, Cálcio) */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#544244] mt-1 font-mono">
                            {((ing.totalFatPercentage !== undefined && ing.totalFatPercentage > 0) || (ing.fatPercentage !== undefined && ing.fatPercentage > 0)) && (
                              <span>Gord: <strong>{ing.totalFatPercentage ?? ing.fatPercentage}%</strong></span>
                            )}
                            {ing.sugarsPercentage !== undefined && ing.sugarsPercentage > 0 && (
                              <span>Açúcar: <strong>{ing.sugarsPercentage}%</strong></span>
                            )}
                            {ing.pacFactor !== undefined && ing.pacFactor > 0 && (
                              <span>PAC: <strong>{ing.pacFactor}</strong></span>
                            )}
                            {ing.podFactor !== undefined && ing.podFactor > 0 && (
                              <span>POD: <strong>{ing.podFactor}</strong></span>
                            )}
                            {ing.calciumMg !== undefined && ing.calciumMg > 0 && (
                              <span className="text-[#006B5F]">Ca: <strong>{ing.calciumMg}mg</strong></span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Lado Direito: Custo e Estoque */}
                      <div className="flex items-center justify-between sm:justify-end gap-3 text-right pl-9 sm:pl-0">
                        <div>
                          <p className="text-xs font-bold font-mono text-[#98434F]">
                            {formatBRL(costKg)} / kg
                          </p>
                          <p
                            className={`text-[11px] font-semibold ${
                              isOutOfStock
                                ? 'text-[#BA1A1A]'
                                : isLowStock
                                ? 'text-[#B88700]'
                                : 'text-[#877273]'
                            }`}
                          >
                            Estoque: {formatGrams(stockG)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const g = parseFloat(weightToAddInput) || 200;
                            handleAddSpecificIngredient(ing.id, g);
                            setIsSelectIngredientModalOpen(false);
                          }}
                          className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all shrink-0 ${
                            isSelected
                              ? 'bg-[#98434F] text-white hover:brightness-110 shadow-xs'
                              : 'bg-[#FFF0F2] text-[#98434F] hover:bg-[#F5E4E7]'
                          }`}
                        >
                          + Adicionar
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 sm:p-4 bg-[#FFF8F8] border-t border-[#DAC1C2]/30 flex flex-wrap items-center justify-between gap-2.5">
              <div>
                {onOpenAddIngredient && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsSelectIngredientModalOpen(false);
                      onOpenAddIngredient();
                    }}
                    className="text-xs font-bold text-[#98434F] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">add_circle</span>
                    Cadastrar novo insumo no almoxarifado
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsSelectIngredientModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DAC1C2]/60 text-[#544244] hover:bg-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!selectedIngredientIdToAdd}
                  onClick={() => {
                    if (!selectedIngredientIdToAdd) return;
                    const g = parseFloat(weightToAddInput) || 200;
                    handleAddSpecificIngredient(selectedIngredientIdToAdd, g);
                    setIsSelectIngredientModalOpen(false);
                  }}
                  className="px-5 py-2 rounded-xl bg-[#98434F] text-white hover:brightness-110 active:scale-95 disabled:opacity-50 disabled:pointer-events-none text-xs font-bold shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">playlist_add</span>
                  <span>Inserir na Batelada ({weightToAddInput}g)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Produção da Batelada & Baixa no Estoque (Critério do Usuário) */}
      {isProduceModalOpen && (() => {
        const produceWeightNum = parseFloat(produceWeightInput) || currentRecipe.targetBatchWeightGrams || 4500;
        const produceBaseWeight =
          currentRecipe.targetBatchWeightGrams ||
          currentRecipe.ingredients.reduce((a, b) => a + b.weightGrams, 0) ||
          1;
        const produceScale = produceWeightNum / produceBaseWeight;
        const estimatedBatchCost = currentRecipe.ingredients.reduce(
          (sum, row) => sum + row.weightGrams * produceScale * row.costPerGram,
          0
        );

        let hasInsufficientStock = false;
        currentRecipe.ingredients.forEach((row) => {
          const consumed = Math.round(row.weightGrams * produceScale);
          const currentStock = inventoryMap[row.ingredientId]?.stockGrams ?? 0;
          if (currentStock < consumed) {
            hasInsufficientStock = true;
          }
        });

        return (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
            <div className="bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
              {/* Modal Header */}
              <div className="p-3.5 sm:p-4 bg-[#FFF0F2] border-b border-[#DAC1C2]/30 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#006B5F] text-white flex items-center justify-center shadow-xs">
                    <span className="material-symbols-outlined text-xl">precision_manufacturing</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-[#22191B] text-sm sm:text-base leading-tight">
                      Produzir Batelada & Atualizar Estoque
                    </h3>
                    <p className="text-[11px] text-[#544244]">
                      {currentRecipe.name} • {currentRecipe.category || 'Artesanal'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsProduceModalOpen(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-3.5 sm:p-5 overflow-y-auto custom-scrollbar space-y-4 flex-1 text-xs">
                {/* 1. Tamanho da Batelada & Lote */}
                <div className="bg-white p-3.5 rounded-xl border border-[#DAC1C2]/40 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#22191B] text-xs flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm text-[#98434F]">scale</span>
                      Volume e Peso a Produzir
                    </span>
                    <span className="text-[11px] text-[#877273]">
                      Custo Estimado: <strong className="text-[#22191B] font-mono">{formatBRL(estimatedBatchCost)}</strong>
                    </span>
                  </div>

                  {/* Quick Scale Presets */}
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                    {[
                      { label: '2.5 kg (Meia)', grams: 2250 },
                      { label: '4.5 kg (1 Panetta)', grams: 4500 },
                      { label: '9.0 kg (2 Cubas)', grams: 9000 },
                      { label: '54 kg (Tina 60L)', grams: 54000 },
                    ].map((preset) => (
                      <button
                        key={preset.grams}
                        type="button"
                        onClick={() => setProduceWeightInput(String(preset.grams))}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-all text-center cursor-pointer ${
                          produceWeightInput === String(preset.grams)
                            ? 'bg-[#98434F] text-white border-[#98434F] shadow-2xs'
                            : 'bg-[#FFF8F8] text-[#544244] border-[#DAC1C2]/40 hover:bg-[#FFF0F2]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold text-[#544244] mb-1">
                        Peso Exato da Batelada (gramas) *
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="100"
                          value={produceWeightInput}
                          onChange={(e) => setProduceWeightInput(e.target.value)}
                          className="w-full h-9 px-3 bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-lg text-xs font-mono font-bold text-[#22191B] outline-none focus:ring-1 focus:ring-[#98434F]"
                        />
                        <span className="absolute right-3 top-2 text-[11px] font-bold text-[#877273]">
                          g ({(produceWeightNum / 1000).toFixed(2)} kg)
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#544244] mb-1">
                        Número do Lote (Rastreabilidade)
                      </label>
                      <input
                        type="text"
                        value={produceLotInput}
                        onChange={(e) => setProduceLotInput(e.target.value)}
                        placeholder="#2026-084"
                        className="w-full h-9 px-3 bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-lg text-xs font-mono font-bold text-[#22191B] outline-none focus:ring-1 focus:ring-[#98434F]"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Flags: Estoque e Catálogo (Critério Central do Usuário) */}
                <div className="bg-[#FFF0F2] p-3.5 rounded-xl border border-[#DAC1C2]/50 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#712532]">
                    <span className="material-symbols-outlined text-sm">flag</span>
                    Diretrizes da Batelada (Flags de Controle)
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Flag 1: Considerar no Estoque */}
                    <label className="flex items-start gap-2.5 cursor-pointer select-none p-2.5 bg-white rounded-xl border border-[#DAC1C2]/40 hover:bg-[#FFF8F8] transition-colors">
                      <input
                        type="checkbox"
                        checked={produceConsiderStock}
                        onChange={(e) => setProduceConsiderStock(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded text-[#006B5F] focus:ring-[#006B5F] accent-[#006B5F] cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-[#22191B] text-xs flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm text-[#006B5F]">inventory_2</span>
                          Dar baixa no estoque
                        </span>
                        <p className="text-[10px] text-[#544244] mt-0.5 leading-snug">
                          Desconta {currentRecipe.ingredients.length} insumos do almoxarifado proporcionalmente à batelada.
                        </p>
                      </div>
                    </label>

                    {/* Flag 2: Mostrar no Catálogo */}
                    <label className="flex items-start gap-2.5 cursor-pointer select-none p-2.5 bg-white rounded-xl border border-[#DAC1C2]/40 hover:bg-[#FFF8F8] transition-colors">
                      <input
                        type="checkbox"
                        checked={produceShowInCatalog}
                        onChange={(e) => setProduceShowInCatalog(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded text-[#98434F] focus:ring-[#98434F] accent-[#98434F] cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-[#22191B] text-xs flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm text-[#98434F]">storefront</span>
                          Mostrar no catálogo
                        </span>
                        <p className="text-[10px] text-[#544244] mt-0.5 leading-snug">
                          {produceShowInCatalog
                            ? 'Produto final para venda na vitrine/catálogo.'
                            : 'Base intermediária (usada em outras bateladas).'}
                        </p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* 3. Tabela de Insumos & Balanço de Baixa no Estoque */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="font-bold text-[#22191B] text-xs flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm text-[#006B5F]">receipt_long</span>
                      Consumo de Insumos & Saldo em Estoque
                    </span>
                    <span className="text-[11px] text-[#877273]">
                      {produceConsiderStock ? 'Baixa em tempo real' : 'Baixa desativada'}
                    </span>
                  </div>

                  {hasInsufficientStock && produceConsiderStock && (
                    <div className="p-2.5 bg-[#FFF0F2] border border-[#BA1A1A]/30 rounded-xl flex items-center gap-2 text-xs text-[#BA1A1A] font-semibold">
                      <span className="material-symbols-outlined text-base">warning</span>
                      <span>
                        Atenção: Um ou mais insumos não possuem estoque suficiente para cobrir esta batelada. O saldo será ajustado a zero.
                      </span>
                    </div>
                  )}

                  <div className="border border-[#DAC1C2]/40 rounded-xl overflow-hidden bg-white shadow-2xs">
                    <div className="max-h-52 overflow-y-auto custom-scrollbar">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-[#FFF0F2] text-[#544244] font-bold sticky top-0 z-10 border-b border-[#DAC1C2]/30">
                          <tr>
                            <th className="py-2 px-3">Insumo</th>
                            <th className="py-2 px-2 text-right">Consumo</th>
                            <th className="py-2 px-2 text-right">Estoque Atual</th>
                            <th className="py-2 px-3 text-right">Saldo Restante</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DAC1C2]/20">
                          {currentRecipe.ingredients.map((row) => {
                            const consumed = Math.round(row.weightGrams * produceScale);
                            const ing = inventoryMap[row.ingredientId];
                            const currentStock = ing?.stockGrams ?? 0;
                            const remaining = currentStock - consumed;
                            const isShort = remaining < 0;
                            const isLow = !isShort && remaining <= (ing?.minStockThresholdGrams ?? 0);

                            return (
                              <tr
                                key={row.ingredientId}
                                className={`hover:bg-[#FFF8F8] transition-colors ${
                                  isShort ? 'bg-red-50/60' : isLow ? 'bg-amber-50/40' : ''
                                }`}
                              >
                                <td className="py-2 px-3">
                                  <p className="font-bold text-[#22191B]">{row.name}</p>
                                  <p className="text-[10px] text-[#877273]">
                                    {ing?.packageType || 'Almoxarifado'}
                                  </p>
                                </td>
                                <td className="py-2 px-2 text-right font-mono font-bold text-[#98434F]">
                                  {formatGrams(consumed)}
                                </td>
                                <td className="py-2 px-2 text-right font-mono text-[#544244]">
                                  {formatGrams(currentStock)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono">
                                  {produceConsiderStock ? (
                                    isShort ? (
                                      <span className="inline-block px-1.5 py-0.5 rounded bg-[#FFDAD6] text-[#BA1A1A] font-bold text-[10px]">
                                        Faltam {formatGrams(Math.abs(remaining))}
                                      </span>
                                    ) : isLow ? (
                                      <span className="inline-block px-1.5 py-0.5 rounded bg-[#FFF0D4] text-[#B88700] font-bold text-[10px]">
                                        {formatGrams(remaining)} ⚠️
                                      </span>
                                    ) : (
                                      <span className="text-[#006B5F] font-bold">
                                        {formatGrams(remaining)}
                                      </span>
                                    )
                                  ) : (
                                    <span className="text-[#877273] italic">Sem baixa</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-3 sm:p-4 bg-[#FFF8F8] border-t border-[#DAC1C2]/30 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsProduceModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DAC1C2]/60 text-[#544244] hover:bg-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={handleConfirmProduce}
                  className="px-5 py-2.5 rounded-xl bg-[#006B5F] hover:bg-[#00544a] text-white text-xs font-bold shadow-md flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">check_circle</span>
                  <span>Confirmar Produção & Baixar Estoque</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
