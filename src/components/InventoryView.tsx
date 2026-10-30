import React, { useState, useMemo } from 'react';
import { Ingredient } from '../types';
import {
  formatBRL,
  formatGrams,
  exportToCSV,
  DuplicateCandidate,
  detectDuplicateIngredients,
  calculateWeightedAverageCost,
} from '../utils/gelatoMath';
import { DuplicateIngredientModal } from './DuplicateIngredientModal';

interface InventoryViewProps {
  ingredients: Ingredient[];
  onOpenAddIngredient: () => void;
  onRestock: (ingredient: Ingredient) => void;
  onDeleteIngredient: (id: string) => void;
  onQuickAddIngredient: (name: string, lotCost: number, weightGrams: number) => void;
  onSaveIngredient?: (ingredient: Ingredient) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  ingredients,
  onOpenAddIngredient,
  onRestock,
  onDeleteIngredient,
  onQuickAddIngredient,
  onSaveIngredient,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [viewStyle, setViewStyle] = useState<'cards' | 'sheet'>('sheet');
  const [ingredientToDelete, setIngredientToDelete] = useState<Ingredient | null>(null);

  // Quick entry bar inputs
  const [quickName, setQuickName] = useState('');
  const [quickCost, setQuickCost] = useState('');
  const [quickWeight, setQuickWeight] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Estado para alerta de duplicidade na inserção rápida (BDD Cenários 1, 2 e 3)
  const [duplicateCandidate, setDuplicateCandidate] = useState<DuplicateCandidate | null>(null);
  const [duplicateCandidates, setDuplicateCandidates] = useState<DuplicateCandidate[]>([]);
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [pendingQuickEntry, setPendingQuickEntry] = useState<{
    name: string;
    cost: number;
    weight: number;
  } | null>(null);

  // Detecção em tempo real para alerta ao digitar na barra rápida
  const liveQuickDuplicates = useMemo(() => {
    if (!quickName.trim() || quickName.trim().length < 3) return [];
    return detectDuplicateIngredients(quickName, ingredients);
  }, [quickName, ingredients]);

  // Helper de normalização: minúsculas, remoção de acentos/diacríticos e espaços extras
  const normalizeText = (text: string = ''): string =>
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  // Mapeamento canônico flexível para categorias (açúcares, bases, água, laticínios, embalagens...)
  const isCategoryMatch = (itemCat: string = '', filterCat: string = ''): boolean => {
    if (!filterCat || filterCat === 'Todos') return true;

    const normItem = normalizeText(itemCat);
    const normFilter = normalizeText(filterCat);

    if (normItem === normFilter) return true;

    // Família Açúcares & Bases (compatível com "Açúcares", "Açúcar", "Açúcares/Bases", "Bases", "Acucares")
    const isFilterSugar = normFilter.includes('acucar') || normFilter.includes('base');
    const isItemSugar = normItem.includes('acucar') || normItem.includes('base');
    if (isFilterSugar && isItemSugar) return true;

    // Família Água
    const isFilterWater = normFilter.includes('agua') || normFilter.includes('liquido');
    const isItemWater = normItem.includes('agua') || normItem.includes('liquido');
    if (isFilterWater && isItemWater) return true;

    // Família Laticínios
    const isFilterDairy = normFilter.includes('latici') || normFilter.includes('leite');
    const isItemDairy = normItem.includes('latici') || normItem.includes('leite');
    if (isFilterDairy && isItemDairy) return true;

    // Família Pastas & Sabores
    const isFilterPastes = normFilter.includes('pasta') || normFilter.includes('sabor');
    const isItemPastes = normItem.includes('pasta') || normItem.includes('sabor');
    if (isFilterPastes && isItemPastes) return true;

    // Família Frutas
    const isFilterFruit = normFilter.includes('fruta') || normFilter.includes('polpa');
    const isItemFruit = normItem.includes('fruta') || normItem.includes('polpa');
    if (isFilterFruit && isItemFruit) return true;

    // Família Embalagens
    const isFilterPkg = normFilter.includes('embalag') || normFilter.includes('descart');
    const isItemPkg = normItem.includes('embalag') || normItem.includes('descart');
    if (isFilterPkg && isItemPkg) return true;

    return normItem.includes(normFilter) || normFilter.includes(normItem);
  };

  const categoryOptions = [
    { id: 'Todos', label: 'Todos' },
    { id: 'Água', label: '💧 Água' },
    { id: 'Laticínios', label: '🥛 Laticínios' },
    { id: 'Açúcares/Bases', label: '🍬 Açúcares & Bases' },
    { id: 'Pastas & Sabores', label: '🥜 Pastas & Sabores' },
    { id: 'Frutas', label: '🍓 Frutas' },
    { id: 'Embalagens', label: '📦 Embalagens' },
  ];

