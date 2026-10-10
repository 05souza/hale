import React, { useState } from 'react';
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

interface CostingViewProps {
  initialSubTab?: string;
  recipes: Recipe[];
  formats: SalesFormat[];
  fixedCosts: FixedCostItem[];
  variableCosts: VariableCostItem[];
  employees: Employee[];
  bills: FinancialBill[];
  scenarios: SensitivityScenario[];
  onOpenAddTransaction: (type: 'PAGAR' | 'RECEBER') => void;
  onOpenAddEmployee: () => void;
  onOpenAddFixedCost: () => void;
  onPayBill: (billId: string) => void;
  onWhatsAppCharge: (bill: FinancialBill) => void;
  onSimulateNewFormat: () => void;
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
  onOpenAddTransaction,
  onOpenAddEmployee,
  onOpenAddFixedCost,
  onPayBill,
  onWhatsAppCharge,
  onSimulateNewFormat,
}) => {
  const [subTab, setSubTab] = useState<'formatos' | 'dre' | 'fluxo' | 'simulador'>(
    (initialSubTab as any) || 'formatos'
  );

  // Selected recipe for Formatos de Venda
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(recipes[0]?.id || '');
  const selectedRecipe = recipes.find((r) => r.id === selectedRecipeId) || recipes[0];

  // Bill filters for Fluxo de Caixa
  const [billFilter, setBillFilter] = useState<'TODOS' | 'PAGAR' | 'RECEBER' | 'VENCIDOS'>('TODOS');
  const [selectedDay, setSelectedDay] = useState<string>('qua-12');

  // Simulator adjustments
  const [activeScenarioId, setActiveScenarioId] = useState<string>('scen-dairy');
  const activeScenario =
    scenarios.find((s) => s.id === activeScenarioId) || scenarios[0];
  const [sliderDairy, setSliderDairy] = useState<number>(activeScenario.dairyHikePercent);
  const [sliderNuts, setSliderNuts] = useState<number>(activeScenario.nutPasteHikePercent);
  const [sliderCream, setSliderCream] = useState<number>(12);
  const [simToast, setSimToast] = useState<string | null>(null);

  // Totals for Fluxo de Caixa
  const aReceberTotal = bills
    .filter((b) => b.type === 'RECEBER')
    .reduce((sum, b) => sum + b.amount, 0);
  const aPagarTotal = bills
    .filter((b) => b.type === 'PAGAR')
    .reduce((sum, b) => sum + b.amount, 0);
  const saldoPrevisto = aReceberTotal - aPagarTotal;

  // Filter bills
  const filteredBills = bills.filter((b) => {
    if (billFilter === 'PAGAR') return b.type === 'PAGAR';
    if (billFilter === 'RECEBER') return b.type === 'RECEBER';
    if (billFilter === 'VENCIDOS')
      return b.status === 'Atrasado' || b.status === 'Vence Hoje';
    return true;
  });

  const handleScenarioChange = (id: string) => {
    setActiveScenarioId(id);
    const scen = scenarios.find((s) => s.id === id);
    if (scen) {
      setSliderDairy(scen.dairyHikePercent);
      setSliderNuts(scen.nutPasteHikePercent);
      setSliderCream(scen.dairyHikePercent > 0 ? scen.dairyHikePercent - 3 : 0);
    }
  };

  return (
    <div className="space-y-5 w-full pb-24">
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
          SUBTAB 1: FORMATOS DE VENDA & PRECIFICAÇÃO (Image 15.png)
      ============================================================== */}
      {subTab === 'formatos' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Flavor Selector & Batch Specs Card */}
          <section className="bg-white border border-[#DAC1C2]/30 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#006B5F]"></span>
                <label className="text-[11px] text-[#544244] font-bold tracking-wider uppercase">
                  Receita Base & Insumo
                </label>
              </div>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FBEAEC] text-[#712532] font-semibold">
                Lote #2025-04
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
                    {r.name}
                  </option>
                ))}
              </select>
              <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#877273]">
                arrow_drop_down
              </span>
            </div>

            {/* Key Batch Metrics Grid */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-2 border-t border-[#F5E4E7]">
              <div className="bg-[#FFF0F2] rounded-lg p-1.5 sm:p-2 text-center min-w-0 overflow-hidden">
                <span className="text-[10px] text-[#544244] block truncate">Custo Insumo</span>
                <span className="text-[11px] sm:text-xs font-bold text-[#98434F] font-mono block truncate">
                  R$ 0,0138<span className="text-[9px] font-normal text-[#544244]">/g</span>
                </span>
              </div>
              <div className="bg-[#FFF0F2] rounded-lg p-1.5 sm:p-2 text-center min-w-0 overflow-hidden">
                <span className="text-[10px] text-[#544244] block truncate">Overrun Real</span>
                <span className="text-[11px] sm:text-xs font-bold text-[#22191B] font-mono block truncate">
                  {selectedRecipe.realOverrunPercentage || 34.2}%
                </span>
              </div>
              <div className="bg-[#FFF0F2] rounded-lg p-1.5 sm:p-2 text-center min-w-0 overflow-hidden">
                <span className="text-[10px] text-[#544244] block truncate">Temp. Cuba</span>
                <span className="text-[11px] sm:text-xs font-bold text-[#006B5F] font-mono block truncate">
                  {selectedRecipe.targetTempCelsius || -13.5}°C
                </span>
              </div>
            </div>
          </section>

          {/* Section Header */}
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-sm font-bold text-[#22191B]">Formatos de Venda</h2>
              <p className="text-xs text-[#544244]">Simulação de margem de contribuição direta</p>
            </div>
            <button
              onClick={onSimulateNewFormat}
              className="text-xs font-bold text-[#98434F] hover:underline flex items-center gap-0.5"
            >
              <span className="material-symbols-outlined text-sm">tune</span> Ajustar
            </button>
          </div>

          {/* Formats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {formats.map((fmt) => (
              <article
                key={fmt.id}
                className={`rounded-xl p-4 shadow-xs transition-shadow ${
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

                <div className="mt-3 flex items-center justify-between pt-1">
                  <span className="text-xs text-[#544244]">Preço de Venda Sugerido</span>
                  <span className="text-base font-bold text-[#98434F] font-mono">
                    {formatBRL(fmt.suggestedPrice)}
                  </span>
                </div>
              </article>
            ))}
          </div>

          {/* Composição Estrutural Bar */}
          <section className="bg-white border border-[#DAC1C2]/30 rounded-xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#22191B]">Composição Estrutural</h3>
              <span className="text-[11px] text-[#544244]">Média Ponderada da Linha</span>
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-3.5 bg-[#FBEAEC] rounded-full flex overflow-hidden p-0.5 gap-0.5">
                <div
                  className="h-full bg-[#98434F] rounded-l-full transition-all"
                  style={{ width: '65%' }}
                  title="Insumos (65%)"
                ></div>
                <div
                  className="h-full bg-[#E79692] transition-all"
                  style={{ width: '18%' }}
                  title="Embalagens (18%)"
                ></div>
                <div
                  className="h-full bg-[#006B5F] transition-all rounded-r-full"
                  style={{ width: '17%' }}
                  title="Energia & Perdas (17%)"
                ></div>
              </div>

              <div className="flex justify-between items-center text-[11px] text-[#544244] px-1">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#98434F]"></span> Insumos: 65%
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#E79692]"></span> Embalagens: 18%
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#006B5F]"></span> Energia/Perda: 17%
                </span>
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              <button
                onClick={onSimulateNewFormat}
                className="flex-1 h-11 bg-[#98434F] text-white hover:brightness-105 active:scale-98 font-bold text-xs rounded-full flex items-center justify-center gap-2 shadow-xs"
              >
                <span className="material-symbols-outlined text-base">post_add</span>
                Simular Novo Formato
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ==============================================================
          SUBTAB 2: GESTÃO EMPRESARIAL, DRE & EQUIPE (Image 17.png)
      ============================================================== */}
      {subTab === 'dre' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Header Context */}
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-sm font-bold text-[#22191B]">Gestão Empresarial & Custos</h2>
              <p className="text-xs text-[#544244]">Competência: Março 2025 • Unidade Matriz</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#62FAE3]/30 text-[#007165] text-xs font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#006B5F]"></span>
              Equilibrado
            </span>
          </div>

          {/* Resumo Executivo Mensal Bento Grid */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider flex items-center gap-1">
              <span className="material-symbols-outlined text-base text-[#98434F]">analytics</span>
              Resumo Executivo Mensal
            </h3>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {/* KPI 1 */}
              <div className="bg-white p-3 rounded-xl border border-[#DAC1C2]/30 shadow-xs">
                <span className="text-[11px] text-[#544244] block">Custos Fixos</span>
                <span className="text-base font-bold text-[#22191B] font-mono">R$ 14.850,00</span>
                <span className="text-[10px] text-[#006B5F] font-bold block mt-1">
                  45.2% do desembolso
                </span>
              </div>

              {/* KPI 2 */}
              <div className="bg-white p-3 rounded-xl border border-[#DAC1C2]/30 shadow-xs">
                <span className="text-[11px] text-[#544244] block">Custos Variáveis</span>
                <span className="text-base font-bold text-[#22191B] font-mono">R$ 8.620,00</span>
                <span className="text-[10px] text-[#98434F] font-bold block mt-1">
                  ~26.2% est./faturamento
                </span>
              </div>

              {/* KPI 3 */}
              <div className="bg-white p-3 rounded-xl border border-[#DAC1C2]/30 shadow-xs">
                <span className="text-[11px] text-[#544244] block">Folha com Encargos</span>
                <span className="text-base font-bold text-[#22191B] font-mono">R$ 9.400,00</span>
                <span className="text-[10px] text-[#006B5F] font-semibold block mt-1">
                  ✓ 3 colaboradores
                </span>
              </div>

              {/* KPI 4 */}
              <div className="bg-[#FFF0F2] p-3 rounded-xl border border-[#F58D99]/40 shadow-xs">
                <span className="text-[11px] text-[#712532] font-bold block">Break-Even</span>
                <span className="text-base font-bold text-[#98434F] font-mono">1.480 porções</span>
                <span className="text-[10px] text-[#544244] block mt-1">ou 92 cubas gelato/mês</span>
              </div>
            </div>

            {/* Break-Even Progress Tracker */}
            <div className="bg-white p-3.5 rounded-xl border border-[#DAC1C2]/30 space-y-2 shadow-xs">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#22191B] flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm text-[#006B5F]">verified</span>
                  Meta de Cobertura Operacional (Dia 19 de 31)
                </span>
                <span className="font-bold text-[#006B5F]">1.120 / 1.480 (75.6%)</span>
              </div>
              <div className="w-full bg-[#FBEAEC] h-2 rounded-full overflow-hidden">
                <div className="bg-[#3CDDC7] h-full rounded-full" style={{ width: '75.6%' }}></div>
              </div>
              <p className="text-[11px] text-[#544244]">
                Faltam apenas <strong>360 porções</strong> vendidas nos próximos 12 dias para atingir
                o lucro líquido real.
              </p>
            </div>
          </section>

          {/* Impacto no Custo por Sorvete */}
          <section className="bg-gradient-to-br from-white to-[#FFF0F2] p-4 rounded-xl border border-[#F58D99]/40 shadow-xs space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#F58D99]/30 flex items-center justify-center text-[#98434F]">
                  <span className="material-symbols-outlined text-base">pie_chart</span>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-[#22191B]">Impacto no Custo por Sorvete</h3>
                  <p className="text-[11px] text-[#544244]">Rateio estrutural por unidade vendida</p>
                </div>
              </div>
              <span className="bg-[#98434F]/10 text-[#98434F] px-2 py-0.5 rounded-full text-[10px] font-bold">
                Meta 32% Margem
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white/80 p-2.5 rounded-lg border border-[#DAC1C2]/30">
                <span className="text-[10px] text-[#544244] block">Custo Fixo Imputado</span>
                <span className="text-base font-bold text-[#98434F] font-mono">+ R$ 2,10</span>
                <span className="text-[10px] text-[#544244] block mt-0.5">por casquinha média</span>
              </div>
              <div className="bg-white/80 p-2.5 rounded-lg border border-[#DAC1C2]/30">
                <span className="text-[10px] text-[#544244] block">Rateio por Gramatura</span>
                <span className="text-base font-bold text-[#006B5F] font-mono">R$ 0,0175</span>
                <span className="text-[10px] text-[#544244] block mt-0.5">por grama produzida</span>
              </div>
            </div>

            <div className="p-2 bg-white rounded-lg text-xs text-[#544244] flex items-center gap-1.5 border border-[#DAC1C2]/20">
              <span className="material-symbols-outlined text-[#98434F] text-base">info</span>
              <span>
                Preço de venda mínimo sugerido: <strong>R$ 16,00</strong> (120g copinho) para solvência.
              </span>
            </div>
          </section>

          {/* Grid lateral para Custos Fixos e Equipe no Desktop */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Custos Fixos & Estruturais */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider">
                Custos Fixos & Estruturais
              </h3>
              <button
                onClick={onOpenAddFixedCost}
                className="px-2.5 py-1 rounded-full bg-[#98434F] text-white text-[11px] font-bold hover:brightness-105 active:scale-95"
              >
                + Adicionar
              </button>
            </div>

            <div className="space-y-2">
              {fixedCosts.map((fix) => (
                <div
                  key={fix.id}
                  className="bg-white p-3 rounded-xl border border-[#DAC1C2]/30 flex items-center justify-between shadow-xs"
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
                  <div className="text-right">
                    <span className="text-xs font-bold text-[#22191B] font-mono">
                      {formatBRL(fix.amount)}
                    </span>
                    <span
                      className={`block text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${
                        fix.status === 'Pago'
                          ? 'bg-[#E6FAF7] text-[#006B5F]'
                          : 'bg-[#FFDAD6] text-[#BA1A1A]'
                      }`}
                    >
                      {fix.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Equipe & Folha Salarial */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div>
                <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider">
                  Equipe & Folha Salarial
                </h3>
                <p className="text-[11px] text-[#544244]">Quadro de colaboradores ativos</p>
              </div>
              <button
                onClick={onOpenAddEmployee}
                className="px-2.5 py-1 rounded-full bg-[#98434F] text-white text-[11px] font-bold hover:brightness-105 active:scale-95"
              >
                + Cadastrar
              </button>
            </div>

            <div className="space-y-2.5">
              {employees.map((emp) => (
                <div
                  key={emp.id}
                  className="bg-white p-3.5 rounded-xl border border-[#DAC1C2]/30 shadow-xs space-y-2"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl overflow-hidden flex-shrink-0 bg-[#F5E4E7] border border-[#DAC1C2]/40">
                      <img
                        src={emp.avatarUrl}
                        alt={emp.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-[#22191B]">{emp.name}</h4>
                        <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-[#E6FAF7] text-[#006B5F]">
                          ● Ativo
                        </span>
                      </div>
                      <p className="text-xs text-[#544244] font-medium">{emp.role}</p>
                      <p className="text-[10px] text-[#877273] mt-0.5">
                        {emp.shift} • {emp.hireDate}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#FBEAEC] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-[#544244] block">Salário + Encargos:</span>
                      <span className="text-xs font-bold text-[#22191B] font-mono">
                        {formatBRL(emp.baseSalaryWithTaxes)}
                      </span>
                    </div>
                    <button
                      onClick={() => alert(`Holerite de ${emp.name} gerado para competência Março/2025.`)}
                      className="px-3 py-1 rounded-full bg-[#FFF0F2] text-[#98434F] hover:bg-[#98434F] hover:text-white text-xs font-bold transition-all active:scale-95 flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-xs">description</span>
                      Holerite
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Provisão 13º e Férias */}
            <div className="p-3 bg-[#E6FAF7] border border-[#006B5F]/20 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#006B5F]">savings</span>
                <div>
                  <span className="text-xs font-bold text-[#006B5F] block">
                    Provisão de 13º e Férias
                  </span>
                  <span className="text-[11px] text-[#544244]">R$ 1.280,00 reservados neste ciclo</span>
                </div>
              </div>
              <span className="text-xs font-bold text-[#006B5F] cursor-pointer hover:underline">
                Ver Provisão
              </span>
            </div>
          </section>
          </div>
        </div>
      )}

      {/* ==============================================================
          SUBTAB 3: PAGAR & RECEBER / FLUXO DE CAIXA (Image 19.png)
      ============================================================== */}
      {subTab === 'fluxo' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Main Balance Highlight Card */}
          <section className="bg-white rounded-xl p-4 border border-[#DAC1C2]/40 shadow-xs relative overflow-hidden">
            <div className="flex items-start justify-between mb-3">
              <div>
                <span className="text-xs text-[#877273] uppercase tracking-wider block">
                  Saldo Previsto do Mês
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-xs font-bold text-[#006B5F]">+</span>
                  <span className="text-2xl md:text-3xl font-bold text-[#22191B] font-mono tracking-tight">
                    {formatBRL(saldoPrevisto)}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 bg-[#E6FAF7] text-[#006B5F] px-2.5 py-1 rounded-full text-xs font-bold border border-[#006B5F]/20">
                <span className="material-symbols-outlined text-xs">trending_up</span>
                +38.9% líq.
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

          {/* Weekly Operational Calendar Ruler (Image 19) */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-bold text-[#22191B] flex items-center gap-1">
                <span className="material-symbols-outlined text-sm text-[#98434F]">view_week</span>
                Régua Financeira (10/03 - 16/03)
              </h3>
              <span className="text-[11px] text-[#877273]">Semana 11</span>
            </div>

            <div className="flex items-center justify-between gap-1 overflow-x-auto no-scrollbar py-1">
              {[
                { day: 'Seg 10', value: '-4.2k', type: 'out', id: 'seg-10' },
                { day: 'Ter 11', value: '-', type: 'neutral', id: 'ter-11' },
                { day: 'Hoje 12', value: '-1.8k', type: 'today', id: 'qua-12' },
                { day: 'Qui 13', value: '-', type: 'neutral', id: 'qui-13' },
                { day: 'Sex 14', value: '+14.2k', type: 'in', id: 'sex-14' },
                { day: 'Sáb 15', value: 'Mix', type: 'mix', id: 'sab-15' },
              ].map((slot) => {
                const isSelected = selectedDay === slot.id;
                return (
                  <button
                    key={slot.id}
                    onClick={() => setSelectedDay(slot.id)}
                    className={`flex-1 min-w-[50px] p-1.5 rounded-lg border text-center flex flex-col items-center transition-all ${
                      slot.type === 'today'
                        ? 'bg-[#F58D99]/25 border-2 border-[#F58D99] shadow-2xs'
                        : isSelected
                        ? 'bg-[#FFF0F2] border-[#98434F]'
                        : 'bg-white border-[#DAC1C2]/40'
                    }`}
                  >
                    <span
                      className={`text-[10px] ${
                        slot.type === 'today' ? 'font-bold text-[#98434F]' : 'text-[#877273]'
                      }`}
                    >
                      {slot.day}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full my-0.5 ${
                        slot.type === 'in'
                          ? 'bg-[#006B5F]'
                          : slot.type === 'out' || slot.type === 'today'
                          ? 'bg-[#98434F]'
                          : 'bg-[#DAC1C2]'
                      }`}
                    ></span>
                    <span
                      className={`text-[10px] font-bold ${
                        slot.type === 'in'
                          ? 'text-[#006B5F]'
                          : slot.type === 'today'
                          ? 'text-[#98434F]'
                          : 'text-[#22191B]'
                      }`}
                    >
                      {slot.value}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Quick Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onOpenAddTransaction('PAGAR')}
              className="flex items-center justify-center gap-1.5 bg-[#98434F] text-white py-2.5 px-3 rounded-full text-xs font-bold shadow-xs active:scale-95"
            >
              <span className="material-symbols-outlined text-base">add_circle</span>
              + Conta a Pagar
            </button>
            <button
              onClick={() => onOpenAddTransaction('RECEBER')}
              className="flex items-center justify-center gap-1.5 bg-[#006B5F] text-white py-2.5 px-3 rounded-full text-xs font-bold shadow-xs active:scale-95"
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

          {/* List of Bills */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredBills.map((bill) => {
              const isPagar = bill.type === 'PAGAR';
              return (
                <article
                  key={bill.id}
                  className={`bg-white rounded-xl p-3.5 border shadow-xs space-y-2 ${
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

                    {bill.status !== 'Pago' && bill.status !== 'Recebido' && (
                      <div className="flex items-center gap-1.5">
                        {bill.type === 'RECEBER' && bill.actionType === 'whatsapp' ? (
                          <button
                            onClick={() => onWhatsAppCharge(bill)}
                            className="px-3 py-1 rounded-full bg-[#006B5F] text-white hover:brightness-110 text-xs font-bold active:scale-95 flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-xs">send</span>
                            Cobrar WhatsApp
                          </button>
                        ) : (
                          <button
                            onClick={() => onPayBill(bill.id)}
                            className="px-3 py-1 rounded-full bg-[#98434F] text-white hover:brightness-110 text-xs font-bold active:scale-95 flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-xs">qr_code_2</span>
                            {isPagar ? 'Pagar via Pix' : 'Liquidar'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ==============================================================
          SUBTAB 4: SIMULADOR DE REAJUSTE & SENSIBILIDADE (Image 7)
      ============================================================== */}
      {subTab === 'simulador' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Toast */}
          {simToast && (
            <div className="p-3 bg-[#E6FAF7] border border-[#006B5F]/30 rounded-xl flex items-center justify-between text-xs font-bold text-[#006B5F] shadow-md">
              <span>{simToast}</span>
              <button onClick={() => setSimToast(null)}>
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          )}

          {/* Scenario Selector & KPIs */}
          <section className="bg-white rounded-xl p-4 border border-[#DAC1C2]/30 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[#98434F] text-lg">
                  candlestick_chart
                </span>
                <span className="text-xs font-bold text-[#22191B]">Cenário Ativo</span>
              </div>

              <select
                value={activeScenarioId}
                onChange={(e) => handleScenarioChange(e.target.value)}
                className="bg-[#FFF0F2] border border-[#DAC1C2]/40 rounded-full py-1 px-3 text-xs font-bold text-[#98434F] focus:outline-none"
              >
                {scenarios.map((scen) => (
                  <option key={scen.id} value={scen.id}>
                    {scen.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Bento Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-[#FBEAEC] p-3 rounded-lg border border-[#DAC1C2]/20 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#544244] font-medium">Margem Média</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FFDAD6] text-[#BA1A1A] text-[10px] font-bold">
                    -4,5 p.p.
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-1.5 font-mono">
                  <span className="text-xl font-bold text-[#98434F]">37,2%</span>
                  <span className="text-xs text-[#877273] line-through">41,7%</span>
                </div>
                <div className="w-full bg-[#DAC1C2]/40 rounded-full h-1.5 mt-2 overflow-hidden">
                  <div className="bg-[#98434F] h-full rounded-full" style={{ width: '74%' }}></div>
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
                  <span className="text-lg font-bold text-[#22191B]">+R$ 1.685</span>
                  <span className="text-xs text-[#544244]">/mês</span>
                </div>
                <p className="text-[10px] text-[#544244] mt-2">Base: 1.250 kg/mês</p>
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
            <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider px-1">
              Ajuste Interativo de Insumos
            </h3>

            {/* Slider 1: Leite Integral */}
            <div className="bg-white rounded-xl p-3.5 border border-[#DAC1C2]/30 space-y-2 shadow-xs">
              <div className="flex items-start justify-between text-xs">
                <div>
                  <h4 className="font-bold text-[#22191B]">Leite Integral Tipo A</h4>
                  <p className="text-[11px] text-[#544244]">Base: R$ 0,0060/g (R$ 6,00/L)</p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-[#98434F] font-mono">
                    R$ {(0.006 * (1 + sliderDairy / 100)).toFixed(4).replace('.', ',')}/g
                  </span>
                  <span className="block text-[10px] text-[#BA1A1A] font-bold">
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
                  <h4 className="font-bold text-[#22191B]">Creme de Leite 35%</h4>
                  <p className="text-[11px] text-[#544244]">Base: R$ 0,0350/g (R$ 35,00/kg)</p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-[#98434F] font-mono">
                    R$ {(0.035 * (1 + sliderCream / 100)).toFixed(4).replace('.', ',')}/g
                  </span>
                  <span className="block text-[10px] text-[#BA1A1A] font-bold">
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

            {/* Slider 3: Pasta de Pistache */}
            <div className="bg-white rounded-xl p-3.5 border-2 border-[#F58D99]/60 space-y-2 shadow-xs">
              <div className="flex items-start justify-between text-xs">
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-bold text-[#22191B]">Pasta Pistache Bronte DOP</h4>
                    <span className="text-[9px] bg-[#FFDAD6] text-[#BA1A1A] px-1.5 py-0.2 rounded font-bold">
                      Sensível
                    </span>
                  </div>
                  <p className="text-[11px] text-[#544244]">Base: R$ 0,4471/g (R$ 447,10/kg)</p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-[#BA1A1A] font-mono">
                    R$ {(0.4471 * (1 + sliderNuts / 100)).toFixed(4).replace('.', ',')}/g
                  </span>
                  <span className="block text-[10px] text-[#BA1A1A] font-bold">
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

          {/* Impacto no Cardápio (4 items) */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold text-[#22191B] uppercase tracking-wider px-1">
              Impacto Projetado no Cardápio
            </h3>

            {[
              {
                title: 'Pistache Bronte (100g)',
                currentPrice: 14.0,
                costBefore: 1.66,
                costAfter: 2.08,
                marginBefore: 86.9,
                marginAfter: 83.5,
                suggestedPrice: 15.5,
                deltaMargin: '-3,4%',
              },
              {
                title: 'Casquinha Waffle (120g)',
                currentPrice: 17.0,
                costBefore: 2.51,
                costAfter: 2.89,
                marginBefore: 85.2,
                marginAfter: 83.0,
                suggestedPrice: 18.0,
                deltaMargin: '-2,2%',
              },
              {
                title: 'Pote Viagem (500g)',
                currentPrice: 48.0,
                costBefore: 9.7,
                costAfter: 11.8,
                marginBefore: 79.8,
                marginAfter: 75.4,
                suggestedPrice: 52.0,
                deltaMargin: '-4,4%',
              },
            ].map((prod, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl p-3.5 border border-[#DAC1C2]/30 shadow-xs space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <h4 className="font-bold text-[#22191B]">{prod.title}</h4>
                    <span className="text-[11px] text-[#544244]">
                      Preço Atual: {formatBRL(prod.currentPrice)}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#FFDAD6] text-[#BA1A1A] font-bold text-[11px]">
                    {prod.deltaMargin} margem
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2 bg-[#FFF8F8] p-2 rounded-lg border border-[#DAC1C2]/20 text-xs text-center font-mono">
                  <div className="min-w-0 overflow-hidden">
                    <span className="text-[10px] text-[#877273] block font-sans truncate">Custo CPV</span>
                    <span className="text-[#877273] line-through text-[10px] sm:text-[11px] block truncate">
                      {formatBRL(prod.costBefore)}
                    </span>
                    <span className="font-bold text-[#BA1A1A] text-[11px] sm:text-xs block truncate">
                      {formatBRL(prod.costAfter)}
                    </span>
                  </div>
                  <div className="min-w-0 overflow-hidden">
                    <span className="text-[10px] text-[#877273] block font-sans truncate">Margem Líq.</span>
                    <span className="text-[#877273] text-[10px] sm:text-[11px] block truncate">{prod.marginBefore}%</span>
                    <span className="font-bold text-[#22191B] text-[11px] sm:text-xs block truncate">{prod.marginAfter}%</span>
                  </div>
                  <div className="min-w-0 overflow-hidden">
                    <span className="text-[10px] text-[#006B5F] block font-sans font-bold truncate">
                      Sugerido
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-[#006B5F] block mt-1 truncate">
                      {formatBRL(prod.suggestedPrice)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </section>
          </div>

          {/* Action buttons */}
          <div className="space-y-2 pt-1">
            <button
              onClick={() => {
                setSimToast('Cenário de reajuste gravado com sucesso!');
                setTimeout(() => setSimToast(null), 3000);
              }}
              className="w-full py-3 px-4 rounded-full bg-[#F58D99] text-[#712532] font-bold text-xs shadow-xs hover:brightness-105 active:scale-98 transition-all flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-base">save</span>
              Salvar Simulação de Cenário
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
