import React, { useState, useMemo } from 'react';
import { Ingredient } from '../types';
import { formatBRL, formatGrams, exportToCSV } from '../utils/gelatoMath';

interface InventoryViewProps {
  ingredients: Ingredient[];
  onOpenAddIngredient: () => void;
  onRestock: (ingredient: Ingredient) => void;
  onDeleteIngredient: (id: string) => void;
  onQuickAddIngredient: (name: string, lotCost: number, weightGrams: number) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  ingredients,
  onOpenAddIngredient,
  onRestock,
  onDeleteIngredient,
  onQuickAddIngredient,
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

  const categories = [
    'Todos',
    'Água',
    'Laticínios',
    'Açúcares/Bases',
    'Pastas & Sabores',
    'Frutas',
    'Embalagens',
  ];

  // Filtered ingredients
  const filtered = useMemo(() => {
    return ingredients.filter((ing) => {
      const matchCat =
        selectedCategory === 'Todos' || ing.category === selectedCategory;
      const matchSearch =
        searchTerm === '' ||
        ing.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ing.brandOrSupplier.toLowerCase().includes(searchTerm.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [ingredients, selectedCategory, searchTerm]);

  // Aggregate metrics
  const totalStockValue = ingredients.reduce((sum, item) => sum + item.lastBatchCost, 0);
  const criticalCount = ingredients.filter(
    (item) => item.stockGrams <= item.minStockThresholdGrams
  ).length;
  const totalStockGrams = ingredients.reduce((sum, item) => sum + item.stockGrams, 0);
  const averageCostPerGram = totalStockGrams > 0 ? totalStockValue / totalStockGrams : 0.087;

  // Handle Quick Entry Add
  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    const cost = parseFloat(quickCost.replace(',', '.')) || 50;
    const weight = parseFloat(quickWeight.replace(',', '.')) || 1000;

    onQuickAddIngredient(quickName, cost, weight);
    setToastMessage(`Insumo "${quickName}" adicionado com sucesso!`);
    setQuickName('');
    setQuickCost('');
    setQuickWeight('');
    setTimeout(() => setToastMessage(null), 3000);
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
              className="h-9 bg-[#98434F] text-white hover:brightness-110 font-bold text-xs px-3.5 rounded-lg flex items-center gap-1 shadow-xs active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-base">add</span>
              <span>Insumo</span>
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
            aria-label="Inserir linha rápida"
            className="col-span-2 h-8 bg-[#F58D99] text-[#712532] hover:brightness-105 active:scale-95 font-bold rounded-lg flex items-center justify-center transition-all shadow-xs"
          >
            <span className="material-symbols-outlined text-lg">add_circle</span>
          </button>
        </div>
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
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap transition-all ${
                isSelected
                  ? 'bg-[#F58D99] text-[#712532] shadow-xs'
                  : 'bg-white border border-[#DAC1C2]/40 text-[#544244] hover:bg-[#FBEAEC]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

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
          <div className="divide-y divide-[#DAC1C2]/25 text-xs">
            {filtered.map((item) => {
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
                            Reposição (mín {item.minStockThresholdGrams}g)
                          </span>
                        ) : (
                          <span>
                            {item.brandOrSupplier}
                            {item.unitQuantity && item.unitVolumeGrams ? (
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
                      {item.unitQuantity ? (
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
                        R$ {item.costPerGram.toFixed(4).replace('.', ',')}
                      </span>
                    </div>

                    <div className="col-span-2 text-right pr-2">
                      <span
                        className={`font-mono text-xs block ${
                          isCritical ? 'font-bold text-[#BA1A1A]' : 'font-semibold text-[#22191B]'
                        }`}
                      >
                        {formatGrams(item.stockGrams)}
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

                  {/* Layout Mobile (< 640px): Cabeçalho + 3 Caixas Completas sem cortar nenhum dígito */}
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
                              Reposição urgente (mín {item.minStockThresholdGrams}g)
                            </span>
                          ) : (
                            <span>
                              {item.brandOrSupplier}
                              {item.unitQuantity && item.unitVolumeGrams ? (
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
                        {item.unitQuantity ? (
                          <span className="text-[9px] text-[#006B5F] font-mono block">
                            {formatBRL(item.lastBatchCost / item.unitQuantity)}/un
                          </span>
                        ) : null}
                      </div>

                      <div className="bg-[#FFF0F2]/80 border border-[#F58D99]/40 rounded-lg p-1.5 text-center">
                        <span className="text-[9px] uppercase font-bold text-[#98434F] block">
                          Custo / g
                        </span>
                        <span className="font-mono font-bold text-[11px] text-[#98434F] block mt-0.5">
                          R$ {item.costPerGram.toFixed(4).replace('.', ',')}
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
                          {formatGrams(item.stockGrams)}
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
                    <span className="text-[10px] text-[#544244] block leading-none">Custo/g</span>
                    <span className="text-[11px] sm:text-xs font-bold text-[#98434F] block mt-0.5 font-mono">
                      R$ {item.costPerGram.toFixed(4).replace('.', ',')}
                    </span>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#FBEAEC] grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[#544244] text-[11px] block">Volume em Estoque:</span>
                    <span
                      className={`font-semibold font-mono ${
                        isCritical ? 'text-[#BA1A1A] font-bold' : 'text-[#22191B]'
                      }`}
                    >
                      {formatGrams(item.stockGrams)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[#544244] text-[11px] block">Preço pago (Lote):</span>
                    <span className="text-[#22191B] font-semibold font-mono">
                      {formatBRL(item.lastBatchCost)}
                    </span>
                    {item.unitQuantity ? (
                      <span className="text-[10px] text-[#006B5F] block font-mono">
                        ({formatBRL(item.lastBatchCost / item.unitQuantity)}/un)
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Capacity Progress Bar */}
                <div className="mt-2.5">
                  <div className="flex justify-between items-center text-[11px] text-[#544244] mb-1">
                    <span>Nível de reserva técnica</span>
                    <span
                      className={`font-bold ${isCritical ? 'text-[#BA1A1A]' : 'text-[#006B5F]'}`}
                    >
                      {capPercent}% ({formatGrams(item.stockGrams)} / {formatGrams(item.maxCapacityGrams)})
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
    </div>
  );
};
