import React, { useState, useMemo } from 'react';
import {
  SalesFormat,
  FixedCostItem,
  VariableCostItem,
  Employee,
  FinancialBill,
  Recipe,
  SensitivityScenario,
} from '../types';
import { formatBRL } from '../utils/gelatoMath';
import { EditSalesFormatModal } from './EditSalesFormatModal';
import { EditEmployeeModal } from './EditEmployeeModal';
import { EditFixedCostModal } from './EditFixedCostModal';
import { EditTransactionModal } from './EditTransactionModal';
import { PayslipModal } from './PayslipModal';
import { AuthUser } from '../types';

interface CostingViewProps {
  initialSubTab?: string;
  recipes: Recipe[];
  formats: SalesFormat[];
  fixedCosts: FixedCostItem[];
  variableCosts: VariableCostItem[];
  employees: Employee[];
  bills: FinancialBill[];
  scenarios: SensitivityScenario[];
  currentUser?: AuthUser | null;
  onOpenAddTransaction: (type: 'PAGAR' | 'RECEBER') => void;
  onOpenAddEmployee: () => void;
  onOpenAddFixedCost: () => void;
  onPayBill: (billId: string) => void;
  onWhatsAppCharge: (bill: FinancialBill) => void;
  formatsReady: boolean;
  formatsSyncError: string;
  onRetryFormatsSync: () => void;
  onSaveFormats: (formats: SalesFormat[], create?: boolean) => Promise<void>;
  onDeleteFormat: (formatId: string) => Promise<void>;
  onSaveEmployee?: (employee: Employee) => void;
  onDeleteEmployee?: (employeeId: string) => void;
  onSaveFixedCost?: (cost: FixedCostItem) => void;
  onDeleteFixedCost?: (costId: string) => void;
  onSaveBill?: (bill: FinancialBill) => void;
  onDeleteBill?: (billId: string) => void;
}

