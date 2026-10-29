import React, { useState, useMemo } from 'react';
import { Ingredient, ProductionBatchLog, Recipe } from '../types';
import { formatBRL } from '../utils/gelatoMath';
import { NutritionalLabelModal } from './NutritionalLabelModal';
import { EditProductPriceModal } from './EditProductPriceModal';

interface CatalogViewProps {
  onNavigateToBatches: (recipeId?: string) => void;
  onNavigateToInventory: () => void;
  onNavigateToCosting: (subTab?: string) => void;
  onOpenAddIngredient: () => void;
  onOpenAddRecipe: () => void;
  onRestockIngredient: (ing: Ingredient) => void;
  ingredients: Ingredient[];
  recipes: Recipe[];
  onUpdateRecipe: (updated: Recipe) => void;
  onDeleteRecipe: (recipeId: string) => void;
  batchLogs: ProductionBatchLog[];
  onUpdateBatchLog: (logId: string, newRecipeName: string, newLotNumber?: string) => void;
  onDeleteBatchLog: (logId: string) => void;
  onProduceBatch?: (
    recipe: Recipe,
    producedWeightGrams: number,
    customLot?: string
  ) => { success: boolean; deductedCount: number; message: string; lowStockWarnings: string[] };
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  onNavigateToBatches,
  onNavigateToInventory,
  onNavigateToCosting,
  onOpenAddIngredient,
  onOpenAddRecipe,
  onRestockIngredient,
  ingredients,
  recipes,
  onUpdateRecipe,
  onDeleteRecipe,
  batchLogs,
  onUpdateBatchLog,
  onDeleteBatchLog,
  onProduceBatch,
}) => {
  // Local state for editing & deleting catalog items
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);
  const [editingRecipeName, setEditingRecipeName] = useState<string>('');
  const [recipeToDelete, setRecipeToDelete] = useState<Recipe | null>(null);
  const [nutritionRecipe, setNutritionRecipe] = useState<Recipe | null>(null);

  // Price & Details Adjustment Modal State
  const [priceEditingRecipe, setPriceEditingRecipe] = useState<Recipe | null>(null);
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);

  const inventoryMap = useMemo(() => {
    const map: Record<string, Ingredient> = {};
    ingredients.forEach((ing) => {
      map[ing.id] = ing;
    });
    return map;
  }, [ingredients]);

  // Local state for editing & deleting batch logs
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [editingBatchName, setEditingBatchName] = useState<string>('');
  const [batchToDelete, setBatchToDelete] = useState<ProductionBatchLog | null>(null);

  // Filters & Search
  const [catalogCategory, setCatalogCategory] = useState<string>('Todos');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const categories = ['Todos', 'Clássicos', 'Frutas & Sorbets', 'Chocolates & Especiais', 'Bases Intermediárias'];

  const intermediateCount = useMemo(
    () => recipes.filter((r) => r.showInCatalog === false).length,
    [recipes]
  );

  // Critical ingredients
  const criticalItems = useMemo(
    () => ingredients.filter((ing) => ing.stockGrams <= ing.minStockThresholdGrams),
    [ingredients]
  );

  // Filtered recipes in catalog (respeitando flag showInCatalog e busca sem acentos)
  const filteredRecipes = useMemo(() => {
    const normalize = (t: string = '') =>
      t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

    const searchNorm = normalize(catalogSearch);
    const catNorm = normalize(catalogCategory);

    return recipes.filter((rec) => {
      const recCatNorm = normalize(rec.category || '');
      const recNameNorm = normalize(rec.name || '');

      const isIntermediate = rec.showInCatalog === false;

      // Se a aba for "Bases Intermediárias", mostra receitas marcadas com showInCatalog === false OU categoria 'base'
      if (catalogCategory === 'Bases Intermediárias') {
        if (!isIntermediate && !recCatNorm.includes('base')) return false;
      } else {
        // Nas demais abas comerciais, omite receitas onde showInCatalog === false (bases intermediárias de produção)
        if (isIntermediate) return false;
      }

      const matchCat =
        catalogCategory === 'Todos' ||
        catalogCategory === 'Bases Intermediárias' ||
        recCatNorm.includes(catNorm) ||
        (catalogCategory === 'Clássicos' && recNameNorm.includes('latte')) ||
        (catalogCategory === 'Frutas & Sorbets' && (recNameNorm.includes('sorbet') || recNameNorm.includes('morango') || recNameNorm.includes('amora') || recNameNorm.includes('fruta'))) ||
        (catalogCategory === 'Chocolates & Especiais' && (recNameNorm.includes('chocolate') || recNameNorm.includes('pistache') || recNameNorm.includes('doce de leite')));

      const matchSearch =
        searchNorm === '' ||
        recNameNorm.includes(searchNorm) ||
        recCatNorm.includes(searchNorm);

      return matchCat && matchSearch;
    });
  }, [recipes, catalogCategory, catalogSearch]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleStartEditRecipe = (rec: Recipe) => {
    setEditingRecipeId(rec.id);
    setEditingRecipeName(rec.name);
  };

  const handleSaveRecipeName = (rec: Recipe) => {
    if (!editingRecipeName.trim()) return;
    onUpdateRecipe({
      ...rec,
      name: editingRecipeName.trim(),
    });
    setEditingRecipeId(null);
    showToast(`Nome alterado para "${editingRecipeName.trim()}" no catálogo!`);
  };

  const handleOpenPriceModal = (rec: Recipe) => {
    setPriceEditingRecipe(rec);
    setIsPriceModalOpen(true);
  };

  const handleSaveRecipePrice = (updated: Recipe) => {
    onUpdateRecipe(updated);
    showToast(`Preço de "${updated.name}" atualizado para ${formatBRL(updated.targetPortionPrice || 0)}!`);
    setIsPriceModalOpen(false);
    setPriceEditingRecipe(null);
  };

  const handleConfirmDeleteRecipe = () => {
    if (!recipeToDelete) return;
    const name = recipeToDelete.name;
    onDeleteRecipe(recipeToDelete.id);
    setRecipeToDelete(null);
    showToast(`Gelato "${name}" excluído do catálogo.`);
  };

  const handleStartEditBatch = (log: ProductionBatchLog) => {
    setEditingBatchId(log.id);
    setEditingBatchName(log.recipeName);
  };

  const handleSaveBatchName = (log: ProductionBatchLog) => {
    if (!editingBatchName.trim()) return;
    onUpdateBatchLog(log.id, editingBatchName.trim());
    setEditingBatchId(null);
    showToast(`Nome do lote alterado para "${editingBatchName.trim()}"!`);
  };

  const handleConfirmDeleteBatch = () => {
    if (!batchToDelete) return;
    onDeleteBatchLog(batchToDelete.id);
    setBatchToDelete(null);
    showToast(`Registro de lote excluído com sucesso.`);
  };

  return (
    <div className="space-y-6 w-full pb-24">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="p-3 bg-[#E6FAF7] border border-[#006B5F]/30 rounded-xl flex items-center justify-between text-xs font-bold text-[#006B5F] shadow-md animate-in slide-in-from-top">
          <span className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-base">check_circle</span>
            {toastMessage}
          </span>
          <button onClick={() => setToastMessage(null)} className="text-[#006B5F] hover:opacity-70">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Confirmation Modal: Delete Recipe from Catalog */}
      {recipeToDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-[#DAC1C2]/50 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-[#FFDAD6] text-[#BA1A1A] flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-2xl">delete_forever</span>
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-[#22191B]">Excluir do Catálogo?</h3>
              <p className="text-xs text-[#544244]">
                Deseja realmente remover <strong>{recipeToDelete.name}</strong> do catálogo e da vitrine? A ficha técnica correspondente também será excluída.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRecipeToDelete(null)}
                className="flex-1 py-2 px-3 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteRecipe}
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

      {/* Store Welcome & Daily Snapshot Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#FFDADC] to-[#FBEAEC] p-4 border border-[#DAC1C2]/30 shadow-xs">
        <div className="relative z-10 flex items-start justify-between">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-[#22191B] tracking-tight">
              Gestão da Gelateria
            </h2>
            <p className="text-xs text-[#544244] mt-0.5">
              Painel diário de bateladas, cubas & catálogo de sabores
            </p>
          </div>
          <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-white/90 shadow-md flex-shrink-0 bg-white ring-2 ring-[#FFDADC]/80">
            <img
              src="/logo.svg"
              alt="Hale Hana Logo"
              className="w-full h-full object-contain rounded-full"
              onError={(e) => {
                e.currentTarget.src = '/logo.png';
              }}
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* Cold storage & Panetta Tubs counter */}
        <div className="mt-3.5 pt-3 border-t border-[#DAC1C2]/30 flex items-center justify-between text-xs md:text-sm font-semibold">
          <span className="text-[#544244] flex items-center gap-1.5">
            <span className="material-symbols-outlined text-base text-[#006B5F]">thermostat</span>
            Câmara Fria: <strong className="text-[#22191B]">-13.5°C</strong>
          </span>
          <span className="text-[#006B5F] font-bold flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#006B5F] animate-pulse"></span>
            {recipes.length} Sabores no Catálogo
          </span>
        </div>
      </div>

      {/* Quick Metrics: Bento Grid Layout */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-[#22191B]">Métricas do Negócio</h3>
          <span className="text-xs text-[#98434F] font-semibold flex items-center gap-0.5">
            Hoje <span className="material-symbols-outlined text-xs">calendar_today</span>
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Metric 1: Custo Médio por Cuba */}
          <div
            onClick={() => onNavigateToCosting('dre')}
            className="col-span-1 bg-white rounded-xl p-4 border border-[#DAC1C2]/30 shadow-xs flex flex-col justify-between cursor-pointer hover:border-[#F58D99] transition-all active:scale-98"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#544244] font-medium">Custo Médio</span>
              <div className="w-7 h-7 rounded-full bg-[#FBEAEC] flex items-center justify-center text-[#98434F]">
                <span className="material-symbols-outlined text-base">calculate</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="text-xl md:text-2xl font-bold text-[#22191B] tracking-tight font-mono">
                R$ 38,40
              </div>
              <p className="text-[11px] text-[#544244] mt-0.5">por cuba (5.000g)</p>
            </div>
            <div className="mt-2 text-xs font-semibold text-[#006B5F] flex items-center gap-0.5">
              <span className="material-symbols-outlined text-sm">trending_down</span>
              -2.4% vs semana ant.
            </div>
          </div>

          {/* Metric 2: Estoque Crítico */}
          <div
            onClick={onNavigateToInventory}
            className="col-span-1 bg-white rounded-xl p-4 border border-[#FFDAD6] shadow-xs flex flex-col justify-between relative overflow-hidden cursor-pointer hover:border-[#BA1A1A] transition-all active:scale-98"
          >
            <div className="absolute -right-3 -bottom-3 w-12 h-12 rounded-full bg-[#FFDAD6]/40 pointer-events-none"></div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#BA1A1A] font-semibold">Estoque Crítico</span>
              <div className="w-7 h-7 rounded-full bg-[#FFDAD6] flex items-center justify-center text-[#BA1A1A]">
                <span className="material-symbols-outlined text-base">warning</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="text-xl md:text-2xl font-bold text-[#BA1A1A] tracking-tight">
                {criticalItems.length} itens
              </div>
              <p className="text-[11px] text-[#544244] mt-0.5">reposição urgente</p>
            </div>
            <div className="mt-2 text-xs font-bold text-[#BA1A1A] flex items-center gap-0.5">
              <span className="material-symbols-outlined text-sm">schedule</span>
              Pedir hoje
            </div>
          </div>

          {/* Metric 3: Gelato Mais Rentável */}
          <div
            onClick={() => onNavigateToBatches(recipes[0]?.id || 'rec-pistache')}
            className="col-span-2 lg:col-span-2 bg-gradient-to-r from-white to-[#FFF0F2] rounded-xl p-4 border border-[#DAC1C2]/30 shadow-xs flex items-center justify-between cursor-pointer hover:border-[#F58D99] transition-all active:scale-99"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[#006B5F] text-base material-symbols-fill">
                  star
                </span>
                <span className="text-xs font-bold text-[#006B5F]">Gelato Destaque do Catálogo</span>
              </div>
              <h4 className="text-sm md:text-base font-bold text-[#22191B]">
                {recipes[0]?.name || 'Pistache Siciliano Puro'}
              </h4>
              <p className="text-xs text-[#544244]">
                Preço/Bola R$ {(recipes[0]?.targetPortionPrice || 18).toFixed(2)} • Margem:{' '}
                <span className="text-[#006B5F] font-bold">68%</span>
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#FBEAEC] flex-shrink-0 flex items-center justify-center text-[#98434F] font-bold text-base shadow-inner">
              68%
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* SEÇÃO PRINCIPAL: CATÁLOGO DE GELATOS & VITRINE */}
      {/* Permite editar nomes, deletar itens e criar novos sabores */}
      {/* ======================================================== */}
      <section className="space-y-3 pt-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[#98434F] text-xl">icecream</span>
              <h3 className="text-base font-bold text-[#22191B]">Catálogo da Vitrine & Sabores</h3>
            </div>
            <p className="text-xs text-[#544244]">
              Gerencie os itens do catálogo: edite os nomes, altere formulações ou exclua produtos
            </p>
          </div>
          <button
            onClick={onOpenAddRecipe}
            className="self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-[#98434F] text-white hover:brightness-110 active:scale-95 text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
          >
            <span className="material-symbols-outlined text-sm">add</span>
            <span>+ Novo Sabor</span>
          </button>
        </div>

        {/* Search Bar & Category Filter */}
        <div className="bg-white p-3 rounded-xl border border-[#DAC1C2]/30 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-[#544244] text-sm">
              search
            </span>
            <input
              type="text"
              placeholder="Buscar sabor no catálogo..."
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-lg text-xs text-[#22191B] placeholder:text-[#544244]/60 focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {categories.map((cat) => {
              const active = catalogCategory === cat;
              const isBases = cat === 'Bases Intermediárias';
              return (
                <button
                  key={cat}
                  onClick={() => setCatalogCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1 ${
                    active
                      ? isBases
                        ? 'bg-[#FEF7EC] text-[#B25E00] border border-[#F7C98B] shadow-2xs'
                        : 'bg-[#F58D99] text-[#712532] shadow-2xs'
                      : isBases
                      ? 'bg-[#FFF8F0] text-[#B25E00] hover:bg-[#FEF7EC]'
                      : 'bg-[#FFF0F2] text-[#544244] hover:bg-[#FBEAEC]'
                  }`}
                >
                  {isBases && <span className="material-symbols-outlined text-xs">science</span>}
                  <span>{cat}</span>
                  {isBases && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-white/70 font-bold">
                      {intermediateCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Informative Banner when Viewing Intermediate Bases */}
        {catalogCategory === 'Bases Intermediárias' && (
          <div className="p-3 bg-[#FEF7EC] border border-[#F7C98B]/60 rounded-xl flex items-start gap-2 text-xs text-[#B25E00]">
            <span className="material-symbols-outlined text-base mt-0.5 shrink-0">science</span>
            <div>
              <p className="font-bold">Bases Intermediárias & Caldas Técnicas de Produção</p>
              <p className="text-[11px] text-[#8A4A00] mt-0.5 leading-relaxed">
                Estas formulações possuem a flag <strong>&quot;Mostrar no Catálogo: Desativada&quot;</strong> porque são caldas-mãe utilizadas para fabricar outros sabores. Elas não aparecem no cardápio de vendas para clientes, mas você pode produzir suas bateladas para consumo nas demais receitas.
              </p>
            </div>
          </div>
        )}

        {/* Catalog Items List */}
        <div>
          {filteredRecipes.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-xl border border-[#DAC1C2]/30 text-xs text-[#544244] space-y-2">
              <span className="material-symbols-outlined text-3xl text-[#98434F]/50">menu_book</span>
              <p>Nenhum sabor encontrado no catálogo com os filtros atuais.</p>
              <button
                onClick={onOpenAddRecipe}
                className="px-3 py-1.5 rounded-full bg-[#FFF0F2] text-[#98434F] font-bold text-xs hover:bg-[#FBEAEC]"
              >
                + Adicionar primeiro sabor
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {filteredRecipes.map((rec) => {
                const isEditing = editingRecipeId === rec.id;
                const portionCost = rec.targetPortionPrice ? rec.targetPortionPrice * 0.32 : 5.12;
                const margin = rec.targetPortionPrice
                  ? Math.round(((rec.targetPortionPrice - portionCost) / rec.targetPortionPrice) * 100)
                  : 68;

                return (
                  <div
                    key={rec.id}
                    className="bg-white rounded-xl p-4 border border-[#DAC1C2]/30 shadow-xs hover:border-[#F58D99]/60 transition-all flex flex-col justify-between space-y-3"
                  >
                  {/* Card Header: Name (Editable) + Category */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#FBEAEC] flex items-center justify-center text-[#98434F] flex-shrink-0 border border-[#DAC1C2]/30">
                        <span className="material-symbols-outlined text-xl">icecream</span>
                      </div>

                      <div className="flex-1 min-w-0">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="text"
                              value={editingRecipeName}
                              onChange={(e) => setEditingRecipeName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveRecipeName(rec);
                                if (e.key === 'Escape') setEditingRecipeId(null);
                              }}
                              autoFocus
                              className="flex-1 px-2.5 py-1 text-sm font-bold bg-[#FFF8F8] border-2 border-[#98434F] rounded-lg text-[#22191B] outline-none"
                              placeholder="Nome do sabor"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveRecipeName(rec)}
                              title="Salvar Nome"
                              className="w-8 h-8 rounded-lg bg-[#006B5F] text-white flex items-center justify-center hover:brightness-110 active:scale-95 shadow-xs"
                            >
                              <span className="material-symbols-outlined text-base">check</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRecipeId(null)}
                              title="Cancelar"
                              className="w-8 h-8 rounded-lg bg-gray-100 text-[#544244] flex items-center justify-center hover:bg-gray-200 active:scale-95"
                            >
                              <span className="material-symbols-outlined text-base">close</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm md:text-base font-bold text-[#22191B] truncate">
                              {rec.name}
                            </h4>
                            <button
                              type="button"
                              onClick={() => handleStartEditRecipe(rec)}
                              title="Editar Nome do Sabor"
                              className="w-6 h-6 rounded-md hover:bg-[#FBEAEC] text-[#544244] hover:text-[#98434F] flex items-center justify-center transition-colors"
                            >
                              <span className="material-symbols-outlined text-sm">edit</span>
                            </button>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 mt-1 text-[11px] flex-wrap">
                          <span className="px-2 py-0.5 rounded-full font-bold bg-[#FBEAEC] text-[#98434F]">
                            {rec.category || 'Gelato Tradicional'}
                          </span>
                          {rec.showInCatalog === false && (
                            <span className="px-2 py-0.5 rounded-full font-bold bg-[#FEF7EC] text-[#B25E00] border border-[#F7C98B]/50 flex items-center gap-0.5 text-[10px]">
                              <span className="material-symbols-outlined text-[11px]">science</span>
                              Base Intermediária
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] flex items-center gap-1 ${
                              rec.considerStock !== false
                                ? 'bg-[#E6FAF7] text-[#006B5F] border border-[#006B5F]/30'
                                : 'bg-gray-100 text-[#786E70]'
                            }`}
                            title={
                              rec.considerStock !== false
                                ? 'Ao produzir esta batelada, desconta insumos do estoque'
                                : 'Produção não desconta insumos do estoque'
                            }
                          >
                            <span className="material-symbols-outlined text-[11px]">
                              {rec.considerStock !== false ? 'inventory_2' : 'inventory'}
                            </span>
                            {rec.considerStock !== false ? 'Baixa Ativa' : 'Sem Baixa'}
                          </span>
                          <span className="text-[#544244]">
                            • {rec.ingredients.length} insumos balanceados
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Preço e Margem (Interativo para ajuste) */}
                    <button
                      type="button"
                      onClick={() => handleOpenPriceModal(rec)}
                      className="group/price text-right flex-shrink-0 p-1.5 -mr-1.5 rounded-lg hover:bg-[#FFF0F2] transition-colors border border-transparent hover:border-[#DAC1C2]/40"
                      title="Clique para ajustar o preço de venda e margem"
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span className="text-sm font-bold text-[#22191B] font-mono group-hover/price:text-[#98434F]">
                          {formatBRL(rec.targetPortionPrice || 16.0)}
                        </span>
                        <span className="material-symbols-outlined text-xs text-[#877273] opacity-0 group-hover/price:opacity-100 transition-opacity">
                          edit
                        </span>
                      </div>
                      <span className="text-[10px] text-[#006B5F] font-bold bg-[#E6FAF7] px-1.5 py-0.5 rounded block mt-0.5">
                        {margin}% margem
                      </span>
                    </button>
                  </div>

                  {/* Detalhes Técnicos Rápidos */}
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-2 border-t border-[#DAC1C2]/20 text-[10px] sm:text-[11px] text-[#544244]">
                    <div>
                      <span className="block text-[#877273]">Porção (120g):</span>
                      <strong className="text-[#22191B] font-mono block">{formatBRL(portionCost)}</strong>
                    </div>
                    <div>
                      <span className="block text-[#877273]">Batelada:</span>
                      <strong className="text-[#22191B] font-mono block">
                        {(rec.targetBatchWeightGrams || 4500).toLocaleString('pt-BR')}g{' '}
                        <span className="text-[10px] text-[#98434F] font-bold">
                          ({rec.tubCapacityLitres && rec.tubCapacityLitres >= 60 ? '60L Tina' : `${rec.tubCapacityLitres || 5}L`})
                        </span>
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[#877273]">Temperatura:</span>
                      <strong className="text-[#006B5F] font-mono block">-13.5°C</strong>
                    </div>
                  </div>

                  {/* Actions Footer: Delete Item, Price, Produce & Open Technical Sheet */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DAC1C2]/20">
                    <button
                      type="button"
                      onClick={() => setRecipeToDelete(rec)}
                      className="px-2.5 py-1 rounded-full text-[#BA1A1A] hover:bg-[#FFDAD6] text-xs font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer"
                      title="Excluir sabor do catálogo"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                      <span>Deletar Item</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenPriceModal(rec)}
                        className="px-2.5 py-1 rounded-full bg-[#98434F] text-white hover:brightness-110 text-xs font-bold transition-all flex items-center gap-1 active:scale-95 shadow-2xs cursor-pointer"
                        title="Ajustar Preço de Venda e Margem"
                      >
                        <span className="material-symbols-outlined text-xs">tune</span>
                        <span>Ajustar Preço</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEditRecipe(rec)}
                        className="px-2 py-1 rounded-full border border-[#DAC1C2]/50 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC] hover:text-[#98434F] flex items-center gap-1 active:scale-95 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-xs">edit</span>
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNutritionRecipe(rec)}
                        className="px-2.5 py-1 rounded-full bg-[#E6FAF7] text-[#006B5F] hover:bg-[#006B5F] hover:text-white border border-[#006B5F]/30 text-xs font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer"
                        title="Gerar Etiqueta Nutricional no padrão ANVISA (RDC 713/2022 e IN 75/2020)"
                      >
                        <span className="material-symbols-outlined text-xs">fact_check</span>
                        <span>Rótulo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateToBatches(rec.id)}
                        className="px-3 py-1 rounded-full bg-[#006B5F] text-white hover:bg-[#005248] text-xs font-bold transition-all flex items-center gap-1 active:scale-95 shadow-2xs cursor-pointer"
                        title="Produzir batelada desta receita e dar baixa nos insumos do estoque"
                      >
                        <span className="material-symbols-outlined text-xs">precision_manufacturing</span>
                        <span>Produzir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateToBatches(rec.id)}
                        className="px-3 py-1 rounded-full bg-[#FFF0F2] text-[#98434F] hover:bg-[#98434F] hover:text-white border border-[#DAC1C2]/30 text-xs font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer"
                      >
                        <span>Ficha</span>
                        <span className="material-symbols-outlined text-xs">arrow_forward</span>
                      </button>
                    </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Grid Lateral Desktop: Alerta de Insumos Críticos + Ações Rápidas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Alerta de Insumos Críticos */}
        <section className="lg:col-span-7 bg-[#FFF0F2] rounded-xl p-4 border border-[#DAC1C2]/40 space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[#BA1A1A]">
                <span className="material-symbols-outlined text-base">notification_important</span>
                <h3 className="text-xs font-bold uppercase tracking-wider">Alerta de Insumos Baixos</h3>
              </div>
              <span className="text-xs text-[#544244] font-medium">
                {criticalItems.length} requerem compra
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {criticalItems.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-[#DAC1C2]/30 shadow-2xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#FBEAEC] flex items-center justify-center text-[#98434F] flex-shrink-0">
                      <span className="material-symbols-outlined text-base">
                        {item.category === 'Laticínios' ? 'water_drop' : 'inventory_2'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#22191B] truncate">{item.name}</div>
                      <div className="text-[11px] text-[#BA1A1A] font-medium">
                        Restam {item.category === 'Embalagens' ? `${Math.round(item.stockGrams)} un` : `${item.stockGrams}g`}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => onRestockIngredient(item)}
                    className="px-3 py-1 rounded-full bg-[#FFDAD6] text-[#93000A] hover:bg-[#BA1A1A] hover:text-white text-xs font-bold transition-all active:scale-95 shadow-xs flex-shrink-0 ml-2"
                  >
                    Repor
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Ações Rápidas */}
        <section className="lg:col-span-5 bg-white rounded-xl p-4 border border-[#DAC1C2]/30 shadow-xs flex flex-col justify-between space-y-2.5">
          <h3 className="text-sm font-bold text-[#22191B]">Ações Rápidas</h3>
          <div className="grid grid-cols-3 gap-2.5 flex-1">
            <button
              onClick={onOpenAddIngredient}
              className="flex flex-col items-center justify-center p-3 rounded-xl bg-[#FFF8F8] border border-[#DAC1C2]/40 hover:bg-[#FBEAEC] active:scale-95 transition-all text-center shadow-2xs"
            >
              <div className="w-9 h-9 rounded-full bg-[#98434F]/10 text-[#98434F] flex items-center justify-center mb-1.5">
                <span className="material-symbols-outlined text-lg">add</span>
              </div>
              <span className="text-xs font-bold text-[#22191B] leading-tight">+ Novo Insumo</span>
            </button>

            <button
              onClick={onOpenAddRecipe}
              className="flex flex-col items-center justify-center p-3 rounded-xl bg-[#FFF8F8] border border-[#DAC1C2]/40 hover:bg-[#FBEAEC] active:scale-95 transition-all text-center shadow-2xs"
            >
              <div className="w-9 h-9 rounded-full bg-[#006B5F]/10 text-[#006B5F] flex items-center justify-center mb-1.5">
                <span className="material-symbols-outlined text-lg">menu_book</span>
              </div>
              <span className="text-xs font-bold text-[#22191B] leading-tight">+ Novo Sabor</span>
            </button>

            <button
              onClick={() => onNavigateToBatches()}
              className="flex flex-col items-center justify-center p-3 rounded-xl bg-[#F58D99] text-[#712532] border border-[#98434F]/20 hover:brightness-105 active:scale-95 transition-all text-center shadow-sm"
            >
              <div className="w-9 h-9 rounded-full bg-white/80 text-[#98434F] flex items-center justify-center mb-1.5 shadow-xs">
                <span className="material-symbols-outlined text-lg">calculate</span>
              </div>
              <span className="text-xs font-bold text-[#712532] leading-tight">Calcular Batelada</span>
            </button>
          </div>
        </section>
      </div>

      {/* Lotes Recentes Produzidos (Production Batches) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div>
            <h3 className="text-sm font-bold text-[#22191B]">Lotes Recentes Produzidos</h3>
            <p className="text-xs text-[#544244]">Últimas caldas pasteurizadas e batidas</p>
          </div>
          <button
            onClick={() => onNavigateToBatches()}
            className="text-xs font-bold text-[#98434F] hover:underline"
          >
            Ver fichas
          </button>
        </div>

        {batchLogs.length === 0 ? (
          <div className="bg-white rounded-xl p-6 border border-[#DAC1C2]/30 text-center space-y-3">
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
              onClick={() => onNavigateToBatches()}
              className="px-4 py-2 rounded-full bg-[#98434F] text-white text-xs font-bold hover:brightness-110 shadow-xs inline-flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-sm">add</span>
              + Produzir / Ver Bateladas
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {batchLogs.map((log) => {
            const isEditing = editingBatchId === log.id;
            return (
              <div
                key={log.id}
                className="bg-white rounded-xl p-3.5 border border-[#DAC1C2]/30 shadow-xs hover:border-[#F58D99] transition-all space-y-2"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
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

                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FBEAEC] text-[#98434F] mt-0.5">
                        Lote {log.lotNumber}
                      </span>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <span className="text-sm font-bold text-[#22191B] font-mono block">
                      {formatBRL(log.totalCost)}
                    </span>
                    <p className="text-[11px] text-[#544244]">Custo total</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#DAC1C2]/20 flex items-center justify-between text-xs text-[#544244]">
                  <span className="flex items-center gap-1 font-medium text-[#22191B]">
                    <span className="material-symbols-outlined text-sm text-[#006B5F]">scale</span>
                    {log.producedWeightGrams.toLocaleString('pt-BR')}g produzidos
                  </span>

                  <div className="flex items-center gap-2">
                    <span className="bg-[#F5E4E7] px-2 py-0.5 rounded text-[11px] font-mono text-[#22191B]">
                      {formatBRL(log.costPerGram)} / g
                    </span>
                    <button
                      type="button"
                      onClick={() => setBatchToDelete(log)}
                      title="Excluir Lote"
                      className="w-7 h-7 rounded hover:bg-[#FFDAD6] text-[#544244] hover:text-[#BA1A1A] flex items-center justify-center transition-colors"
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

      {/* Visual Highlight Banner: Confectionery Inspiration */}
      <section className="rounded-xl overflow-hidden relative p-4 bg-[#F5E4E7] border border-[#DAC1C2]/30 flex items-center gap-3 shadow-xs">
        <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 shadow-sm border border-[#DAC1C2]/40 bg-white">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBytZJ0kKvitQcFBO3uuw_0q_6McYvX5msb9dsosgV73kNsnrxW1SzGTi_WGg3v-ROtDilp0BvZx-Ihz3YAHAxgFAOQ7HzZvGTVtm3dzhO7gy12KGKDZ86H9dhXbedE9BHynF3r_h85HIU6mtmrvAe8E55GpzR0kV8GRmI9d2FcxXtnm_bw8JBTnZMswohCpEznmBoeTTsZka6-CKYzV0UgepbTvXPcRD7980tGHnXjnHo2hZj-KYH9"
            alt="Fior di Latte Tostado com Marshmallow"
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
        </div>
        <div>
          <h4 className="text-sm font-bold text-[#22191B]">Novo sabor em teste</h4>
          <p className="text-xs text-[#544244]">Fior di Latte Tostado com Marshmallow Artesanal.</p>
          <div className="flex items-center gap-3 mt-1">
            <button
              onClick={() => setNutritionRecipe(recipes[1] || recipes[0] || null)}
              className="text-xs text-[#006B5F] font-bold flex items-center gap-0.5 hover:underline"
            >
              <span className="material-symbols-outlined text-xs">fact_check</span>
              Etiqueta nutricional
            </button>
            <button
              onClick={() => onNavigateToBatches(recipes[1]?.id || 'rec-marshmallow')}
              className="text-xs text-[#98434F] font-bold flex items-center gap-0.5 hover:underline"
            >
              Acessar ficha técnica
              <span className="material-symbols-outlined text-xs">arrow_forward</span>
            </button>
          </div>
        </div>
      </section>

      {/* Modal de Etiqueta Nutricional ANVISA */}
      <NutritionalLabelModal
        isOpen={Boolean(nutritionRecipe)}
        onClose={() => setNutritionRecipe(null)}
        recipe={nutritionRecipe}
        inventoryMap={inventoryMap}
      />

      {/* Modal para Ajustar Preço de Venda do Gelato */}
      <EditProductPriceModal
        isOpen={isPriceModalOpen}
        onClose={() => {
          setIsPriceModalOpen(false);
          setPriceEditingRecipe(null);
        }}
        recipe={priceEditingRecipe}
        onSave={handleSaveRecipePrice}
        inventoryMap={inventoryMap}
      />
    </div>
  );
};