  // Contagem dinâmica de insumos por categoria para os botões de filtro
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Todos: ingredients.length };
    categoryOptions.forEach((cat) => {
      if (cat.id !== 'Todos') {
        counts[cat.id] = ingredients.filter((ing) => isCategoryMatch(ing.category, cat.id)).length;
      }
    });
    return counts;
  }, [ingredients]);

  // Filtro avançado e resiliente a acentos, plurais, categorias e busca por insumo
  const filtered = useMemo(() => {
    return ingredients.filter((ing) => {
      // 1. Validação de Categoria selecionada
      const matchCat = isCategoryMatch(ing.category, selectedCategory);
      if (!matchCat) return false;

      // 2. Se não houver termo de busca, passa diretamente
      if (!searchTerm.trim()) return true;

      const term = normalizeText(searchTerm);
      const name = normalizeText(ing.name);
      const cat = normalizeText(ing.category);
      const supplier = normalizeText(ing.brandOrSupplier);
      const pkg = normalizeText(ing.packageType);

      // Correspondência direta no Nome, Categoria, Fornecedor ou Embalagem
      if (
        name.includes(term) ||
        cat.includes(term) ||
        supplier.includes(term) ||
        pkg.includes(term)
      ) {
        return true;
      }

      // Sinônimos e variações de Açúcares & Bases (acucar, acucares, sacarose, dextrose, etc.)
      if (term.includes('acucar') || term.includes('base') || term.includes('doce') || term.includes('adoc')) {
        if (
          cat.includes('acucar') ||
          cat.includes('base') ||
          name.includes('acucar') ||
          name.includes('sacarose') ||
          name.includes('dextrose') ||
          name.includes('glicose') ||
          name.includes('frutose') ||
          name.includes('maltodextrina')
        ) {
          return true;
        }
      }

      // Sinônimos de Água
      if (term.includes('agua') && (cat.includes('agua') || name.includes('agua') || name.includes('filtrada'))) {
        return true;
      }

      // Sinônimos de Laticínios
      if (
        (term.includes('leite') || term.includes('latici')) &&
        (cat.includes('latici') || name.includes('leite') || name.includes('creme') || name.includes('nata'))
      ) {
        return true;
      }

      // Sinônimos de Embalagens
      if (
        (term.includes('embalag') || term.includes('copo') || term.includes('pazinha') || term.includes('tampa') || term.includes('pote') || term.includes('sacola')) &&
        (cat.includes('embalag') || name.includes('copo') || name.includes('pazinha') || name.includes('tampa') || name.includes('pote') || name.includes('sacola'))
      ) {
        return true;
      }

      return false;
    });
  }, [ingredients, selectedCategory, searchTerm]);

  // Aggregate metrics
  const totalStockValue = ingredients.reduce((sum, item) => sum + item.lastBatchCost, 0);
  const criticalCount = ingredients.filter(
    (item) => item.stockGrams <= item.minStockThresholdGrams
  ).length;
  const totalStockGrams = ingredients
    .filter((item) => item.category !== 'Embalagens')
    .reduce((sum, item) => sum + item.stockGrams, 0);
  const averageCostPerGram = totalStockGrams > 0 ? totalStockValue / totalStockGrams : 0.087;

  // Handle Quick Entry Add com detecção de homônimos / duplicidade (User Story: Gestor de Estoque)
  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    const cost = parseFloat(quickCost.replace(',', '.')) || 50;
    const weight = parseFloat(quickWeight.replace(',', '.')) || 1000;

    // Verificar se existe homônimo ou duplicidade de insumo
    const duplicates = detectDuplicateIngredients(quickName, ingredients);
    if (duplicates.length > 0) {
      setDuplicateCandidates(duplicates);
      setDuplicateCandidate(duplicates[0]);
      setPendingQuickEntry({ name: quickName.trim(), cost, weight });
      setIsDuplicateModalOpen(true);
      return;
    }

    onQuickAddIngredient(quickName, cost, weight);
    setToastMessage(`Insumo "${quickName}" adicionado com sucesso!`);
    setQuickName('');
    setQuickCost('');
    setQuickWeight('');
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Cenário 1: Unificar insumo idêntico e recalcular Custo Médio Ponderado (CMP)
  const handleUnifyDuplicate = (existing: Ingredient, updated: Ingredient) => {
    if (onSaveIngredient) {
      onSaveIngredient(updated);
    }
    const cmp = calculateWeightedAverageCost(
      existing.stockGrams,
      existing.costPerGram,
      pendingQuickEntry?.weight || 1000,
      pendingQuickEntry?.cost || 50
    );
    setToastMessage(
      `Saldo de "${existing.name}" unificado para ${(cmp.combinedWeightGrams / 1000).toFixed(1)} kg com Custo Médio Ponderado de ${formatBRL(cmp.weightedCostPerKg)}/kg!`
    );
    setIsDuplicateModalOpen(false);
    setDuplicateCandidate(null);
    setPendingQuickEntry(null);
    setQuickName('');
    setQuickCost('');
    setQuickWeight('');
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Cenário 2: Criar novo insumo devido a especificações nutricionais diferentes
  const handleCreateAsNewDuplicate = () => {
    if (pendingQuickEntry) {
      onQuickAddIngredient(
        pendingQuickEntry.name,
        pendingQuickEntry.cost,
        pendingQuickEntry.weight
      );
      setToastMessage(
        `Insumo "${pendingQuickEntry.name}" cadastrado como novo registro separado com sucesso.`
      );
    }
    setIsDuplicateModalOpen(false);
    setDuplicateCandidate(null);
    setPendingQuickEntry(null);
    setQuickName('');
    setQuickCost('');
    setQuickWeight('');
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Cenário 3: Cancelar a operação ao identificar duplicidade por engano
  const handleCancelDuplicate = () => {
    setIsDuplicateModalOpen(false);
    setDuplicateCandidate(null);
    setPendingQuickEntry(null);
    setToastMessage('Operação de entrada cancelada. Nenhum dado foi alterado no estoque ou catálogo.');
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Export full inventory spreadsheet
  const handleExportCSV = () => {
    const headers = [
      'ID',
      'Insumo',
      'Categoria',
      'Fornecedor/Marca',
      'Estoque (g)',
      'Capacidade Máx (g)',
      'Preço Pago Lote (R$)',
      'Custo por Grama (R$/g)',
      'Estoque Mínimo (g)',
      'Gorduras Totais (%)',
      'Cálcio (mg)',
      'Carboidratos (g)',
      'Proteínas (g)',
      'Sódio (mg)',
    ];

    const rows = ingredients.map((ing) => [
      ing.id,
      ing.name,
      ing.category,
      ing.brandOrSupplier,
      ing.stockGrams,
      ing.maxCapacityGrams,
      ing.lastBatchCost.toFixed(2),
      ing.costPerGram.toFixed(4),
      ing.minStockThresholdGrams,
      ing.totalFatPercentage ?? ing.fatPercentage ?? 0,
      ing.calciumMg ?? 0,
      ing.carbohydratesPercentage ?? 0,
      ing.proteinsPercentage ?? 0,
      ing.sodiumMg ?? 0,
    ]);

    exportToCSV(`Estoque_Insumos_Hale_Hana_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
  };

  return (
    <div className="space-y-5 w-full pb-24">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="p-3 bg-[#E6FAF7] border border-[#006B5F]/30 rounded-xl flex items-center justify-between text-xs font-bold text-[#006B5F] shadow-md animate-in slide-in-from-top">
          <span className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-base">check_circle</span>
            {toastMessage}
          </span>
          <button onClick={() => setToastMessage(null)}>
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Confirmation Modal for Deleting Ingredient */}
      {ingredientToDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-[#DAC1C2]/50 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-[#FFDAD6] text-[#BA1A1A] flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-2xl">delete_forever</span>
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-[#22191B]">Excluir Insumo?</h3>
              <p className="text-xs text-[#544244]">
                Deseja realmente remover <strong>{ingredientToDelete.name}</strong>? Este item será removido permanentemente do almoxarifado e das fichas técnicas.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIngredientToDelete(null)}
                className="flex-1 py-2 px-3 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteIngredient(ingredientToDelete.id);
                  setToastMessage(`Insumo "${ingredientToDelete.name}" excluído com sucesso.`);
                  setIngredientToDelete(null);
                  setTimeout(() => setToastMessage(null), 3000);
                }}
                className="flex-1 py-2 px-3 rounded-full bg-[#BA1A1A] text-white hover:bg-[#93000A] text-xs font-bold shadow-xs active:scale-95"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header + Action buttons */}
      <section className="px-1 pt-1">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[#98434F] text-xl">table_chart</span>
              <h2 className="text-lg md:text-xl font-bold text-[#22191B] tracking-tight">
                Planilha de Insumos
              </h2>
            </div>
            <p className="text-xs text-[#544244]">
              Cálculo automático de custo/g em tempo real
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleExportCSV}
              aria-label="Exportar CSV"
              className="h-9 px-3 rounded-lg border border-[#DAC1C2]/40 bg-white text-[#544244] hover:text-[#98434F] text-xs font-semibold flex items-center gap-1 active:scale-95 transition-all shadow-xs"
            >
              <span className="material-symbols-outlined text-base">ios_share</span>
              <span>CSV</span>
            </button>
            <button
              onClick={onOpenAddIngredient}
              title="Cadastrar insumo completo com especificações físico-químicas e nutricionais"
              className="h-9 bg-[#98434F] text-white hover:brightness-110 font-bold text-xs px-3.5 rounded-lg flex items-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">post_add</span>
              <span>+ Cadastro Completo</span>
            </button>
          </div>
        </div>

        {/* Resumo Rápido de Planilha (KPI Bar) */}
        <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#DAC1C2]/30 shadow-xs grid grid-cols-3 gap-1.5 sm:gap-2 text-center text-xs">
          <div className="bg-[#FFF0F2]/60 rounded-lg p-1.5 sm:p-2 border border-[#DAC1C2]/20 flex flex-col justify-between">
            <span className="text-[10px] sm:text-[11px] text-[#544244] block mb-0.5">Total Estoque</span>
            <span className="font-bold text-[#98434F] text-[11px] sm:text-sm md:text-base leading-tight block font-mono">
              {formatBRL(totalStockValue)}
            </span>
            <span className="text-[9px] sm:text-[10px] text-[#006B5F] font-semibold block mt-0.5">
              {ingredients.length} itens
            </span>
          </div>

          <div className="bg-[#FFF0F2]/60 rounded-lg p-1.5 sm:p-2 border border-[#DAC1C2]/20 flex flex-col justify-between">
            <span className="text-[10px] sm:text-[11px] text-[#544244] block mb-0.5">Média Geral</span>
            <span className="font-bold text-[#22191B] text-[11px] sm:text-sm md:text-base leading-tight block font-mono">
              R$ {averageCostPerGram.toFixed(3).replace('.', ',')}/g
            </span>
            <span className="text-[9px] sm:text-[10px] text-[#544244] font-medium block mt-0.5">ponderada</span>
          </div>

          <div className="bg-[#FFF0F2]/60 rounded-lg p-1.5 sm:p-2 border border-[#DAC1C2]/20 flex flex-col justify-between">
            <span className="text-[10px] sm:text-[11px] text-[#544244] block mb-0.5">Status Crítico</span>
            <span className="font-bold text-[#8E4B49] text-[11px] sm:text-sm md:text-base leading-tight block">
              {criticalCount} Reposição
            </span>
            <span className="text-[9px] sm:text-[10px] text-[#8E4B49] font-medium flex items-center justify-center gap-0.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E79692] animate-pulse shrink-0"></span>
              <span>Urgente</span>
            </span>
          </div>
        </div>
      </section>

      {/* Barra de Fórmula / Inserção Rápida de Linha */}
      <form
        onSubmit={handleQuickAdd}
        className="bg-white rounded-xl p-2.5 border border-[#F58D99]/60 shadow-xs space-y-2"
      >
        <div className="flex items-center gap-2 pb-1.5 border-b border-[#FBEAEC]">
          <span className="text-[#98434F] font-bold text-xs px-1.5 py-0.5 rounded bg-[#F58D99]/20 font-mono flex items-center gap-0.5 shrink-0">
            <span className="material-symbols-outlined text-[13px]">functions</span> fx
          </span>
          <span className="text-[11px] text-[#544244] font-mono truncate min-w-0">
            = CUSTO_PAGO / PESO_TOTAL_G
          </span>
          <span className="ml-auto text-[10px] bg-[#62FAE3]/30 text-[#006B5F] px-1.5 py-0.5 rounded font-bold shrink-0">
            Auto Calc
          </span>
        </div>

        <div className="grid grid-cols-12 gap-1.5 items-center">
          <div className="col-span-5 min-w-0">
            <input
              type="text"
              placeholder="Nome insumo..."
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              className="w-full h-8 px-2 bg-[#FFF0F2] text-xs rounded-lg border border-[#DAC1C2]/30 text-[#22191B] placeholder:text-[#877273] focus:outline-none focus:ring-1 focus:ring-[#98434F]"
            />
          </div>
          <div className="col-span-3 min-w-0">
            <input
              type="text"
              placeholder="R$ Lote"
              value={quickCost}
              onChange={(e) => setQuickCost(e.target.value)}
              className="w-full h-8 px-1.5 sm:px-2 bg-[#FFF0F2] text-xs font-mono rounded-lg border border-[#DAC1C2]/30 text-[#22191B] text-right placeholder:text-[#877273] focus:outline-none focus:ring-1 focus:ring-[#98434F]"
            />
          </div>
          <div className="col-span-2 min-w-0">
            <input
              type="text"
              placeholder="Peso g"
              value={quickWeight}
              onChange={(e) => setQuickWeight(e.target.value)}
              className="w-full h-8 px-1.5 sm:px-2 bg-[#FFF0F2] text-xs font-mono rounded-lg border border-[#DAC1C2]/30 text-[#22191B] text-right placeholder:text-[#877273] focus:outline-none focus:ring-1 focus:ring-[#98434F]"
            />
          </div>
          <button
            type="submit"
            aria-label="Dar entrada rápida"
            title="Lançar entrada rápida no estoque com cálculo automático de custo/g"
            className="col-span-2 h-8 bg-[#F58D99] text-[#712532] hover:brightness-105 active:scale-95 font-bold rounded-lg flex items-center justify-center gap-1 transition-all shadow-xs cursor-pointer text-xs"
          >
            <span className="material-symbols-outlined text-base">add_circle</span>
            <span className="hidden sm:inline">Entrada</span>
          </button>
        </div>

        {/* Live Duplicate Warning na Barra de Inserção Rápida */}
        {liveQuickDuplicates.length > 0 && (
          <div className="p-2.5 bg-[#FEF7EC] border border-[#F7C98B]/70 rounded-lg text-xs text-[#8A4A00] flex items-center gap-2 animate-in fade-in">
            <span className="material-symbols-outlined text-[#B25E00] text-base shrink-0">content_copy</span>
            <div className="flex-1 min-w-0">
              <span className="font-bold">Insumo(s) homônimo(s) em estoque: </span>
              {liveQuickDuplicates.map((d, idx) => (
                <span key={d.ingredient.id} className="font-semibold text-[#22191B]">
                  "{d.ingredient.name}" ({formatGrams(d.ingredient.stockGrams)}){idx < liveQuickDuplicates.length - 1 ? ', ' : ''}
                </span>
              ))}
              <span className="block text-[10px] text-[#8A4A00] mt-0.5">
                Ao confirmar, você poderá unificar o Custo Médio Ponderado (CMP) ou cadastrar separadamente.
              </span>
            </div>
          </div>
        )}
      </form>

      {/* Search Input & View Format Switcher */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#877273] text-lg">
            search
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar ingrediente, marca ou código..."
            className="w-full h-10 pl-9 pr-8 bg-white border border-[#DAC1C2]/40 rounded-xl text-xs text-[#22191B] placeholder:text-[#877273] focus:outline-none focus:ring-2 focus:ring-[#F58D99]/60 shadow-xs"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#877273] hover:text-[#22191B]"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          )}
        </div>

        {/* View Toggle Button */}
        <div className="flex items-center bg-white border border-[#DAC1C2]/40 rounded-xl p-0.5 shadow-xs shrink-0">
          <button
            onClick={() => setViewStyle('sheet')}
            title="Visualização em Planilha"
            className={`p-1.5 rounded-lg transition-colors ${
              viewStyle === 'sheet' ? 'bg-[#98434F] text-white shadow-xs' : 'text-[#544244]'
            }`}
          >
            <span className="material-symbols-outlined text-base">table_rows</span>
          </button>
          <button
            onClick={() => setViewStyle('cards')}
            title="Visualização em Cards Detalhados"
            className={`p-1.5 rounded-lg transition-colors ${
              viewStyle === 'cards' ? 'bg-[#98434F] text-white shadow-xs' : 'text-[#544244]'
            }`}
          >
            <span className="material-symbols-outlined text-base">grid_view</span>
          </button>
        </div>
      </div>

      {/* Category Filter Chips Horizontal Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs">
        {categoryOptions.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          const count = categoryCounts[cat.id] ?? 0;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(selectedCategory === cat.id ? 'Todos' : cat.id)}
              className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                isSelected
                  ? 'bg-[#F58D99] text-[#712532] shadow-xs ring-1 ring-[#98434F]/30'
                  : 'bg-white border border-[#DAC1C2]/40 text-[#544244] hover:bg-[#FBEAEC]'
              }`}
            >
              <span>{cat.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isSelected
                    ? 'bg-[#712532] text-white'
                    : 'bg-[#DAC1C2]/40 text-[#544244]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Indicador de Filtro Ativo com Botão Rápido de Limpeza */}
      {(selectedCategory !== 'Todos' || searchTerm.trim() !== '') && (
        <div className="flex items-center justify-between bg-[#FFF0F2] border border-[#F58D99]/40 px-3 py-1.5 rounded-lg text-xs animate-in fade-in">
          <div className="flex items-center gap-1.5 text-[#712532] font-medium flex-wrap">
            <span className="material-symbols-outlined text-sm text-[#98434F]">filter_alt</span>
            <span>Filtro ativo:</span>
            {selectedCategory !== 'Todos' && (
              <span className="bg-white px-2 py-0.5 rounded-md border border-[#DAC1C2]/50 font-bold text-[#98434F] text-[11px]">
                {categoryOptions.find((c) => c.id === selectedCategory)?.label || selectedCategory}
              </span>
            )}
            {searchTerm.trim() !== '' && (
              <span className="bg-white px-2 py-0.5 rounded-md border border-[#DAC1C2]/50 font-bold text-[#98434F] text-[11px]">
                "{searchTerm}"
              </span>
            )}
            <span className="text-[11px] text-[#544244]">({filtered.length} encontrados)</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedCategory('Todos');
              setSearchTerm('');
            }}
            className="text-[11px] font-bold text-[#BA1A1A] hover:underline flex items-center gap-0.5 cursor-pointer ml-2 shrink-0"
          >
            <span className="material-symbols-outlined text-xs">close</span>
            Limpar filtros
          </button>
        </div>
      )}

      {/* MAIN INVENTORY LIST: TABULAR SPREADSHEET OR CARDS */}
      {viewStyle === 'sheet' ? (
        <div className="bg-white border border-[#DAC1C2]/30 rounded-xl overflow-hidden shadow-xs">
          {/* Header da Planilha (Visível em telas maiores, compacto em mobile) */}
          <div className="hidden sm:grid bg-[#F5E4E7]/60 border-b border-[#DAC1C2]/30 grid-cols-12 text-[11px] font-bold text-[#544244] px-3 py-2.5 select-none items-center">
            <div className="col-span-4 flex items-center gap-0.5">
              <span>INSUMO</span>
              <span className="material-symbols-outlined text-xs text-[#98434F] shrink-0">
                arrow_drop_down
              </span>
            </div>
            <div className="col-span-2 text-right pr-2">PAGO (LOTE)</div>
            <div className="col-span-2 text-right pr-2 text-[#98434F] flex items-center justify-end gap-0.5">
              <span className="font-mono">fx</span>
              <span>CUSTO R$/G</span>
            </div>
            <div className="col-span-2 text-right pr-2">ESTOQUE</div>
            <div className="col-span-2 text-center">AÇÕES</div>
          </div>

          <div className="sm:hidden bg-[#F5E4E7]/60 border-b border-[#DAC1C2]/30 flex items-center justify-between text-[11px] font-bold text-[#544244] px-3 py-2 select-none">
            <span className="flex items-center gap-1">
              <span className="material-symbols-outlined text-sm text-[#98434F]">table_rows</span>
              PLANILHA DE INSUMOS ({filtered.length})
            </span>
            <span className="text-[10px] text-[#98434F] font-mono">Toque para editar</span>
          </div>

          {/* Linhas de Insumos */}
          {filtered.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3 bg-white">
              <div className="w-12 h-12 rounded-full bg-[#FFF0F2] text-[#98434F] flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-2xl">search_off</span>
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-[#22191B] text-sm">Nenhum insumo encontrado</h3>
                <p className="text-xs text-[#544244] max-w-sm mx-auto">
                  Não encontramos insumos correspondentes aos filtros aplicados
                  {selectedCategory !== 'Todos' ? ` na categoria "${categoryOptions.find(c => c.id === selectedCategory)?.label || selectedCategory}"` : ''}
                  {searchTerm ? ` com o termo "${searchTerm}"` : ''}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('Todos');
                  setSearchTerm('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#98434F] text-white text-xs font-bold rounded-lg shadow-xs hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">filter_alt_off</span>
                Limpar Filtros e Ver Todos ({ingredients.length})
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#DAC1C2]/25 text-xs">
            {filtered.map((item) => {
              const isPackaging = item.category === 'Embalagens';
              const isCritical = item.stockGrams <= item.minStockThresholdGrams;
              const capPercent = Math.min(
                100,
                Math.round((item.stockGrams / item.maxCapacityGrams) * 100)
              );

              return (
                <div
                  key={item.id}
                  onClick={() => onRestock(item)}
                  className={`p-2.5 sm:px-3 sm:py-2.5 transition-colors cursor-pointer group ${
                    isCritical
                      ? 'bg-[#FFF3E6]/40 hover:bg-[#FFF3E6]/80 ring-1 ring-inset ring-[#E67E22]/30'
                      : 'hover:bg-[#FFF0F2]/40'
                  }`}
                >
                  {/* Layout Desktop/Tablet (>= 640px): 12 Colunas na mesma linha */}
                  <div className="hidden sm:grid sm:grid-cols-12 items-center gap-1">
                    <div className="col-span-4 pr-2 min-w-0">
                      <div className="font-bold text-[#22191B] text-xs flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full flex-shrink-0 ${
                            isCritical ? 'bg-[#E67E22] animate-pulse' : 'bg-[#006B5F]'
                          }`}
                        ></span>
                        <span className="truncate">{item.name}</span>
                      </div>
                      <span className="text-[10px] text-[#544244] block truncate pl-3.5">
                        {isCritical ? (
                          <span className="text-[#E67E22] font-semibold flex items-center gap-0.5">
                            <span className="material-symbols-outlined text-[10px]">warning</span>
                            Reposição (mín {isPackaging ? `${Math.round(item.minStockThresholdGrams)} un` : `${item.minStockThresholdGrams}g`})
                          </span>
                        ) : (
                          <span>
                            {item.brandOrSupplier}
                            {isPackaging ? (
                              <span className="text-[#006B5F] font-medium ml-1">
                                • {item.packageType || 'Descartável'}
                              </span>
                            ) : item.unitQuantity && item.unitVolumeGrams ? (
                              <span className="text-[#006B5F] font-medium ml-1">
                                • {item.unitQuantity}un × {item.unitVolumeGrams}g
                              </span>
                            ) : null}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="col-span-2 text-right pr-2 font-mono text-xs text-[#22191B] font-semibold">
                      <div>{formatBRL(item.lastBatchCost)}</div>
                      {item.unitQuantity && !isPackaging ? (
                        <span className="text-[10px] text-[#006B5F] block font-mono font-normal">
                          ({formatBRL(item.lastBatchCost / item.unitQuantity)}/un)
                        </span>
                      ) : null}
                    </div>

                    <div className="col-span-2 text-right pr-2">
                      <span
                        className={`font-mono font-bold text-xs px-1.5 py-0.5 rounded border inline-block ${
                          isCritical
                            ? 'bg-[#F58D99]/30 text-[#98434F] border-[#F58D99]/60 shadow-2xs'
                            : 'bg-[#F58D99]/20 text-[#98434F] border-[#F58D99]/40'
                        }`}
                      >
                        {isPackaging
                          ? `${formatBRL(item.costPerGram)}/un`
                          : `R$ ${item.costPerGram.toFixed(4).replace('.', ',')}`}
                      </span>
                    </div>

                    <div className="col-span-2 text-right pr-2">
                      <span
                        className={`font-mono text-xs block ${
                          isCritical ? 'font-bold text-[#BA1A1A]' : 'font-semibold text-[#22191B]'
                        }`}
                      >
                        {isPackaging
                          ? `${Math.round(item.stockGrams).toLocaleString('pt-BR')} un`
                          : formatGrams(item.stockGrams)}
                      </span>
                      <span
                        className={`text-[10px] block ${
                          isCritical ? 'text-[#BA1A1A] font-bold' : 'text-[#006B5F] font-medium'
                        }`}
                      >
                        {capPercent}% cap
                      </span>
                    </div>

                    <div
                      className="col-span-2 flex items-center justify-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onRestock(item)}
                        title="Editar / Calibrar"
                        className="w-7 h-7 rounded-lg hover:bg-[#FBEAEC] text-[#544244] hover:text-[#98434F] flex items-center justify-center transition-colors active:scale-95"
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIngredientToDelete(item)}
                        title="Excluir Insumo"
                        className="w-7 h-7 rounded-lg hover:bg-[#FFDAD6] text-[#544244] hover:text-[#BA1A1A] flex items-center justify-center transition-colors active:scale-95"
                      >
                        <span className="material-symbols-outlined text-base">delete</span>
                      </button>
                    </div>
                  </div>

                  {/* Layout Mobile (< 640px): Cabeçalho + 3 Caixas Completas */}
                  <div className="sm:hidden space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-[#22191B] text-xs flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full flex-shrink-0 ${
                              isCritical ? 'bg-[#E67E22] animate-pulse' : 'bg-[#006B5F]'
                            }`}
                          ></span>
                          <span className="leading-snug">{item.name}</span>
                        </div>
                        <div className="text-[10px] text-[#544244] pl-3.5 mt-0.5">
                          {isCritical ? (
                            <span className="text-[#E67E22] font-semibold inline-flex items-center gap-0.5">
                              <span className="material-symbols-outlined text-[11px]">warning</span>
                              Reposição urgente (mín {isPackaging ? `${Math.round(item.minStockThresholdGrams)} un` : `${item.minStockThresholdGrams}g`})
                            </span>
                          ) : (
                            <span>
                              {item.brandOrSupplier}
                              {isPackaging ? (
                                <span className="text-[#006B5F] font-semibold ml-1">
                                  • {item.packageType || 'Descartável'}
                                </span>
                              ) : item.unitQuantity && item.unitVolumeGrams ? (
                                <span className="text-[#006B5F] font-semibold ml-1">
                                  • {item.unitQuantity}un × {item.unitVolumeGrams}g
                                </span>
                              ) : null}
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onRestock(item)}
                          title="Editar / Calibrar"
                          className="w-7 h-7 rounded-lg bg-[#FFF0F2] text-[#98434F] flex items-center justify-center active:scale-95"
                        >
                          <span className="material-symbols-outlined text-sm">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIngredientToDelete(item)}
                          title="Excluir Insumo"
                          className="w-7 h-7 rounded-lg bg-[#FFF0F2] text-[#BA1A1A] flex items-center justify-center active:scale-95"
                        >
                          <span className="material-symbols-outlined text-sm">delete</span>
                        </button>
                      </div>
                    </div>

                    {/* 3 Caixas de Valores Completos no Mobile */}
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/30 rounded-lg p-1.5 text-center">
                        <span className="text-[9px] uppercase font-bold text-[#877273] block">
                          Valor Pago
                        </span>
                        <span className="font-mono font-bold text-[11px] text-[#22191B] block mt-0.5">
                          {formatBRL(item.lastBatchCost)}
                        </span>
                        {item.unitQuantity && !isPackaging ? (
                          <span className="text-[9px] text-[#006B5F] font-mono block">
                            {formatBRL(item.lastBatchCost / item.unitQuantity)}/un
                          </span>
                        ) : null}
                      </div>

                      <div className="bg-[#FFF0F2]/80 border border-[#F58D99]/40 rounded-lg p-1.5 text-center">
                        <span className="text-[9px] uppercase font-bold text-[#98434F] block">
                          {isPackaging ? 'Custo / un' : 'Custo / g'}
                        </span>
                        <span className="font-mono font-bold text-[11px] text-[#98434F] block mt-0.5">
                          {isPackaging
                            ? `${formatBRL(item.costPerGram)}/un`
                            : `R$ ${item.costPerGram.toFixed(4).replace('.', ',')}`}
                        </span>
                      </div>

                      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/30 rounded-lg p-1.5 text-center">
                        <span className="text-[9px] uppercase font-bold text-[#877273] block">
                          Estoque
                        </span>
                        <span
                          className={`font-mono font-bold text-[11px] block mt-0.5 ${
                            isCritical ? 'text-[#BA1A1A]' : 'text-[#22191B]'
                          }`}
                        >
                          {isPackaging
                            ? `${Math.round(item.stockGrams).toLocaleString('pt-BR')} un`
                            : formatGrams(item.stockGrams)}
                        </span>
                        <span
                          className={`text-[9px] block ${
                            isCritical ? 'text-[#BA1A1A] font-bold' : 'text-[#006B5F] font-semibold'
                          }`}
                        >
                          {capPercent}% cap
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}

          {/* Rodapé Somatório da Planilha */}
          <div className="bg-[#F5E4E7]/80 p-2.5 sm:px-3 border-t-2 border-[#DAC1C2]/40">
            <div className="hidden sm:grid sm:grid-cols-12 items-center text-xs font-bold text-[#22191B]">
              <div className="col-span-4 flex items-center gap-1">
                <span className="material-symbols-outlined text-sm text-[#98434F]">functions</span>
                <span>TOTAL ({filtered.length} exibidos)</span>
              </div>
              <div className="col-span-2 text-right pr-2 font-mono text-[#98434F]">
                {formatBRL(filtered.reduce((sum, i) => sum + i.lastBatchCost, 0))}
              </div>
              <div className="col-span-2 text-right pr-2 font-mono text-[#98434F] text-[11px]">
                Média: R$ {averageCostPerGram.toFixed(3).replace('.', ',')}
              </div>
              <div className="col-span-2 text-right pr-2 font-mono text-[#22191B]">
                {formatGrams(filtered.reduce((sum, i) => sum + i.stockGrams, 0))}
              </div>
              <div className="col-span-2"></div>
            </div>

            <div className="sm:hidden flex items-center justify-between text-xs font-bold text-[#22191B]">
              <span className="flex items-center gap-1 text-[#98434F]">
                <span className="material-symbols-outlined text-sm">functions</span>
                TOTAL ({filtered.length} itens):
              </span>
              <div className="text-right font-mono">
                <span className="text-[#98434F] block">
                  {formatBRL(filtered.reduce((sum, i) => sum + i.lastBatchCost, 0))}
                </span>
                <span className="text-[10px] text-[#544244] block">
                  Estoque: {formatGrams(filtered.reduce((sum, i) => sum + i.stockGrams, 0))}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 px-4 text-center space-y-3 bg-white rounded-xl border border-[#DAC1C2]/30 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-[#FFF0F2] text-[#98434F] flex items-center justify-center mx-auto">
            <span className="material-symbols-outlined text-2xl">search_off</span>
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-[#22191B] text-sm">Nenhum insumo encontrado</h3>
            <p className="text-xs text-[#544244] max-w-sm mx-auto">
              Não encontramos insumos correspondentes aos filtros aplicados
              {selectedCategory !== 'Todos' ? ` na categoria "${categoryOptions.find(c => c.id === selectedCategory)?.label || selectedCategory}"` : ''}
              {searchTerm ? ` com o termo "${searchTerm}"` : ''}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('Todos');
              setSearchTerm('');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#98434F] text-white text-xs font-bold rounded-lg shadow-xs hover:brightness-110 active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">filter_alt_off</span>
            Limpar Filtros e Ver Todos ({ingredients.length})
          </button>
        </div>
      ) : (
        /* CARDS VIEW WITH TANK PROGRESS METERS */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((item) => {
            const isCritical = item.stockGrams <= item.minStockThresholdGrams;
            const capPercent = Math.min(
              100,
              Math.round((item.stockGrams / item.maxCapacityGrams) * 100)
            );

            return (
              <article
                key={item.id}
                className={`bg-white border rounded-xl p-3.5 shadow-xs hover:shadow-md transition-shadow overflow-hidden ${
                  isCritical ? 'border-2 border-[#F58D99]/60' : 'border-[#DAC1C2]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-[#FFF0F2] flex items-center justify-center text-[#98434F] border border-[#DAC1C2]/20 shrink-0">
                      <span className="material-symbols-outlined text-xl">
                        {item.category === 'Água'
                          ? 'water_drop'
                          : item.category === 'Laticínios'
                          ? 'local_drink'
                          : item.category === 'Frutas'
                          ? 'nutrition'
                          : item.category === 'Embalagens'
                          ? 'takeout_dining'
                          : 'egg_alt'}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-xs md:text-sm font-bold text-[#22191B] truncate">{item.name}</h3>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                            isCritical
                              ? 'bg-[#FFF3E6] text-[#E67E22]'
                              : 'bg-[#E6FAF7] text-[#006B5F]'
                          }`}
                        >
                          {isCritical ? 'Nível Baixo' : 'Normal'}
                        </span>
                      </div>
                      <p className="text-xs text-[#544244] truncate">
                        {item.category} • {item.brandOrSupplier}
                        {item.unitQuantity && item.unitVolumeGrams ? (
                          <span className="text-[#006B5F] font-semibold ml-1">
                            • {item.unitQuantity}un ({item.unitVolumeGrams}g/un)
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>

                    <div className="bg-[#FFF0F2] text-right px-2 py-1.5 rounded-lg border border-[#DAC1C2]/20 shrink-0">
                      <span className="text-[10px] text-[#544244] block leading-none">
                        {item.category === 'Embalagens' ? 'Custo/un' : 'Custo/g'}
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold text-[#98434F] block mt-0.5 font-mono">
                        {item.category === 'Embalagens'
                          ? `${formatBRL(item.costPerGram)}/un`
                          : `R$ ${item.costPerGram.toFixed(4).replace('.', ',')}`}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#FBEAEC] grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[#544244] text-[11px] block">
                        {item.category === 'Embalagens' ? 'Estoque (Unidades):' : 'Volume em Estoque:'}
                      </span>
                      <span
                        className={`font-semibold font-mono ${
                          isCritical ? 'text-[#BA1A1A] font-bold' : 'text-[#22191B]'
                        }`}
                      >
                        {item.category === 'Embalagens'
                          ? `${Math.round(item.stockGrams).toLocaleString('pt-BR')} un`
                          : formatGrams(item.stockGrams)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[#544244] text-[11px] block">Preço pago (Lote):</span>
                      <span className="text-[#22191B] font-semibold font-mono">
                        {formatBRL(item.lastBatchCost)}
                      </span>
                      {item.unitQuantity && item.category !== 'Embalagens' ? (
                        <span className="text-[10px] text-[#006B5F] block font-mono">
                          ({formatBRL(item.lastBatchCost / item.unitQuantity)}/un)
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {item.category !== 'Embalagens' && (item.carbohydratesPercentage !== undefined || item.proteinsPercentage !== undefined || item.totalFatPercentage !== undefined || item.calciumMg !== undefined) ? (
                    <div className="mt-2 text-[10px] text-[#006B5F] bg-[#E6FAF7] px-2 py-1 rounded-md font-mono flex items-center justify-between border border-[#006B5F]/15 flex-wrap gap-1">
                      <span className="font-bold flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">nutrition</span>
                        ANVISA/100g:
                      </span>
                      <span>
                        {item.totalFatPercentage ?? item.fatPercentage ?? 0}g Gord • {item.carbohydratesPercentage ?? 0}g Carb • {item.proteinsPercentage ?? 0}g Prot{item.calciumMg ? ` • ${item.calciumMg}mg Ca` : ''} • {item.sodiumMg ?? 0}mg Na
                      </span>
                    </div>
                  ) : null}

                  {/* Capacity Progress Bar */}
                  <div className="mt-2.5">
                    <div className="flex justify-between items-center text-[11px] text-[#544244] mb-1">
                      <span>Nível de reserva técnica</span>
                      <span
                        className={`font-bold ${isCritical ? 'text-[#BA1A1A]' : 'text-[#006B5F]'}`}
                      >
                        {capPercent}% ({item.category === 'Embalagens'
                          ? `${Math.round(item.stockGrams).toLocaleString('pt-BR')} un / ${Math.round(item.maxCapacityGrams).toLocaleString('pt-BR')} un`
                          : `${formatGrams(item.stockGrams)} / ${formatGrams(item.maxCapacityGrams)}`})
                      </span>
                    </div>
                  <div className="w-full h-2 bg-[#FBEAEC] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCritical ? 'bg-[#E67E22]' : 'bg-[#006B5F]'
                      }`}
                      style={{ width: `${capPercent}%` }}
                    ></div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between pt-2 border-t border-[#FBEAEC]">
                  <button
                    type="button"
                    onClick={() => setIngredientToDelete(item)}
                    className="px-2.5 py-1 rounded-full text-[#BA1A1A] hover:bg-[#FFDAD6] text-xs font-bold transition-all flex items-center gap-1 active:scale-95"
                  >
                    <span className="material-symbols-outlined text-sm">delete</span>
                    <span>Excluir</span>
                  </button>
                  <button
                    onClick={() => onRestock(item)}
                    className="px-3 py-1 rounded-full bg-[#FFF0F2] text-[#98434F] hover:bg-[#98434F] hover:text-white border border-[#DAC1C2]/30 text-xs font-bold transition-all active:scale-95"
                  >
                    Calibrar / Repor Insumo
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Craft Note Card */}
      <section className="p-3.5 rounded-xl bg-[#FFF0F2]/70 border border-[#DAC1C2]/30 flex items-center gap-3">
        <div className="w-11 h-11 rounded-full overflow-hidden flex-shrink-0 border-2 border-[#F58D99]/60 shadow-xs bg-white">
          <img
            src="/logo.svg"
            alt="Padrão Artesanal Hale Hana"
            className="w-full h-full object-contain rounded-full"
            onError={(e) => {
              e.currentTarget.src = '/logo.png';
            }}
            referrerPolicy="no-referrer"
          />
        </div>
        <div>
          <h4 className="text-xs font-bold text-[#22191B]">Padrão Artesanal Hale Hana</h4>
          <p className="text-xs text-[#544244] leading-snug">
            Cada grama é balanceada para garantir textura perfeita a -13°C.
          </p>
        </div>
      </section>

      {/* Modal de Detecção e Resolução de Duplicidade (Inserção Rápida) */}
      {(duplicateCandidate || duplicateCandidates.length > 0) && pendingQuickEntry && (
        <DuplicateIngredientModal
          isOpen={isDuplicateModalOpen}
          candidate={duplicateCandidate}
          candidates={duplicateCandidates}
          newIngredient={{
            name: pendingQuickEntry.name,
            costPerGram:
              pendingQuickEntry.weight > 0
                ? pendingQuickEntry.cost / pendingQuickEntry.weight
                : 0.05,
            lastBatchCost: pendingQuickEntry.cost,
            stockGrams: pendingQuickEntry.weight,
            category:
              (duplicateCandidate || duplicateCandidates[0])?.ingredient.category || 'Laticínios',
          }}
          newWeightGrams={pendingQuickEntry.weight}
          newTotalCost={pendingQuickEntry.cost}
          onUnifyWithExisting={handleUnifyDuplicate}
          onCreateAsNew={handleCreateAsNewDuplicate}
          onCancel={handleCancelDuplicate}
        />
      )}
    </div>
  );
};
