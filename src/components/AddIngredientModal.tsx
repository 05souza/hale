import React, { useState, useEffect } from 'react';
import { Ingredient } from '../types';
import { formatBRL, formatGrams } from '../utils/gelatoMath';

interface AddIngredientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (ingredient: Ingredient) => void;
  onDelete?: (id: string) => void;
  editingIngredient: Ingredient | null;
}

export const AddIngredientModal: React.FC<AddIngredientModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  editingIngredient,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Ingredient['category']>('Laticínios');
  const [brandOrSupplier, setBrandOrSupplier] = useState('');
  const [packageType, setPackageType] = useState('Caixas');
  
  // Campos para compra fracionada / embalagens (opcional)
  const [packageQty, setPackageQty] = useState(''); // ex: '30'
  const [unitVolume, setUnitVolume] = useState(''); // ex: '200'

  // Campos totais
  const [stockGrams, setStockGrams] = useState('5000');
  const [lastBatchCost, setLastBatchCost] = useState('60.00');
  const [maxCapacityGrams, setMaxCapacityGrams] = useState('10000');
  const [minStockThresholdGrams, setMinStockThresholdGrams] = useState('1500');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Perfil Nutricional / Físico-Químico por 100g (Regras Técnicas de Balanceamento)
  const [sugarsPercentage, setSugarsPercentage] = useState('0');
  const [fatPercentage, setFatPercentage] = useState('0');
  const [msnfPercentage, setMsnfPercentage] = useState('0');
  const [solidsPercentage, setSolidsPercentage] = useState('50');
  const [waterPercentage, setWaterPercentage] = useState('50');
  const [isStabilizer, setIsStabilizer] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    if (editingIngredient) {
      setName(editingIngredient.name);
      setCategory(editingIngredient.category);
      setBrandOrSupplier(editingIngredient.brandOrSupplier);
      setPackageType(editingIngredient.packageType || 'Caixas');
      setStockGrams(editingIngredient.stockGrams.toString());
      setMaxCapacityGrams(editingIngredient.maxCapacityGrams.toString());
      setLastBatchCost(editingIngredient.lastBatchCost.toString());
      setMinStockThresholdGrams(editingIngredient.minStockThresholdGrams.toString());

      setFatPercentage((editingIngredient.fatPercentage ?? 0).toString());
      setSugarsPercentage((editingIngredient.sugarsPercentage ?? 0).toString());
      setMsnfPercentage((editingIngredient.msnfPercentage ?? 0).toString());
      const solids = editingIngredient.solidsPercentage ?? 50;
      setSolidsPercentage(solids.toString());
      setWaterPercentage((editingIngredient.waterPercentage ?? Math.max(0, 100 - solids)).toString());
      setIsStabilizer(Boolean(editingIngredient.isStabilizer));
      
      if (editingIngredient.unitQuantity) {
        setPackageQty(editingIngredient.unitQuantity.toString());
      } else {
        setPackageQty('');
      }

      if (editingIngredient.unitVolumeGrams) {
        setUnitVolume(editingIngredient.unitVolumeGrams.toString());
      } else {
        setUnitVolume('');
      }
    } else {
      setName('');
      setCategory('Laticínios');
      setBrandOrSupplier('');
      setPackageType('Caixas');
      setPackageQty('');
      setUnitVolume('');
      setStockGrams('5000');
      setMaxCapacityGrams('10000');
      setLastBatchCost('50.00');
      setMinStockThresholdGrams('1500');
      setFatPercentage('0');
      setSugarsPercentage('0');
      setMsnfPercentage('0');
      setSolidsPercentage('50');
      setWaterPercentage('50');
      setIsStabilizer(false);
    }
  }, [editingIngredient, isOpen]);

  const handleSolidsChange = (val: string) => {
    setSolidsPercentage(val);
    const num = parseFloat(val.replace(',', '.'));
    if (!isNaN(num)) {
      setWaterPercentage(Math.max(0, 100 - num).toFixed(1).replace('.0', ''));
    }
  };

  const handleWaterChange = (val: string) => {
    setWaterPercentage(val);
    const num = parseFloat(val.replace(',', '.'));
    if (!isNaN(num)) {
      setSolidsPercentage(Math.max(0, 100 - num).toFixed(1).replace('.0', ''));
    }
  };

  const handleCategoryChange = (newCat: Ingredient['category']) => {
    setCategory(newCat);
    if (newCat === 'Água') {
      setSolidsPercentage('0');
      setWaterPercentage('100');
      setFatPercentage('0');
      setSugarsPercentage('0');
      setMsnfPercentage('0');
      setIsStabilizer(false);
      if (!packageType || packageType === 'Caixas') {
        setPackageType('Galão 20L');
      }
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    const lower = val.toLowerCase();
    if ((lower.includes('água') || lower.includes('agua')) && category === 'Laticínios') {
      setCategory('Água');
      setSolidsPercentage('0');
      setWaterPercentage('100');
      setFatPercentage('0');
      setSugarsPercentage('0');
      setMsnfPercentage('0');
      setIsStabilizer(false);
      if (!packageType || packageType === 'Caixas') {
        setPackageType('Galão 20L');
      }
    }
  };

  if (!isOpen) return null;

  // Atualização sincronizada ao digitar quantidade de embalagens
  const handlePackageQtyChange = (val: string) => {
    setPackageQty(val);
    const q = parseFloat(val.replace(',', '.'));
    const v = parseFloat(unitVolume.replace(',', '.'));
    if (!isNaN(q) && q > 0 && !isNaN(v) && v > 0) {
      const total = Math.round(q * v * 100) / 100;
      setStockGrams(total.toString());
    }
  };

  // Atualização sincronizada ao digitar peso/volume por unidade
  const handleUnitVolumeChange = (val: string) => {
    setUnitVolume(val);
    const q = parseFloat(packageQty.replace(',', '.'));
    const v = parseFloat(val.replace(',', '.'));
    if (!isNaN(q) && q > 0 && !isNaN(v) && v > 0) {
      const total = Math.round(q * v * 100) / 100;
      setStockGrams(total.toString());
    }
  };

  // Limpar cálculo fracionado para voltar ao modo direto
  const handleClearUnitCalculation = () => {
    setPackageQty('');
    setUnitVolume('');
  };

  // Cálculos dinâmicos
  const costNum = parseFloat(lastBatchCost.replace(',', '.')) || 0;
  const weightNum = parseFloat(stockGrams.replace(',', '.')) || 0;
  const qtyNum = parseFloat(packageQty.replace(',', '.')) || 0;
  const unitVolNum = parseFloat(unitVolume.replace(',', '.')) || 0;

  const isUnitCalcActive = qtyNum > 0 && unitVolNum > 0;
  const effectiveTotalGrams = weightNum > 0 ? weightNum : (isUnitCalcActive ? qtyNum * unitVolNum : 0);
  const computedCostPerGram = effectiveTotalGrams > 0 ? costNum / effectiveTotalGrams : 0;
  const costPerKg = computedCostPerGram * 1000;
  const costPerUnit = qtyNum > 0 && costNum > 0 ? costNum / qtyNum : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const fatVal = parseFloat(fatPercentage.replace(',', '.')) || 0;
    const sugarsVal = parseFloat(sugarsPercentage.replace(',', '.')) || 0;
    const msnfVal = parseFloat(msnfPercentage.replace(',', '.')) || 0;
    const solidsVal = parseFloat(solidsPercentage.replace(',', '.')) || 0;
    const waterVal = parseFloat(waterPercentage.replace(',', '.')) || Math.max(0, 100 - solidsVal);

    const newIng: Ingredient = {
      id: editingIngredient ? editingIngredient.id : 'ing-' + Date.now(),
      name: name.trim(),
      category,
      brandOrSupplier: brandOrSupplier.trim() || 'Fornecedor Local',
      packageType: packageType.trim() || 'Caixas',
      stockGrams: Math.max(0, effectiveTotalGrams),
      maxCapacityGrams: parseFloat(maxCapacityGrams) || 10000,
      lastBatchCost: costNum,
      costPerGram: computedCostPerGram,
      minStockThresholdGrams: parseFloat(minStockThresholdGrams) || 1000,
      pacFactor: editingIngredient?.pacFactor ?? (category === 'Açúcares/Bases' ? 100 : category === 'Água' ? 0 : 10),
      podFactor: editingIngredient?.podFactor ?? (category === 'Açúcares/Bases' ? 1.0 : category === 'Água' ? 0 : 0.05),
      fatPercentage: fatVal,
      sugarsPercentage: sugarsVal,
      msnfPercentage: msnfVal,
      solidsPercentage: solidsVal,
      waterPercentage: waterVal,
      isStabilizer: isStabilizer,
      unitQuantity: qtyNum > 0 ? qtyNum : undefined,
      unitVolumeGrams: unitVolNum > 0 ? unitVolNum : undefined,
    };

    onSave(newIng);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 md:p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-2xl w-full max-w-lg max-h-[88vh] overflow-hidden flex flex-col shadow-2xl">
        
        {/* Cabeçalho do Modal */}
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#98434F] text-white flex items-center justify-center shadow-xs">
              <span className="material-symbols-outlined text-lg">
                {editingIngredient ? 'tune' : 'add_box'}
              </span>
            </div>
            <div>
              <h3 className="font-bold text-[#22191B] text-base leading-tight">
                {editingIngredient ? 'Repor / Calibrar Insumo' : 'Cadastrar Novo Insumo'}
              </h3>
              <p className="text-[11px] text-[#544244]">
                {editingIngredient 
                  ? `Calibração de lote e custo para ${editingIngredient.name}`
                  : 'Entrada de mercadoria e cálculo automático de custo/g'}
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

        {/* Formulário com Scroll elegante */}
        <form onSubmit={handleSubmit} className="p-4 overflow-y-auto custom-scrollbar space-y-3.5 flex-1 min-h-0 text-xs overscroll-contain">
          
          {/* Dados Gerais: Nome */}
          <div>
            <label className="font-bold text-[#22191B] block mb-1">
              Nome do Ingrediente *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="ex: Água Mineral Filtrada, Leite Tipo A, Pistache..."
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs font-medium"
            />
          </div>

          {/* Categoria e Fornecedor */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Categoria *</label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as any)}
                className="w-full h-10 px-2.5 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs font-medium"
              >
                <option value="Água">💧 Água (Água Mineral / Líquidos)</option>
                <option value="Laticínios">🥛 Laticínios</option>
                <option value="Açúcares/Bases">🍬 Açúcares/Bases</option>
                <option value="Pastas & Sabores">🥜 Pastas & Sabores</option>
                <option value="Frutas">🍓 Frutas</option>
                <option value="Embalagens">📦 Embalagens</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Fornecedor / Marca</label>
              <input
                type="text"
                value={brandOrSupplier}
                onChange={(e) => setBrandOrSupplier(e.target.value)}
                placeholder="ex: Fazenda Bela Vista, Nestlé"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs font-medium"
              />
            </div>
          </div>

          {/* NOVO BLOCO: Compra por Unidades / Embalagens (Multiplicação Automática) */}
          <div className="bg-[#FFF0F2]/70 border border-[#DAC1C2]/60 rounded-xl p-3 space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[#98434F]">
                <span className="material-symbols-outlined text-base">inventory_2</span>
                <span className="font-bold text-xs">Cálculo por Embalagens / Fardos</span>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold transition-all ${
                isUnitCalcActive 
                  ? 'bg-[#006B5F] text-white shadow-2xs' 
                  : 'bg-[#DAC1C2]/40 text-[#544244]'
              }`}>
                {isUnitCalcActive ? 'Multiplicação Ativa' : 'Opcional'}
              </span>
            </div>

            <p className="text-[11px] text-[#544244] leading-tight">
              Preencha para calcular o volume total multiplicando a quantidade pelo peso unitário (ex: 30 caixas de 200g). Caso não informe, use os campos diretos abaixo.
            </p>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 items-end">
              {/* Quantidade */}
              <div className="min-w-0">
                <label className="font-bold text-[#22191B] block mb-1 text-[10px] sm:text-[11px] truncate">
                  Qtde Comprada
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={packageQty}
                  onChange={(e) => handlePackageQtyChange(e.target.value)}
                  placeholder="ex: 30"
                  className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono font-bold focus:ring-1 focus:ring-[#98434F] outline-none text-center shadow-2xs"
                />
              </div>

              {/* Volume por unidade */}
              <div className="min-w-0">
                <label className="font-bold text-[#22191B] block mb-1 text-[10px] sm:text-[11px] truncate">
                  Peso Unit. (g)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={unitVolume}
                  onChange={(e) => handleUnitVolumeChange(e.target.value)}
                  placeholder="ex: 200"
                  className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono font-bold focus:ring-1 focus:ring-[#98434F] outline-none text-center shadow-2xs"
                />
              </div>

              {/* Tipo de Embalagem */}
              <div className="min-w-0">
                <label className="font-bold text-[#22191B] block mb-1 text-[10px] sm:text-[11px] truncate">
                  Embalagem
                </label>
                <select
                  value={packageType}
                  onChange={(e) => setPackageType(e.target.value)}
                  className="w-full h-10 px-1.5 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-medium focus:ring-1 focus:ring-[#98434F] outline-none text-[11px] sm:text-xs shadow-2xs"
                >
                  <option value="Caixas">Caixas (cx)</option>
                  <option value="Pacotes">Pacotes (pct)</option>
                  <option value="Latas">Latas</option>
                  <option value="Garrafas">Garrafas</option>
                  <option value="Baldes">Baldes</option>
                  <option value="Potes">Potes</option>
                  <option value="Unidades">Unidades</option>
                </select>
              </div>
            </div>

            {/* Aviso visual do cálculo multiplicado ativo */}
            {isUnitCalcActive && (
              <div className="bg-[#E6FAF7] border border-[#006B5F]/20 rounded-lg px-2.5 py-1.5 flex items-center justify-between text-[11px] text-[#006B5F] animate-in fade-in">
                <span className="flex items-center gap-1 font-medium">
                  <span className="material-symbols-outlined text-sm">calculate</span>
                  Multiplicação: <strong>{qtyNum} {packageType.toLowerCase()}</strong> × <strong>{unitVolNum}g</strong> = <strong className="font-mono">{formatGrams(qtyNum * unitVolNum)}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleClearUnitCalculation}
                  className="text-[10px] text-[#BA1A1A] hover:underline font-bold ml-2 cursor-pointer flex items-center gap-0.5"
                  title="Limpar campos unitários e usar apenas valores diretos"
                >
                  <span className="material-symbols-outlined text-xs">backspace</span>
                  Limpar
                </button>
              </div>
            )}
          </div>

          {/* Preço Pago no Lote e Volume Total */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">
                Preço Pago no Lote (R$) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 font-bold text-[#544244] font-mono text-xs">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={lastBatchCost}
                  onChange={(e) => setLastBatchCost(e.target.value)}
                  placeholder="96.00"
                  className="w-full h-10 pl-9 pr-3 bg-white border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono font-bold focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-[#22191B]">
                  Volume Total (g) *
                </label>
                {isUnitCalcActive && (
                  <span className="text-[10px] text-[#006B5F] font-bold flex items-center gap-0.5">
                    <span className="material-symbols-outlined text-xs">check_circle</span>
                    Automático
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={stockGrams}
                  onChange={(e) => setStockGrams(e.target.value)}
                  placeholder="6000"
                  className={`w-full h-10 px-3 bg-white border rounded-lg text-[#22191B] font-mono font-bold focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs ${
                    isUnitCalcActive 
                      ? 'border-[#006B5F]/50 ring-1 ring-[#006B5F]/20' 
                      : 'border-[#DAC1C2]/60'
                  }`}
                />
                <span className="absolute right-3 top-2.5 text-[#544244] font-bold text-xs pointer-events-none">
                  g
                </span>
              </div>
            </div>
          </div>

          {/* PAINEL DE RESULTADOS: Preço por volume e métricas automáticas */}
          <div className="p-3 bg-gradient-to-br from-[#E6FAF7] to-[#D5F5F0] border border-[#006B5F]/25 rounded-xl space-y-2 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#006B5F]/15 pb-2">
              <span className="text-xs text-[#006B5F] font-bold flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">price_change</span>
                Preço por Volume Calculado:
              </span>
              <span className="text-base font-bold text-[#006B5F] font-mono">
                R$ {computedCostPerGram.toFixed(4).replace('.', ',')} <span className="text-xs font-normal">/ g</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center text-[11px] pt-0.5">
              <div className="bg-white/80 rounded-lg p-1.5 border border-[#006B5F]/10">
                <span className="text-[10px] text-[#544244] block">Equivalente por Kg</span>
                <span className="font-bold text-[#006B5F] font-mono text-xs">
                  {formatBRL(costPerKg)} / kg
                </span>
              </div>

              {qtyNum > 0 ? (
                <div className="bg-white/80 rounded-lg p-1.5 border border-[#006B5F]/10">
                  <span className="text-[10px] text-[#544244] block">Custo por {packageType.slice(0, -1) || 'Unidade'}</span>
                  <span className="font-bold text-[#98434F] font-mono text-xs">
                    {formatBRL(costPerUnit)} / un
                  </span>
                </div>
              ) : (
                <div className="bg-white/80 rounded-lg p-1.5 border border-[#006B5F]/10">
                  <span className="text-[10px] text-[#544244] block">Modo de Entrada</span>
                  <span className="font-bold text-[#544244] text-xs">
                    Direto (R$ + g)
                  </span>
                </div>
              )}

              <div className="col-span-2 sm:col-span-1 bg-white/80 rounded-lg p-1.5 border border-[#006B5F]/10">
                <span className="text-[10px] text-[#544244] block">Lote Total</span>
                <span className="font-bold text-[#22191B] font-mono text-xs">
                  {formatGrams(effectiveTotalGrams)}
                </span>
              </div>
            </div>

            {/* Fórmula explicativa do cálculo */}
            <div className="text-[10px] text-[#006B5F]/80 font-mono text-center pt-0.5 truncate">
              {isUnitCalcActive ? (
                <span>
                  Fórmula: {formatBRL(costNum)} ÷ ({qtyNum} × {unitVolNum}g) = R$ {computedCostPerGram.toFixed(4).replace('.', ',')}/g ({formatBRL(costPerUnit)}/un)
                </span>
              ) : (
                <span>
                  Fórmula: {formatBRL(costNum)} ÷ {effectiveTotalGrams}g = R$ {computedCostPerGram.toFixed(4).replace('.', ',')}/g
                </span>
              )}
            </div>
          </div>

          {/* PERFIL FÍSICO-QUÍMICO POR 100g (Regras de Balanceamento do Gelato) */}
          <div className="p-3.5 bg-white border border-[#DAC1C2]/60 rounded-xl space-y-3 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#DAC1C2]/30 pb-2">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[#98434F] text-base">science</span>
                <div>
                  <h4 className="text-xs font-bold text-[#22191B]">Perfil Físico-Químico (por 100g)</h4>
                  <p className="text-[10px] text-[#544244]">Base técnica para balanceamento automático de calda</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F58D99]/20 text-[#98434F]">
                Norma Gelato
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {/* Açúcares */}
              <div>
                <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                  Açúcares (g / %)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={sugarsPercentage}
                    onChange={(e) => setSugarsPercentage(e.target.value)}
                    placeholder="ex: 100 ou 55"
                    className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">%</span>
                </div>
                <span className="text-[9px] text-[#877273]">Equiv. Sacarose</span>
              </div>

              {/* Gordura */}
              <div>
                <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                  Gordura (g / %)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={fatPercentage}
                    onChange={(e) => setFatPercentage(e.target.value)}
                    placeholder="ex: 35 ou 6.5"
                    className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">%</span>
                </div>
                <span className="text-[9px] text-[#877273]">Gordura Láctea / Vegetal</span>
              </div>

              {/* MSNF (Sólidos Lácteos Não Gordurosos) */}
              <div>
                <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                  MSNF / SLNG (g / %)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={msnfPercentage}
                    onChange={(e) => setMsnfPercentage(e.target.value)}
                    placeholder="ex: 96 ou 8.9"
                    className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">%</span>
                </div>
                <span className="text-[9px] text-[#877273]">Sólidos Lácteos Magros</span>
              </div>

              {/* Sólidos Totais */}
              <div>
                <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                  Sólidos Totais (%)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={solidsPercentage}
                    onChange={(e) => handleSolidsChange(e.target.value)}
                    placeholder="ex: 98 ou 70"
                    className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">%</span>
                </div>
                <span className="text-[9px] text-[#877273]">Matéria Seca Total</span>
              </div>

              {/* Água */}
              <div>
                <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                  Água Livre (%)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={waterPercentage}
                    onChange={(e) => handleWaterChange(e.target.value)}
                    placeholder="ex: 30 ou 87.5"
                    className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                  />
                  <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">%</span>
                </div>
                <span className="text-[9px] text-[#877273]">100% - Sólidos</span>
              </div>

              {/* Toggle Estabilizante */}
              <div className="flex flex-col justify-end">
                <label className="flex items-center gap-2 p-2 bg-[#FFF0F2] rounded-lg border border-[#DAC1C2]/40 cursor-pointer hover:bg-[#FBEAEC] transition-colors h-9">
                  <input
                    type="checkbox"
                    checked={isStabilizer}
                    onChange={(e) => setIsStabilizer(e.target.checked)}
                    className="w-4 h-4 text-[#98434F] rounded border-[#DAC1C2] focus:ring-[#98434F]"
                  />
                  <span className="text-[11px] font-bold text-[#712532] leading-tight">
                    É Estabilizante / Base Neutra
                  </span>
                </label>
                <span className="text-[9px] text-[#877273] mt-1 pl-1">Faixa de 0,2%–0,4%</span>
              </div>
            </div>
          </div>

          {/* Parâmetros de Gestão de Estoque */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">
                Capacidade Máx (g)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={maxCapacityGrams}
                onChange={(e) => setMaxCapacityGrams(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs font-medium"
              />
            </div>
            <div>
              <label className="font-bold text-[#22191B] block mb-1">
                Ponto Reposição Mínimo (g)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={minStockThresholdGrams}
                onChange={(e) => setMinStockThresholdGrams(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs font-medium"
              />
            </div>
          </div>

          {/* Rodapé / Ações */}
          <div className="pt-2 flex items-center justify-between border-t border-[#DAC1C2]/30">
            {editingIngredient && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-1.5 bg-[#FFF0F2] p-1.5 rounded-xl border border-[#BA1A1A]/30">
                  <span className="text-xs text-[#BA1A1A] font-bold">Excluir?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingIngredient.id);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#BA1A1A] text-white text-xs font-bold hover:bg-[#93000A] active:scale-95"
                  >
                    Sim
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 rounded-full bg-white border border-[#DAC1C2] text-xs font-semibold text-[#544244]"
                  >
                    Não
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="px-3 py-2 rounded-full bg-[#FFDAD6] text-[#BA1A1A] hover:bg-[#BA1A1A] hover:text-white text-xs font-bold transition-colors flex items-center gap-1 active:scale-95"
                >
                  <span className="material-symbols-outlined text-sm">delete</span>
                  <span>Excluir</span>
                </button>
              )
            ) : (
              <div></div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#98434F] text-white hover:brightness-110 text-xs font-bold shadow-xs active:scale-95 transition-all flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">save</span>
                <span>Salvar Insumo</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