export const CostingView: React.FC<CostingViewProps> = ({
  initialSubTab = 'formatos',
  recipes,
  formats,
  fixedCosts,
  variableCosts,
  employees,
  bills,
  scenarios,
  currentUser,
  onOpenAddTransaction,
  onOpenAddEmployee,
  onOpenAddFixedCost,
  onPayBill,
  onWhatsAppCharge,
  formatsReady,
  formatsSyncError,
  onRetryFormatsSync,
  onSaveFormats,
  onDeleteFormat,
  onSaveEmployee,
  onDeleteEmployee,
  onSaveFixedCost,
  onDeleteFixedCost,
  onSaveBill,
  onDeleteBill,
}) => {
  const [subTab, setSubTab] = useState<'formatos' | 'dre' | 'fluxo' | 'simulador'>(
    (initialSubTab as any) || 'formatos'
  );

  const isAdmin = currentUser?.roleType === 'admin';

  // Selected recipe for Formatos de Venda
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(recipes[0]?.id || '');
  const selectedRecipe = recipes.find((r) => r.id === selectedRecipeId) || recipes[0] || {
    id: 'rec-fallback',
    name: 'Gelato Tradicional',
    category: 'Padrão',
    targetBatchWeightGrams: 4500,
    tubCapacityLitres: 5,
    portionWeightGrams: 120,
    targetPortionPrice: 16.0,
    ingredients: [],
    maturationInstructions: '',
    targetTempCelsius: -13.5,
    realOverrunPercentage: 34.2,
  };

  // Modal states for Editing
  const [isEditFormatOpen, setIsEditFormatOpen] = useState(false);
  const [editingFormat, setEditingFormat] = useState<SalesFormat | null>(null);

  const [isEditEmployeeOpen, setIsEditEmployeeOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  const [isEditFixedCostOpen, setIsEditFixedCostOpen] = useState(false);
  const [editingFixedCost, setEditingFixedCost] = useState<FixedCostItem | null>(null);

  const [isEditBillOpen, setIsEditBillOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<FinancialBill | null>(null);

  // Payslip (Holerite) state
  const [isPayslipOpen, setIsPayslipOpen] = useState(false);
  const [payslipEmployee, setPayslipEmployee] = useState<Employee | null>(null);

  // Bill filters for Fluxo de Caixa
  const [billFilter, setBillFilter] = useState<'TODOS' | 'PAGAR' | 'RECEBER' | 'VENCIDOS'>('TODOS');
  const [selectedDay, setSelectedDay] = useState<string>('qua-12');

  // Simulator state
  const [simRecipeId, setSimRecipeId] = useState<string>(recipes[0]?.id || '');
  const simRecipe = recipes.find((r) => r.id === simRecipeId) || recipes[0] || selectedRecipe;

  const [activeScenarioId, setActiveScenarioId] = useState<string>('scen-dairy');
  const activeScenario =
    scenarios.find((s) => s.id === activeScenarioId) ||
    scenarios[0] || {
      id: 'scen-dairy',
      name: 'Alta Laticínios +15%',
      dairyHikePercent: 15,
      nutPasteHikePercent: 0,
      sugarsHikePercent: 0,
      packagingHikePercent: 5,
      projectedCostImpactMonthly: 1685,
      averageMarginDeltaPP: -4.5,
      recommendationNote: 'Ajuste sugerido de R$ 1,00 a R$ 2,00 nos formatos médios e viagens.',
    };

  const [sliderDairy, setSliderDairy] = useState<number>(activeScenario.dairyHikePercent);
  const [sliderNuts, setSliderNuts] = useState<number>(activeScenario.nutPasteHikePercent);
  const [sliderCream, setSliderCream] = useState<number>(12);
  const [formatsPending, setFormatsPending] = useState(false);
  const [formatActionError, setFormatActionError] = useState('');
  const [simToast, setSimToast] = useState<string | null>(null);

  // ==============================================================
  // DRE CALCULATIONS (DYNAMIC)
  // ==============================================================
  const totalFixedCosts = useMemo(
    () => fixedCosts.reduce((sum, item) => sum + item.amount, 0),
    [fixedCosts]
  );

  const totalPayroll = useMemo(
    () => employees.reduce((sum, emp) => sum + emp.baseSalaryWithTaxes, 0),
    [employees]
  );

  const totalVariableCosts = useMemo(
    () => variableCosts.reduce((sum, item) => sum + item.amount, 0),
    [variableCosts]
  );

  const totalMonthlyOutlay = totalFixedCosts + totalPayroll + totalVariableCosts;
  const fixedCostsPercent =
    totalMonthlyOutlay > 0 ? ((totalFixedCosts / totalMonthlyOutlay) * 100).toFixed(1) : '45.0';

  // Break-even based on average portion margin (~R$ 13,50)
  const estimatedBreakEvenUnits = Math.max(
    500,
    Math.round((totalFixedCosts + totalPayroll) / 13.5)
  );

  // Totals for Fluxo de Caixa
  const aReceberTotal = useMemo(
    () =>
      bills
        .filter((b) => b.type === 'RECEBER')
        .reduce((sum, b) => sum + b.amount, 0),
    [bills]
  );

  const aPagarTotal = useMemo(
    () =>
      bills
        .filter((b) => b.type === 'PAGAR')
        .reduce((sum, b) => sum + b.amount, 0),
    [bills]
  );

  const saldoPrevisto = aReceberTotal - aPagarTotal;

  // Filter bills
  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (billFilter === 'PAGAR') return b.type === 'PAGAR';
      if (billFilter === 'RECEBER') return b.type === 'RECEBER';
      if (billFilter === 'VENCIDOS')
        return b.status === 'Atrasado' || b.status === 'Vence Hoje';
      return true;
    });
  }, [bills, billFilter]);

  const handleScenarioChange = (id: string) => {
    setActiveScenarioId(id);
    const scen = scenarios.find((s) => s.id === id);
    if (scen) {
      setSliderDairy(scen.dairyHikePercent);
      setSliderNuts(scen.nutPasteHikePercent);
      setSliderCream(scen.dairyHikePercent > 0 ? Math.max(0, scen.dairyHikePercent - 3) : 0);
    }
  };

  // ==============================================================
  // SIMULATOR CALCULATIONS CONNECTED TO CATALOG (RECIPES + FORMATS)
  // ==============================================================
  // Calculate simulated cost per gram based on selected recipe's ingredients and sliders
  const { originalCostPerGram, simulatedCostPerGram } = useMemo(() => {
    if (!simRecipe || !simRecipe.ingredients || simRecipe.ingredients.length === 0) {
      const baseCost = 0.0138;
      const simCost = baseCost * (1 + (sliderDairy * 0.4 + sliderCream * 0.3 + sliderNuts * 0.3) / 100);
      return { originalCostPerGram: baseCost, simulatedCostPerGram: simCost };
    }

    let origTotalCost = 0;
    let simTotalCost = 0;
    let totalWeight = 0;

    simRecipe.ingredients.forEach((ing) => {
      totalWeight += ing.weightGrams;
      origTotalCost += ing.weightGrams * ing.costPerGram;

      let hikeFactor = 1.0;
      const ingNameLower = ing.name.toLowerCase();

      if (ingNameLower.includes('creme') || ingNameLower.includes('nata')) {
        hikeFactor += sliderCream / 100;
      } else if (
        ingNameLower.includes('leite') ||
        ingNameLower.includes('lácteo') ||
        ingNameLower.includes('iogurte')
      ) {
        hikeFactor += sliderDairy / 100;
      } else if (
        ing.isSpecialty ||
        ingNameLower.includes('pistache') ||
        ingNameLower.includes('avelã') ||
        ingNameLower.includes('chocolate') ||
        ingNameLower.includes('cacau') ||
        ingNameLower.includes('pasta')
      ) {
        hikeFactor += sliderNuts / 100;
      }

      simTotalCost += ing.weightGrams * ing.costPerGram * hikeFactor;
    });

    const origG = totalWeight > 0 ? origTotalCost / totalWeight : 0.0138;
    const simG = totalWeight > 0 ? simTotalCost / totalWeight : origG * 1.1;

    return { originalCostPerGram: origG, simulatedCostPerGram: simG };
  }, [simRecipe, sliderDairy, sliderCream, sliderNuts]);

  // Projected impact across all catalog formats
  const simulatedFormatsImpact = useMemo(() => {
    return formats.map((fmt) => {
      const origGelatoCost = fmt.portionGrams * originalCostPerGram;
      const simGelatoCost = fmt.portionGrams * simulatedCostPerGram;

      const costBefore = Number((origGelatoCost + fmt.packagingCost).toFixed(2));
      const costAfter = Number((simGelatoCost + fmt.packagingCost).toFixed(2));

      const marginBefore = fmt.marginPercentage;
      const marginAfter =
        fmt.currentPrice > 0
          ? Number((((fmt.currentPrice - costAfter) / fmt.currentPrice) * 100).toFixed(1))
          : 0;

      const deltaMargin = (marginAfter - marginBefore).toFixed(1);

      // Price required to maintain original margin
      const targetMarginDecimal = Math.min(0.9, marginBefore / 100);
      const suggestedPrice =
        targetMarginDecimal < 1
          ? Number((costAfter / (1 - targetMarginDecimal)).toFixed(2))
          : fmt.currentPrice;

      return {
        format: fmt,
        costBefore,
        costAfter,
        marginBefore,
        marginAfter,
        deltaMargin,
        suggestedPrice,
      };
    });
  }, [formats, originalCostPerGram, simulatedCostPerGram]);

  // Average margins for Simulator Bento Grid
  const simAverageMarginBefore = useMemo(() => {
    if (simulatedFormatsImpact.length === 0) return 41.7;
    const sum = simulatedFormatsImpact.reduce((acc, f) => acc + f.marginBefore, 0);
    return Number((sum / simulatedFormatsImpact.length).toFixed(1));
  }, [simulatedFormatsImpact]);

  const simAverageMarginAfter = useMemo(() => {
    if (simulatedFormatsImpact.length === 0) return 37.2;
    const sum = simulatedFormatsImpact.reduce((acc, f) => acc + f.marginAfter, 0);
    return Number((sum / simulatedFormatsImpact.length).toFixed(1));
  }, [simulatedFormatsImpact]);

  const simMarginDeltaPP = (simAverageMarginAfter - simAverageMarginBefore).toFixed(1);

  // Projected monthly impact (estimate based on 1.250kg production/month)
  const projectedMonthlyCPVImpact = useMemo(() => {
    const costPerGramDelta = Math.max(0, simulatedCostPerGram - originalCostPerGram);
    return Math.round(costPerGramDelta * 1250000); // 1.250 kg in grams
  }, [simulatedCostPerGram, originalCostPerGram]);

  const updateFormats = async (action: () => Promise<void>) => {
    if (!formatsReady || formatsPending) return false;
    setFormatsPending(true);
    setFormatActionError('');
    try {
      await action();
      return true;
    } catch (error) {
      console.error('Erro ao atualizar formatos de venda:', error);
      setFormatActionError('Não foi possível atualizar os formatos de venda. Tente novamente.');
      return false;
    } finally {
      setFormatsPending(false);
    }
  };

  const handleApplySuggestedPrices = async () => {
    const updatedFormats = simulatedFormatsImpact.map((item): SalesFormat => ({
      ...item.format,
      currentPrice: item.suggestedPrice,
      suggestedPrice: item.suggestedPrice,
      totalCost: item.costAfter,
      marginPercentage: item.marginBefore,
      grossProfit: Number((item.suggestedPrice - item.costAfter).toFixed(2)),
    }));

    if (await updateFormats(() => onSaveFormats(updatedFormats))) {
      setSimToast(`Preços atualizados para ${updatedFormats.length} formatos do catálogo.`);
      setTimeout(() => setSimToast(null), 4000);
    }
  };

  const closeFormatEditor = () => {
    setIsEditFormatOpen(false);
    setEditingFormat(null);
    setFormatActionError('');
  };

  return (
    <div className="space-y-5 w-full pb-24">
      {formatsSyncError && (
        <p role="alert" className="text-sm text-red-700">
          {formatsSyncError}{' '}
          <button type="button" className="underline" onClick={onRetryFormatsSync}>Tentar novamente</button>
        </p>
      )}
      {!isEditFormatOpen && formatActionError && (
        <p role="alert" className="text-sm text-red-700">{formatActionError}</p>
      )}
      {/* Sub-Tabs Navigation Strip */}
      <div className="bg-[#FFF0F2] p-1.5 rounded-2xl flex items-center gap-1 overflow-x-auto no-scrollbar shadow-xs">
        <button
          onClick={() => setSubTab('formatos')}
          className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 ${
            subTab === 'formatos'
              ? 'bg-[#98434F] text-white shadow-xs'
              : 'text-[#544244] hover:text-[#98434F]'
          }`}
        >
          <span className="material-symbols-outlined text-sm">tune</span>
          <span>Formatos de Venda</span>
        </button>

        <button
          onClick={() => setSubTab('dre')}
          className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 ${
            subTab === 'dre'
              ? 'bg-[#98434F] text-white shadow-xs'
              : 'text-[#544244] hover:text-[#98434F]'
          }`}
        >
          <span className="material-symbols-outlined text-sm">domain</span>
          <span>DRE & Equipe</span>
        </button>

        <button
          onClick={() => setSubTab('fluxo')}
          className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 ${
            subTab === 'fluxo'
              ? 'bg-[#98434F] text-white shadow-xs'
              : 'text-[#544244] hover:text-[#98434F]'
          }`}
        >
          <span className="material-symbols-outlined text-sm">account_balance_wallet</span>
          <span>Pagar & Receber</span>
        </button>

        <button
          onClick={() => setSubTab('simulador')}
          className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 ${
            subTab === 'simulador'
              ? 'bg-[#98434F] text-white shadow-xs'
              : 'text-[#544244] hover:text-[#98434F]'
          }`}
        >
          <span className="material-symbols-outlined text-sm">candlestick_chart</span>
          <span>Simulador</span>
        </button>
      </div>

      {/* ==============================================================
          SUBTAB 1: FORMATOS DE VENDA & PRECIFICAÇÃO
      ============================================================== */}
      {subTab === 'formatos' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Flavor Selector & Batch Specs Card */}
          <section className="bg-white border border-[#DAC1C2]/30 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#006B5F]"></span>
                <label className="text-[11px] text-[#544244] font-bold tracking-wider uppercase">
                  Receita Base do Catálogo
                </label>
              </div>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FBEAEC] text-[#712532] font-semibold">
                {recipes.length} receitas cadastradas
              </span>
            </div>

            {/* Styled Selector */}
            <div className="relative mb-3">
              <select
                value={selectedRecipeId}
                onChange={(e) => setSelectedRecipeId(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-lg text-xs font-bold text-[#22191B] appearance-none focus:outline-none focus:ring-1 focus:ring-[#98434F]"
              >
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.category})
                  </option>
                ))}
              </select>
              <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#877273]">
                arrow_drop_down
              </span>
            </div>

            {/* Key Batch Metrics Grid */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-2 border-t border-[#F5E4E7]">
              <div className="bg-[#FFF0F2] rounded-lg p-1.5 sm:p-2 text-center">
                <span className="text-[10px] text-[#544244] block">Custo Insumo</span>
                <span className="text-[11px] sm:text-xs font-bold text-[#98434F] font-mono block">
                  R$ {originalCostPerGram.toFixed(4).replace('.', ',')}
                  <span className="text-[9px] font-normal text-[#544244]">/g</span>
                </span>
              </div>
              <div className="bg-[#FFF0F2] rounded-lg p-1.5 sm:p-2 text-center">
                <span className="text-[10px] text-[#544244] block">Overrun Real</span>
                <span className="text-[11px] sm:text-xs font-bold text-[#22191B] font-mono block">
                  {selectedRecipe.realOverrunPercentage || 34.2}%
                </span>
              </div>
              <div className="bg-[#FFF0F2] rounded-lg p-1.5 sm:p-2 text-center">
                <span className="text-[10px] text-[#544244] block">Temp. Cuba</span>
                <span className="text-[11px] sm:text-xs font-bold text-[#006B5F] font-mono block">
                  {selectedRecipe.targetTempCelsius || -13.5}°C
                </span>
              </div>
            </div>
          </section>

          {/* Section Header */}
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-sm font-bold text-[#22191B]">Formatos de Venda</h2>
              <p className="text-xs text-[#544244]">
                {formats.length} formatos com margem de contribuição direta
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditingFormat(null);
                  setFormatActionError('');
                  setIsEditFormatOpen(true);
                }}
                className="px-3 py-1.5 rounded-full bg-[#98434F] text-white text-xs font-bold shadow-xs hover:brightness-110 active:scale-95 transition-all flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">add</span>
                <span>+ Novo Formato</span>
              </button>
            </div>
          </div>

          {/* Formats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {formats.map((fmt) => (
              <article
                key={fmt.id}
                className={`rounded-xl p-4 shadow-xs transition-shadow relative group ${
                  fmt.isSpecialTub
                    ? 'bg-gradient-to-br from-white to-[#FFF0F2] border-2 border-[#F58D99]/40'
                    : 'bg-white border border-[#DAC1C2]/30 hover:shadow-md'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                        fmt.isSpecialTub
                          ? 'bg-[#98434F] text-white'
                          : 'bg-[#FBEAEC] text-[#98434F]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-xl">{fmt.icon}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-[#22191B]">{fmt.name}</h3>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F5E4E7] text-[#544244] font-semibold">
                          {fmt.portionGrams}g
                        </span>
                      </div>
                      <p className="text-xs text-[#544244]">{fmt.description}</p>
                    </div>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-[#E6FAF7] text-[#006B5F] font-bold">
                    {fmt.marginPercentage}% margem
                  </span>
                </div>

                {/* Sub-breakdown */}
                <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs bg-[#FFF8F8] p-3 rounded-lg border border-[#FBEAEC]">
                  <div>
                    <span className="text-[#544244] block">Gelato ({fmt.portionGrams}g):</span>
                    <span className="font-bold text-[#22191B] font-mono">
                      {formatBRL(fmt.gelatoCost)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#544244] block">{fmt.packagingName}:</span>
                    <span className="font-bold text-[#22191B] font-mono">
                      {formatBRL(fmt.packagingCost)}
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-[#F5E4E7]">
                    <span className="text-[#544244] block">Custo Total de Produção:</span>
                    <span className="font-bold text-[#BA1A1A] font-mono">
                      {formatBRL(fmt.totalCost)}
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-[#F5E4E7]">
                    <span className="text-[#544244] block">Lucro Bruto:</span>
                    <span className="font-bold text-[#006B5F] font-mono">
                      {formatBRL(fmt.grossProfit)}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between pt-1 border-t border-[#DAC1C2]/20">
                  <div>
                    <span className="text-[11px] text-[#544244] block">Preço de Venda Sugerido</span>
                    <span className="text-base font-bold text-[#98434F] font-mono">
                      {formatBRL(fmt.suggestedPrice)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFormat(fmt);
                      setFormatActionError('');
                      setIsEditFormatOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#FFF0F2] text-[#98434F] hover:bg-[#98434F] hover:text-white border border-[#DAC1C2]/40 text-xs font-bold transition-all flex items-center gap-1 active:scale-95 shadow-2xs"
                    title="Ajustar gramatura, preço, embalagem e margem"
                  >
                    <span className="material-symbols-outlined text-sm">tune</span>
                    <span>Ajustar</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ==============================================================
          SUBTAB 2: GESTÃO EMPRESARIAL, DRE & EQUIPE
      ============================================================== */}
      {subTab === 'dre' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Header Context */}
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-sm font-bold text-[#22191B]">Gestão Empresarial & DRE</h2>
              <p className="text-xs text-[#544244]">Demonstrativo e Gestão Operacional</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#62FAE3]/30 text-[#007165] text-xs font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#006B5F]"></span>
              Equilibrado
            </span>
          </div>

          {/* Resumo Executivo Mensal Bento Grid (DYNAMIC) */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider flex items-center gap-1">
              <span className="material-symbols-outlined text-base text-[#98434F]">analytics</span>
              Resumo DRE Mensal
            </h3>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {/* KPI 1: Custos Fixos */}
              <div className="bg-white p-3 rounded-xl border border-[#DAC1C2]/30 shadow-xs">
                <span className="text-[11px] text-[#544244] block">Custos Fixos</span>
                <span className="text-base font-bold text-[#22191B] font-mono">
                  {formatBRL(totalFixedCosts)}
                </span>
                <span className="text-[10px] text-[#006B5F] font-bold block mt-1">
                  {fixedCostsPercent}% do desembolso
                </span>
              </div>

              {/* KPI 2: Custos Variáveis */}
              <div className="bg-white p-3 rounded-xl border border-[#DAC1C2]/30 shadow-xs">
                <span className="text-[11px] text-[#544244] block">Custos Variáveis</span>
                <span className="text-base font-bold text-[#22191B] font-mono">
                  {formatBRL(totalVariableCosts)}
                </span>
                <span className="text-[10px] text-[#98434F] font-bold block mt-1">
                  ~26.2% est./faturamento
                </span>
              </div>

              {/* KPI 3: Folha Salarial */}
              <div className="bg-white p-3 rounded-xl border border-[#DAC1C2]/30 shadow-xs">
                <span className="text-[11px] text-[#544244] block">Folha com Encargos</span>
                {isAdmin ? (
                  <>
                    <span className="text-base font-bold text-[#22191B] font-mono">
                      {formatBRL(totalPayroll)}
                    </span>
                    <span className="text-[10px] text-[#006B5F] font-semibold block mt-1">
                      ✓ {employees.length} colaboradores
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-xs font-bold text-[#877273] flex items-center gap-1 mt-1">
                      <span className="material-symbols-outlined text-sm text-[#98434F]">lock</span>
                      Confidencial
                    </span>
                    <span className="text-[10px] text-[#877273] block mt-1">
                      Acesso restrito ao Administrador
                    </span>
                  </>
                )}
              </div>

              {/* KPI 4: Break-Even */}
              <div className="bg-[#FFF0F2] p-3 rounded-xl border border-[#F58D99]/40 shadow-xs">
                <span className="text-[11px] text-[#712532] font-bold block">Ponto de Equilíbrio</span>
                <span className="text-base font-bold text-[#98434F] font-mono">
                  {estimatedBreakEvenUnits} porções
                </span>
                <span className="text-[10px] text-[#544244] block mt-1">
                  ou {Math.round(estimatedBreakEvenUnits / 16)} cubas gelato/mês
                </span>
              </div>
            </div>

            {/* Break-Even Progress Tracker */}
            <div className="bg-white p-3.5 rounded-xl border border-[#DAC1C2]/30 space-y-2 shadow-xs">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#22191B] flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm text-[#006B5F]">verified</span>
                  Meta de Cobertura Operacional (Ciclo Atual)
                </span>
                <span className="font-bold text-[#006B5F]">
                  1.120 / {estimatedBreakEvenUnits} (
                  {Math.min(100, Math.round((1120 / estimatedBreakEvenUnits) * 100))}%)
                </span>
              </div>
              <div className="w-full bg-[#FBEAEC] h-2 rounded-full overflow-hidden">
                <div
                  className="bg-[#3CDDC7] h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.round((1120 / estimatedBreakEvenUnits) * 100))}%`,
                  }}
                ></div>
              </div>
              <p className="text-[11px] text-[#544244]">
                Faltam aproximadamente{' '}
                <strong>{Math.max(0, estimatedBreakEvenUnits - 1120)} porções</strong> vendidas para
                garantir a solvência operacional e margem líquida positiva.
              </p>
            </div>
          </section>

          {/* Grid lateral para Custos Fixos e Equipe no Desktop */}
          <div className={`grid grid-cols-1 ${isAdmin ? 'lg:grid-cols-2' : ''} gap-5 items-start`}>
            {/* Custos Fixos & Estruturais */}
            <section className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <div>
                  <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider">
                    Custos Fixos & Estruturais
                  </h3>
                  <p className="text-[11px] text-[#544244]">{fixedCosts.length} itens cadastrados</p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAddFixedCost}
                    className="px-2.5 py-1 rounded-full bg-[#98434F] text-white text-[11px] font-bold hover:brightness-105 active:scale-95 flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-xs">add</span>
                    <span>+ Adicionar Custo</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {fixedCosts.map((fix) => (
                  <div
                    key={fix.id}
                    className="bg-white p-3 rounded-xl border border-[#DAC1C2]/30 flex items-center justify-between shadow-xs hover:border-[#98434F]/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#FBEAEC] flex items-center justify-center text-[#98434F]">
                        <span className="material-symbols-outlined text-lg">{fix.icon}</span>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#22191B]">{fix.name}</h4>
                        <p className="text-[11px] text-[#544244]">{fix.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <span className="text-xs font-bold text-[#22191B] font-mono block">
                          {formatBRL(fix.amount)}
                        </span>
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${
                            fix.status === 'Pago'
                              ? 'bg-[#E6FAF7] text-[#006B5F]'
                              : 'bg-[#FFDAD6] text-[#BA1A1A]'
                          }`}
                        >
                          {fix.status}
                        </span>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFixedCost(fix);
                            setIsEditFixedCostOpen(true);
                          }}
                          className="w-8 h-8 rounded-lg bg-[#FFF0F2] text-[#98434F] hover:bg-[#98434F] hover:text-white flex items-center justify-center transition-all"
                          title="Editar ou Excluir Custo Fixo"
                        >
                          <span className="material-symbols-outlined text-sm">edit</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Equipe & Folha Salarial - VISÍVEL APENAS PARA ADMINISTRADORES */}
            {isAdmin && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div>
                    <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider flex items-center gap-1">
                      <span>Equipe & Folha Salarial</span>
                      <span className="text-[9px] font-bold bg-[#FFF0F2] text-[#98434F] px-1.5 py-0.2 rounded-full">
                        Admin
                      </span>
                    </h3>
                    <p className="text-[11px] text-[#544244]">
                      {employees.length} colaboradores cadastrados
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAddEmployee}
                    className="px-2.5 py-1 rounded-full bg-[#98434F] text-white text-[11px] font-bold hover:brightness-105 active:scale-95 flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-xs">person_add</span>
                    <span>+ Colaborador</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {employees.map((emp) => (
                    <div
                      key={emp.id}
                      className="bg-white p-3.5 rounded-xl border border-[#DAC1C2]/30 shadow-xs space-y-2 hover:border-[#98434F]/40 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEmployee(emp);
                            setIsEditEmployeeOpen(true);
                          }}
                          className="relative group/avatar w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 bg-[#F5E4E7] border border-[#DAC1C2]/50 shadow-2xs hover:border-[#98434F] transition-all text-left"
                          title="Clique para editar dados ou alterar foto"
                        >
                          {emp.avatarUrl ? (
                            <img
                              src={emp.avatarUrl}
                              alt={emp.name}
                              className="w-full h-full object-cover group-hover/avatar:scale-105 transition-transform"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : null}
                          {/* Fallback initials if image is missing or hidden */}
                          <div className="absolute inset-0 flex items-center justify-center font-bold text-[#98434F] text-sm -z-0 bg-[#FBEAEC]">
                            {emp.name
                              .split(' ')
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((w) => w[0])
                              .join('')
                              .toUpperCase()}
                          </div>
                          {/* Camera icon hover overlay */}
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/avatar:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <span className="material-symbols-outlined text-sm">photo_camera</span>
                          </div>
                        </button>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-[#22191B]">{emp.name}</h4>
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                                  emp.roleType === 'admin'
                                    ? 'bg-[#FFF0F2] text-[#98434F]'
                                    : 'bg-[#F3EDED] text-[#544244]'
                                }`}
                              >
                                {emp.roleType === 'admin' ? 'Admin' : 'Padrão'}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                                  emp.status === 'Ativo'
                                    ? 'bg-[#E6FAF7] text-[#006B5F]'
                                    : 'bg-[#FFF3E6] text-[#E67E22]'
                                }`}
                              >
                                ● {emp.status}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-[#544244] font-medium">{emp.role}</p>
                          <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[#877273]">
                            <span>{emp.shift}</span>
                            {emp.username && (
                              <span className="font-mono bg-[#FFF8F8] px-1.5 py-0.2 rounded border border-[#DAC1C2]/40 text-[#544244]">
                                @{emp.username}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#FBEAEC] flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-[#544244] block">Salário + Encargos:</span>
                          <span className="text-xs font-bold text-[#22191B] font-mono">
                            {formatBRL(emp.baseSalaryWithTaxes)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmployee(emp);
                              setIsEditEmployeeOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-full bg-[#FFF0F2] text-[#98434F] hover:bg-[#98434F] hover:text-white text-xs font-bold transition-all active:scale-95 flex items-center gap-1"
                            title="Editar ou Excluir Colaborador"
                          >
                            <span className="material-symbols-outlined text-xs">edit</span>
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPayslipEmployee(emp);
                              setIsPayslipOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-full border border-[#DAC1C2]/60 text-[#544244] hover:bg-[#FBEAEC] text-xs font-bold transition-all active:scale-95 flex items-center gap-1"
                            title="Emitir, Visualizar e Imprimir Holerite"
                          >
                            <span className="material-symbols-outlined text-xs">description</span>
                            Holerite
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {/* ==============================================================
          SUBTAB 3: PAGAR & RECEBER / FLUXO DE CAIXA
      ============================================================== */}
      {subTab === 'fluxo' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Main Balance Highlight Card */}
          <section className="bg-white rounded-xl p-4 border border-[#DAC1C2]/40 shadow-xs relative overflow-hidden">
            <div className="flex items-start justify-between mb-3">
              <div>
                <span className="text-xs text-[#877273] uppercase tracking-wider block">
                  Saldo Previsto do Período
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span
                    className={`text-xs font-bold ${
                      saldoPrevisto >= 0 ? 'text-[#006B5F]' : 'text-[#BA1A1A]'
                    }`}
                  >
                    {saldoPrevisto >= 0 ? '+' : '-'}
                  </span>
                  <span className="text-2xl md:text-3xl font-bold text-[#22191B] font-mono tracking-tight">
                    {formatBRL(Math.abs(saldoPrevisto))}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 bg-[#E6FAF7] text-[#006B5F] px-2.5 py-1 rounded-full text-xs font-bold border border-[#006B5F]/20">
                <span className="material-symbols-outlined text-xs">trending_up</span>
                Fluxo Ativo
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#DAC1C2]/20">
              <div className="bg-[#FFF0F2] p-2.5 rounded-lg border border-[#DAC1C2]/30">
                <span className="text-xs text-[#544244] block">A Receber</span>
                <span className="text-sm font-bold text-[#006B5F] font-mono block mt-0.5">
                  {formatBRL(aReceberTotal)}
                </span>
                <span className="text-[10px] text-[#877273]">PDV, B2B & Encomendas</span>
              </div>
              <div className="bg-[#FFF0F2] p-2.5 rounded-lg border border-[#DAC1C2]/30">
                <span className="text-xs text-[#544244] block">A Pagar</span>
                <span className="text-sm font-bold text-[#98434F] font-mono block mt-0.5">
                  {formatBRL(aPagarTotal)}
                </span>
                <span className="text-[10px] text-[#877273]">Insumos, Aluguel & Fopag</span>
              </div>
            </div>
          </section>

          {/* Quick Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onOpenAddTransaction('PAGAR')}
              className="flex items-center justify-center gap-1.5 bg-[#98434F] text-white py-2.5 px-3 rounded-full text-xs font-bold shadow-xs active:scale-95 hover:brightness-105 transition-all"
            >
              <span className="material-symbols-outlined text-base">add_circle</span>
              + Conta a Pagar
            </button>
            <button
              onClick={() => onOpenAddTransaction('RECEBER')}
              className="flex items-center justify-center gap-1.5 bg-[#006B5F] text-white py-2.5 px-3 rounded-full text-xs font-bold shadow-xs active:scale-95 hover:brightness-105 transition-all"
            >
              <span className="material-symbols-outlined text-base">add_card</span>
              + Recebimento
            </button>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs">
            <button
              onClick={() => setBillFilter('TODOS')}
              className={`px-3 py-1.5 rounded-full font-bold transition-all ${
                billFilter === 'TODOS'
                  ? 'bg-[#98434F] text-white'
                  : 'bg-white border border-[#DAC1C2]/40 text-[#544244]'
              }`}
            >
              Todos ({bills.length})
            </button>
            <button
              onClick={() => setBillFilter('PAGAR')}
              className={`px-3 py-1.5 rounded-full font-bold transition-all ${
                billFilter === 'PAGAR'
                  ? 'bg-[#98434F] text-white'
                  : 'bg-white border border-[#DAC1C2]/40 text-[#544244]'
              }`}
            >
              A Pagar ({bills.filter((b) => b.type === 'PAGAR').length})
            </button>
            <button
              onClick={() => setBillFilter('RECEBER')}
              className={`px-3 py-1.5 rounded-full font-bold transition-all ${
                billFilter === 'RECEBER'
                  ? 'bg-[#006B5F] text-white'
                  : 'bg-white border border-[#DAC1C2]/40 text-[#544244]'
              }`}
            >
              A Receber ({bills.filter((b) => b.type === 'RECEBER').length})
            </button>
            <button
              onClick={() => setBillFilter('VENCIDOS')}
              className={`px-3 py-1.5 rounded-full font-bold transition-all ${
                billFilter === 'VENCIDOS'
                  ? 'bg-[#BA1A1A] text-white'
                  : 'bg-[#FFDAD6] text-[#BA1A1A]'
              }`}
            >
              Vencidos / Hoje
            </button>
          </div>

          {/* List of Bills with Edit & Delete */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredBills.map((bill) => {
              const isPagar = bill.type === 'PAGAR';
              return (
                <article
                  key={bill.id}
                  className={`bg-white rounded-xl p-3.5 border shadow-xs space-y-2 hover:border-[#98434F]/40 transition-colors ${
                    bill.status === 'Atrasado'
                      ? 'border-[#BA1A1A]/40 bg-[#FFDAD6]/20'
                      : 'border-[#DAC1C2]/40'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-[#22191B]">{bill.title}</h4>
                      <p className="text-[11px] text-[#877273]">{bill.description}</p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`text-sm font-bold font-mono block ${
                          isPagar ? 'text-[#98434F]' : 'text-[#006B5F]'
                        }`}
                      >
                        {formatBRL(bill.amount)}
                      </span>
                      <span
                        className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${
                          bill.status === 'Atrasado'
                            ? 'bg-[#FFDAD6] text-[#BA1A1A]'
                            : bill.status === 'Vence Hoje'
                            ? 'bg-[#FFF3E6] text-[#E67E22]'
                            : bill.status === 'Pago' || bill.status === 'Recebido'
                            ? 'bg-[#E6FAF7] text-[#006B5F]'
                            : 'bg-[#FBEAEC] text-[#544244]'
                        }`}
                      >
                        {bill.dueDateFormatted}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#DAC1C2]/20 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-[#877273]">
                      {bill.type === 'PAGAR' ? 'Despesa Operacional' : 'Receita Prevista'}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {/* Edit Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBill(bill);
                          setIsEditBillOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-full bg-[#FFF0F2] text-[#98434F] hover:bg-[#98434F] hover:text-white text-xs font-bold transition-all active:scale-95 flex items-center gap-1"
                        title="Editar ou Excluir Conta"
                      >
                        <span className="material-symbols-outlined text-xs">edit</span>
                        <span>Editar</span>
                      </button>

                      {/* Pay / Settle Button */}
                      {bill.status !== 'Pago' && bill.status !== 'Recebido' && (
                        <>
                          {bill.type === 'RECEBER' && bill.actionType === 'whatsapp' ? (
                            <button
                              onClick={() => onWhatsAppCharge(bill)}
                              className="px-3 py-1 rounded-full bg-[#006B5F] text-white hover:brightness-110 text-xs font-bold active:scale-95 flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-xs">send</span>
                              Cobrar
                            </button>
                          ) : (
                            <button
                              onClick={() => onPayBill(bill.id)}
                              className="px-3 py-1 rounded-full bg-[#98434F] text-white hover:brightness-110 text-xs font-bold active:scale-95 flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-xs">check_circle</span>
                              {isPagar ? 'Pagar Pix' : 'Liquidar'}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ==============================================================
          SUBTAB 4: SIMULADOR DINÂMICO CONECTADO AO CATÁLOGO
      ============================================================== */}
      {subTab === 'simulador' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Toast Notification */}
          {simToast && (
            <div className="p-3 bg-[#E6FAF7] border border-[#006B5F]/30 rounded-xl flex items-center justify-between text-xs font-bold text-[#006B5F] shadow-md animate-in fade-in">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-base">check_circle</span>
                <span>{simToast}</span>
              </div>
              <button onClick={() => setSimToast(null)}>
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          )}

          {/* Scenario & Recipe Selector Card */}
          <section className="bg-white rounded-xl p-4 border border-[#DAC1C2]/30 shadow-xs space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Recipe Selector for Simulation */}
              <div>
                <label className="text-xs font-bold text-[#22191B] block mb-1 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[#98434F] text-base">menu_book</span>
                  Receita do Catálogo Base
                </label>
                <div className="relative">
                  <select
                    value={simRecipeId}
                    onChange={(e) => setSimRecipeId(e.target.value)}
                    className="w-full bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-lg py-2 px-3 text-xs font-bold text-[#22191B] appearance-none focus:outline-none focus:ring-1 focus:ring-[#98434F]"
                  >
                    {recipes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.category})
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#877273]">
                    arrow_drop_down
                  </span>
                </div>
              </div>

              {/* Scenario Preset Selector */}
              <div>
                <label className="text-xs font-bold text-[#22191B] block mb-1 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[#98434F] text-base">candlestick_chart</span>
                  Cenário de Mercado
                </label>
                <div className="relative">
                  <select
                    value={activeScenarioId}
                    onChange={(e) => handleScenarioChange(e.target.value)}
                    className="w-full bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-lg py-2 px-3 text-xs font-bold text-[#98434F] appearance-none focus:outline-none focus:ring-1 focus:ring-[#98434F]"
                  >
                    {scenarios.map((scen) => (
                      <option key={scen.id} value={scen.id}>
                        {scen.name}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#877273]">
                    arrow_drop_down
                  </span>
                </div>
              </div>
            </div>

            {/* Dynamic KPIs connected to actual catalog formats */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="bg-[#FBEAEC] p-3 rounded-lg border border-[#DAC1C2]/20 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#544244] font-medium">Margem Média Catálogo</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FFDAD6] text-[#BA1A1A] text-[10px] font-bold">
                    {simMarginDeltaPP} p.p.
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-1.5 font-mono">
                  <span className="text-xl font-bold text-[#98434F]">{simAverageMarginAfter}%</span>
                  <span className="text-xs text-[#877273] line-through">
                    {simAverageMarginBefore}%
                  </span>
                </div>
                <div className="w-full bg-[#DAC1C2]/40 rounded-full h-1.5 mt-2 overflow-hidden">
                  <div
                    className="bg-[#98434F] h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, simAverageMarginAfter))}%` }}
                  ></div>
                </div>
              </div>

              <div className="bg-[#FBEAEC] p-3 rounded-lg border border-[#DAC1C2]/20 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#544244] font-medium">Impacto CPV/Mês</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#E79692]/30 text-[#713433] text-[10px] font-bold">
                    Projetado
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-1 font-mono">
                  <span className="text-lg font-bold text-[#22191B]">
                    +{formatBRL(projectedMonthlyCPVImpact)}
                  </span>
                  <span className="text-xs text-[#544244]">/mês</span>
                </div>
                <p className="text-[10px] text-[#544244] mt-2">
                  Custo base: R$ {originalCostPerGram.toFixed(4).replace('.', ',')}/g → R${' '}
                  {simulatedCostPerGram.toFixed(4).replace('.', ',')}/g
                </p>
              </div>
            </div>

            {/* Smart Suggestion */}
            <div className="p-3 bg-[#E6FAF7] border border-[#006B5F]/30 rounded-lg flex items-start gap-2.5">
              <span className="material-symbols-outlined text-base text-[#006B5F] mt-0.5">
                auto_awesome
              </span>
              <div>
                <span className="text-xs font-bold text-[#006B5F] block">
                  Sugestão de Repasse Estratégico
                </span>
                <p className="text-xs text-[#544244] mt-0.5">
                  {activeScenario.recommendationNote}
                </p>
              </div>
            </div>
          </section>

          {/* Grid lateral no Desktop: Sliders à esquerda, Impacto no Cardápio à direita */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Interactive Insumo Sliders */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider">
                  Sensibilidade dos Insumos
                </h3>
                <span className="text-[11px] text-[#544244]">Receita: {simRecipe.name}</span>
              </div>

              {/* Slider 1: Leite Integral */}
              <div className="bg-white rounded-xl p-3.5 border border-[#DAC1C2]/30 space-y-2 shadow-xs">
                <div className="flex items-start justify-between text-xs">
                  <div>
                    <h4 className="font-bold text-[#22191B]">Leite Integral & Derivados</h4>
                    <p className="text-[11px] text-[#544244]">Laticínios base</p>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-[#98434F] font-mono">
                      +{sliderDairy}%
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="50"
                  value={sliderDairy}
                  onChange={(e) => setSliderDairy(parseInt(e.target.value))}
                  className="w-full h-2 bg-[#FBEAEC] rounded-lg cursor-pointer accent-[#98434F]"
                />
              </div>

              {/* Slider 2: Creme de Leite */}
              <div className="bg-white rounded-xl p-3.5 border border-[#DAC1C2]/30 space-y-2 shadow-xs">
                <div className="flex items-start justify-between text-xs">
                  <div>
                    <h4 className="font-bold text-[#22191B]">Creme de Leite Fresco</h4>
                    <p className="text-[11px] text-[#544244]">Gordura nobre</p>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-[#98434F] font-mono">
                      +{sliderCream}%
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="50"
                  value={sliderCream}
                  onChange={(e) => setSliderCream(parseInt(e.target.value))}
                  className="w-full h-2 bg-[#FBEAEC] rounded-lg cursor-pointer accent-[#98434F]"
                />
              </div>

              {/* Slider 3: Pastas & Insumos Nobres */}
              <div className="bg-white rounded-xl p-3.5 border-2 border-[#F58D99]/60 space-y-2 shadow-xs">
                <div className="flex items-start justify-between text-xs">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-[#22191B]">Pastas & Insumos Especiais</h4>
                      <span className="text-[9px] bg-[#FFDAD6] text-[#BA1A1A] px-1.5 py-0.2 rounded font-bold">
                        Sensível
                      </span>
                    </div>
                    <p className="text-[11px] text-[#544244]">Pistache, Cacau, Frutas & Nozes</p>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-[#BA1A1A] font-mono">
                      +{sliderNuts}%
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="60"
                  value={sliderNuts}
                  onChange={(e) => setSliderNuts(parseInt(e.target.value))}
                  className="w-full h-2 bg-[#FBEAEC] rounded-lg cursor-pointer accent-[#BA1A1A]"
                />
              </div>
            </section>

            {/* Impacto no Catálogo Real (Rendered from formats) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider">
                  Impacto no Catálogo ({simulatedFormatsImpact.length} Formatos)
                </h3>
                <span className="text-[11px] text-[#006B5F] font-semibold">Reflete seu catálogo</span>
              </div>

              {simulatedFormatsImpact.map((item) => (
                <div
                  key={item.format.id}
                  className="bg-white rounded-xl p-3.5 border border-[#DAC1C2]/30 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-[#22191B]">{item.format.name}</h4>
                        <span className="text-[10px] text-[#544244] bg-[#FBEAEC] px-1.5 py-0.2 rounded font-medium">
                          {item.format.portionGrams}g
                        </span>
                      </div>
                      <span className="text-[11px] text-[#544244]">
                        Preço Atual: {formatBRL(item.format.currentPrice)}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                        parseFloat(item.deltaMargin) < 0
                          ? 'bg-[#FFDAD6] text-[#BA1A1A]'
                          : 'bg-[#E6FAF7] text-[#006B5F]'
                      }`}
                    >
                      {item.deltaMargin} p.p. margem
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2 bg-[#FFF8F8] p-2 rounded-lg border border-[#DAC1C2]/20 text-xs text-center font-mono">
                    <div className="min-w-0 overflow-hidden">
                      <span className="text-[10px] text-[#877273] block font-sans truncate">
                        Custo CPV
                      </span>
                      <span className="text-[#877273] line-through text-[10px] sm:text-[11px] block truncate">
                        {formatBRL(item.costBefore)}
                      </span>
                      <span className="font-bold text-[#BA1A1A] text-[11px] sm:text-xs block truncate">
                        {formatBRL(item.costAfter)}
                      </span>
                    </div>
                    <div className="min-w-0 overflow-hidden">
                      <span className="text-[10px] text-[#877273] block font-sans truncate">
                        Margem Líq.
                      </span>
                      <span className="text-[#877273] text-[10px] sm:text-[11px] block truncate">
                        {item.marginBefore}%
                      </span>
                      <span className="font-bold text-[#22191B] text-[11px] sm:text-xs block truncate">
                        {item.marginAfter}%
                      </span>
                    </div>
                    <div className="min-w-0 overflow-hidden">
                      <span className="text-[10px] text-[#006B5F] block font-sans font-bold truncate">
                        Sugerido
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-[#006B5F] block mt-1 truncate">
                        {formatBRL(item.suggestedPrice)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </section>
          </div>

          {/* Action Button: Apply Suggested Prices to Catalog */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={handleApplySuggestedPrices}
              disabled={!formatsReady || formatsPending || simulatedFormatsImpact.length === 0}
              className="flex-1 py-3 px-4 rounded-full bg-[#98434F] text-white font-bold text-xs shadow-xs hover:brightness-110 active:scale-98 transition-all flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-base">price_change</span>
              <span>Aplicar Preços Sugeridos ao Catálogo de Formatos</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSimToast('Cenário de simulação gravado com sucesso no histórico!');
                setTimeout(() => setSimToast(null), 3000);
              }}
              className="py-3 px-5 rounded-full bg-[#FFF0F2] text-[#98434F] border border-[#DAC1C2]/40 font-bold text-xs hover:bg-[#98434F] hover:text-white transition-all flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-base">save</span>
              <span>Salvar Cenário</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal para Ajustar / Novo Formato de Venda */}
      <EditSalesFormatModal
        isOpen={isEditFormatOpen}
        onClose={() => { if (!formatsPending) closeFormatEditor(); }}
        formatToEdit={editingFormat}
        actionsDisabled={!formatsReady || formatsPending}
        error={formatActionError || (!formatsReady ? 'Aguardando sincronização dos formatos.' : '')}
        onSave={async (format) => {
          if (await updateFormats(() => onSaveFormats([format], !editingFormat))) closeFormatEditor();
        }}
        onDelete={async (id) => {
          if (await updateFormats(() => onDeleteFormat(id))) closeFormatEditor();
        }}
        currentGelatoCostPerGram={originalCostPerGram}
      />

      {/* Modal para Editar / Deletar Colaborador (Equipe) */}
      <EditEmployeeModal
        isOpen={isEditEmployeeOpen}
        onClose={() => {
          setIsEditEmployeeOpen(false);
          setEditingEmployee(null);
        }}
        employee={editingEmployee}
        onSave={(emp) => {
          if (onSaveEmployee) onSaveEmployee(emp);
          setIsEditEmployeeOpen(false);
          setEditingEmployee(null);
        }}
        onDelete={
          onDeleteEmployee
            ? (id) => {
                onDeleteEmployee(id);
                setIsEditEmployeeOpen(false);
                setEditingEmployee(null);
              }
            : undefined
        }
      />

      {/* Modal para Editar / Deletar Custo Fixo (DRE) */}
      <EditFixedCostModal
        isOpen={isEditFixedCostOpen}
        onClose={() => {
          setIsEditFixedCostOpen(false);
          setEditingFixedCost(null);
        }}
        cost={editingFixedCost}
        onSave={(cost) => {
          if (onSaveFixedCost) onSaveFixedCost(cost);
          setIsEditFixedCostOpen(false);
          setEditingFixedCost(null);
        }}
        onDelete={
          onDeleteFixedCost
            ? (id) => {
                onDeleteFixedCost(id);
                setIsEditFixedCostOpen(false);
                setEditingFixedCost(null);
              }
            : undefined
        }
      />

      {/* Modal para Editar / Deletar Conta a Pagar e Receber */}
      <EditTransactionModal
        isOpen={isEditBillOpen}
        onClose={() => {
          setIsEditBillOpen(false);
          setEditingBill(null);
        }}
        bill={editingBill}
        onSave={(bill) => {
          if (onSaveBill) onSaveBill(bill);
          setIsEditBillOpen(false);
          setEditingBill(null);
        }}
        onDelete={
          onDeleteBill
            ? (id) => {
                onDeleteBill(id);
                setIsEditBillOpen(false);
                setEditingBill(null);
              }
            : undefined
        }
      />

      {/* Modal de Holerite (Demonstrativo de Pagamento) */}
      <PayslipModal
        isOpen={isPayslipOpen}
        onClose={() => {
          setIsPayslipOpen(false);
          setPayslipEmployee(null);
        }}
        employee={payslipEmployee}
      />
    </div>
  );
};
