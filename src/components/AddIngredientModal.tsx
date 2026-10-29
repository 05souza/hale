import React, { useState, useEffect, useMemo } from 'react';
import { Ingredient } from '../types';
import {
  formatBRL,
  formatGrams,
  DuplicateCandidate,
  detectDuplicateIngredients,
} from '../utils/gelatoMath';
import { DuplicateIngredientModal } from './DuplicateIngredientModal';

interface AddIngredientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (ingredient: Ingredient) => void;
  onDelete?: (id: string) => void;
  editingIngredient: Ingredient | null;
  existingIngredients?: Ingredient[];
  onShowToast?: (msg: string) => void;
}

export const AddIngredientModal: React.FC<AddIngredientModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  editingIngredient,
  existingIngredients = [],
  onShowToast,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Ingredient['category']>('Laticínios');
  const [brandOrSupplier, setBrandOrSupplier] = useState('');
  const [packageType, setPackageType] = useState('Caixas');
  
  // Estado para alerta de duplicidade (User Story: Gestor de Estoque)
  const [detectedDuplicate, setDetectedDuplicate] = useState<DuplicateCandidate | null>(null);
  const [detectedDuplicates, setDetectedDuplicates] = useState<DuplicateCandidate[]>([]);
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [pendingNewIngredient, setPendingNewIngredient] = useState<Ingredient | null>(null);
  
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

  // Informações Nutricionais ANVISA por 100g (RDC 429 / IN 75)
  const [carbohydrates, setCarbohydrates] = useState('');
  const [proteins, setProteins] = useState('');
  const [totalFat, setTotalFat] = useState('');
  const [fibers, setFibers] = useState('');
  const [sodiumMg, setSodiumMg] = useState('');
  const [calciumMg, setCalciumMg] = useState('');
  const [saturatedFat, setSaturatedFat] = useState('');
  const [addedSugars, setAddedSugars] = useState('');
  const [showExtraNutrients, setShowExtraNutrients] = useState(false);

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

      const fatVal = (editingIngredient.totalFatPercentage !== undefined
        ? editingIngredient.totalFatPercentage
        : editingIngredient.fatPercentage ?? 0).toString();
      setFatPercentage(fatVal);
      setTotalFat(fatVal !== '0' ? fatVal : '');
      setSugarsPercentage((editingIngredient.sugarsPercentage ?? 0).toString());
      setMsnfPercentage((editingIngredient.msnfPercentage ?? 0).toString());
      const solids = editingIngredient.solidsPercentage ?? 50;
      setSolidsPercentage(solids.toString());
      setWaterPercentage((editingIngredient.waterPercentage ?? Math.max(0, 100 - solids)).toString());
      setIsStabilizer(Boolean(editingIngredient.isStabilizer));

      setCarbohydrates(editingIngredient.carbohydratesPercentage !== undefined ? editingIngredient.carbohydratesPercentage.toString() : '');
      setProteins(editingIngredient.proteinsPercentage !== undefined ? editingIngredient.proteinsPercentage.toString() : '');
      setFibers(editingIngredient.fibersPercentage !== undefined ? editingIngredient.fibersPercentage.toString() : '');
      setSodiumMg(editingIngredient.sodiumMg !== undefined ? editingIngredient.sodiumMg.toString() : '');
      setCalciumMg(editingIngredient.calciumMg !== undefined ? editingIngredient.calciumMg.toString() : '');
      setSaturatedFat(editingIngredient.saturatedFatPercentage !== undefined ? editingIngredient.saturatedFatPercentage.toString() : '');
      setAddedSugars(editingIngredient.addedSugarsPercentage !== undefined ? editingIngredient.addedSugarsPercentage.toString() : '');
      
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
      setTotalFat('');
      setSugarsPercentage('0');
      setMsnfPercentage('0');
      setSolidsPercentage('50');
      setWaterPercentage('50');
      setIsStabilizer(false);
      setCarbohydrates('');
      setProteins('');
      setFibers('');
      setSodiumMg('');
      setCalciumMg('');
      setSaturatedFat('');
      setAddedSugars('');
      setShowExtraNutrients(false);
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

  const handleSugarsChange = (val: string) => {
    setSugarsPercentage(val);
    if (!carbohydrates || carbohydrates === sugarsPercentage) {
      setCarbohydrates(val);
    }
  };

  const handleFatChange = (val: string) => {
    setFatPercentage(val);
    setTotalFat(val);
  };

  const handleTotalFatChange = (val: string) => {
    setTotalFat(val);
    setFatPercentage(val);
  };

  const handleCategoryChange = (newCat: Ingredient['category']) => {
    setCategory(newCat);
    if (newCat === 'Embalagens') {
      setSolidsPercentage('0');
      setWaterPercentage('0');
      setFatPercentage('0');
      setTotalFat('0');
      setSugarsPercentage('0');
      setMsnfPercentage('0');
      setIsStabilizer(false);
      setCarbohydrates('0');
      setProteins('0');
      setFibers('0');
      setSodiumMg('0');
      setCalciumMg('0');
      setSaturatedFat('0');
      setAddedSugars('0');
      setPackageQty('');
      setUnitVolume('');
      setPackageType('Unidades');
      if (stockGrams === '5000' && !editingIngredient) {
        setStockGrams('500');
        setMaxCapacityGrams('2000');
        setMinStockThresholdGrams('100');
        setLastBatchCost('180.00');
      }
    } else if (newCat === 'Água') {
      setSolidsPercentage('0');
      setWaterPercentage('100');
      setFatPercentage('0');
      setTotalFat('0');
      setSugarsPercentage('0');
      setMsnfPercentage('0');
      setIsStabilizer(false);
      setCarbohydrates('0');
      setProteins('0');
      setFibers('0');
      setSodiumMg('5');
      setCalciumMg('8');
      setSaturatedFat('0');
      setAddedSugars('0');
      if (!packageType || packageType === 'Caixas') {
        setPackageType('Galão 20L');
      }
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    const lower = val
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (
      (lower.includes('copo') ||
        lower.includes('copinho') ||
        lower.includes('pazinha') ||
        lower.includes('tampa') ||
        lower.includes('sacola') ||
        lower.includes('isopor') ||
        lower.includes('pote termico') ||
        lower.includes('embalag')) &&
      category !== 'Embalagens'
    ) {
      handleCategoryChange('Embalagens');
    } else if ((lower.includes('agua') || lower.includes('mineral')) && category === 'Laticínios') {
      handleCategoryChange('Água');
    } else if (
      (lower.includes('acucar') ||
        lower.includes('sacarose') ||
        lower.includes('dextrose') ||
        lower.includes('glicose') ||
        lower.includes('frutose') ||
        lower.includes('maltodextrina') ||
        lower.includes('trealose') ||
        lower.includes('eritritol') ||
        lower.includes('xilitol') ||
        lower.includes('base neutra') ||
        lower.includes('estabilizante') ||
        lower.includes('liga neutra')) &&
      category === 'Laticínios'
    ) {
      handleCategoryChange('Açúcares/Bases');
    }
  };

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
  const isPackaging = category === 'Embalagens';
  const costNum = parseFloat(lastBatchCost.replace(',', '.')) || 0;
  const weightNum = parseFloat(stockGrams.replace(',', '.')) || 0;
  const qtyNum = parseFloat(packageQty.replace(',', '.')) || 0;
  const unitVolNum = parseFloat(unitVolume.replace(',', '.')) || 0;

  const isUnitCalcActive = !isPackaging && qtyNum > 0 && unitVolNum > 0;
  const effectiveTotalGrams = isPackaging
    ? weightNum
    : weightNum > 0
    ? weightNum
    : isUnitCalcActive
    ? qtyNum * unitVolNum
    : 0;

  const computedCostPerUnit = weightNum > 0 ? costNum / weightNum : 0;
  const computedCostPerGram = isPackaging
    ? computedCostPerUnit
    : effectiveTotalGrams > 0
    ? costNum / effectiveTotalGrams
    : 0;
  const costPerKg = computedCostPerGram * 1000;
  const costPerUnit = qtyNum > 0 && costNum > 0 ? costNum / qtyNum : 0;

  // Detecção em tempo real para alerta proativo ao digitar o nome
  const liveDuplicates = useMemo(() => {
    if (editingIngredient || !existingIngredients || existingIngredients.length === 0) return [];
    return detectDuplicateIngredients(name, existingIngredients);
  }, [name, existingIngredients, editingIngredient]);

  const primaryLiveDuplicate = liveDuplicates.length > 0 ? liveDuplicates[0] : null;

  // Handlers para o modal de resolução de duplicidade
  const handleUnifyWithExisting = (existing: Ingredient, updated: Ingredient) => {
    onSave(updated);
    setIsDuplicateModalOpen(false);
    onClose();
    if (onShowToast) {
      onShowToast(
        `Saldo de "${existing.name}" unificado para ${(updated.stockGrams / 1000).toFixed(1)} kg com Custo Médio Ponderado de ${formatBRL(updated.costPerGram * 1000)}/kg!`
      );
    }
  };

  const handleCreateAsNew = () => {
    if (pendingNewIngredient) {
      onSave(pendingNewIngredient);
      if (onShowToast) {
        onShowToast(
          `Insumo "${pendingNewIngredient.name}" cadastrado como novo registro separado com sucesso!`
        );
      }
    }
    setIsDuplicateModalOpen(false);
    onClose();
  };

  const handleCancelDuplicate = () => {
    setIsDuplicateModalOpen(false);
    // Cenário 3: Cancelar a operação ao identificar duplicidade por engano
    // "Então a entrada do insumo deve ser interrompida E nenhum dado deve ser alterado no estoque ou no catálogo"
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const fatVal = isPackaging
      ? 0
      : totalFat !== ''
      ? parseFloat(totalFat.replace(',', '.')) || 0
      : parseFloat(fatPercentage.replace(',', '.')) || 0;

    const sugarsVal = isPackaging ? 0 : parseFloat(sugarsPercentage.replace(',', '.')) || 0;
    const msnfVal = isPackaging ? 0 : parseFloat(msnfPercentage.replace(',', '.')) || 0;
    const solidsVal = isPackaging ? 0 : parseFloat(solidsPercentage.replace(',', '.')) || 0;
    const waterVal = isPackaging ? 0 : parseFloat(waterPercentage.replace(',', '.')) || Math.max(0, 100 - solidsVal);

    const calciumVal = isPackaging
      ? 0
      : calciumMg !== ''
      ? parseFloat(calciumMg.replace(',', '.')) || 0
      : msnfVal > 0
      ? Math.round(msnfVal * 13) // Estimativa clássica leite: ~13mg de cálcio por grama de MSNF
      : 0;

    const carbsVal = isPackaging
      ? 0
      : carbohydrates !== ''
      ? parseFloat(carbohydrates.replace(',', '.')) || 0
      : sugarsVal;

    const proteinsVal = isPackaging
      ? 0
      : proteins !== ''
      ? parseFloat(proteins.replace(',', '.')) || 0
      : msnfVal > 0
      ? Math.round(msnfVal * 0.36 * 10) / 10
      : 0;

    const fibersVal = isPackaging
      ? 0
      : fibers !== ''
      ? parseFloat(fibers.replace(',', '.')) || 0
      : 0;

    const sodiumVal = isPackaging
      ? 0
      : sodiumMg !== ''
      ? parseFloat(sodiumMg.replace(',', '.')) || 0
      : msnfVal > 0
      ? Math.round(msnfVal * 5)
      : 0;

    const satFatVal = isPackaging
      ? 0
      : saturatedFat !== ''
      ? parseFloat(saturatedFat.replace(',', '.')) || 0
      : Math.round(fatVal * 0.6 * 10) / 10;

    const addedSugarsVal = isPackaging
      ? 0
      : addedSugars !== ''
      ? parseFloat(addedSugars.replace(',', '.')) || 0
      : category === 'Açúcares/Bases'
      ? sugarsVal
      : 0;

    const newIng: Ingredient = {
      id: editingIngredient ? editingIngredient.id : 'ing-' + Date.now(),
      name: name.trim(),
      category,
      brandOrSupplier: brandOrSupplier.trim() || 'Fornecedor Local',
      packageType: packageType.trim() || (isPackaging ? 'Unidades' : 'Caixas'),
      stockGrams: Math.max(0, effectiveTotalGrams),
      maxCapacityGrams: parseFloat(maxCapacityGrams) || (isPackaging ? 1000 : 10000),
      lastBatchCost: costNum,
      costPerGram: computedCostPerGram,
      minStockThresholdGrams: parseFloat(minStockThresholdGrams) || (isPackaging ? 100 : 1000),
      pacFactor: isPackaging ? 0 : (editingIngredient?.pacFactor ?? (category === 'Açúcares/Bases' ? 100 : category === 'Água' ? 0 : 10)),
      podFactor: isPackaging ? 0 : (editingIngredient?.podFactor ?? (category === 'Açúcares/Bases' ? 1.0 : category === 'Água' ? 0 : 0.05)),
      fatPercentage: fatVal,
      totalFatPercentage: fatVal,
      sugarsPercentage: sugarsVal,
      msnfPercentage: msnfVal,
      solidsPercentage: solidsVal,
      waterPercentage: waterVal,
      isStabilizer: isPackaging ? false : isStabilizer,
      unitQuantity: isPackaging ? weightNum : (qtyNum > 0 ? qtyNum : undefined),
      unitVolumeGrams: isPackaging ? undefined : (unitVolNum > 0 ? unitVolNum : undefined),
      carbohydratesPercentage: carbsVal,
      proteinsPercentage: proteinsVal,
      fibersPercentage: fibersVal,
      sodiumMg: sodiumVal,
      calciumMg: calciumVal,
      saturatedFatPercentage: satFatVal,
      addedSugarsPercentage: addedSugarsVal,
    };

    // Alerta de duplicidade de insumos ao cadastrar um novo (User Story Gestor de Estoque)
    if (!editingIngredient && existingIngredients && existingIngredients.length > 0) {
      const duplicates = detectDuplicateIngredients(newIng.name, existingIngredients);
      if (duplicates.length > 0) {
        setPendingNewIngredient(newIng);
        setDetectedDuplicates(duplicates);
        setDetectedDuplicate(duplicates[0]);
        setIsDuplicateModalOpen(true);
        return;
      }
    }

    onSave(newIng);
    onClose();
  };

  if (!isOpen) return null;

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

            {/* Alerta Proativo de Duplicidade em Tempo Real */}
            {liveDuplicates.length > 0 && !editingIngredient && (
              <div className="mt-2 p-2.5 bg-[#FEF7EC] border border-[#F7C98B]/70 rounded-xl flex items-start justify-between gap-2 text-xs text-[#8A4A00] animate-in fade-in">
                <div className="flex items-start gap-2 min-w-0">
                  <span className="material-symbols-outlined text-base text-[#B25E00] shrink-0 mt-0.5">
                    content_copy
                  </span>
                  <div>
                    <p className="font-bold text-[#B25E00] leading-tight flex items-center gap-1 flex-wrap">
                      <span>Insumo(s) similar(es) em estoque:</span>
                      {liveDuplicates.map((cand, idx) => (
                        <span key={cand.ingredient.id} className="text-[#22191B] font-bold">
                          "{cand.ingredient.name}" ({formatGrams(cand.ingredient.stockGrams)}){idx < liveDuplicates.length - 1 ? ',' : ''}
                        </span>
                      ))}
                    </p>
                    <p className="text-[11px] text-[#544244] mt-0.5">
                      {liveDuplicates.length === 1
                        ? `Saldo: ${(liveDuplicates[0].ingredient.stockGrams / 1000).toFixed(1)} kg • Custo atual: ${formatBRL(liveDuplicates[0].ingredient.costPerGram * 1000)}/kg`
                        : `${liveDuplicates.length} insumos equivalentes encontrados no catálogo de estoque.`}
                    </p>
                    <p className="text-[10px] text-[#8A4A00] mt-0.5">
                      💡 Ao clicar em <strong>Salvar Insumo</strong>, você poderá unificar o Custo Médio Ponderado (CMP) ou separar por especificação técnica/marca.
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#B25E00] text-white shrink-0">
                  {liveDuplicates.length} {liveDuplicates.length === 1 ? 'Similar' : 'Similares'}
                </span>
              </div>
            )}
          </div>

          {/* Categoria e Fornecedor */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Categoria *</label>
              <select
                value={category === 'Açúcares' ? 'Açúcares/Bases' : category}
                onChange={(e) => handleCategoryChange(e.target.value as any)}
                className="w-full h-10 px-2.5 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs font-medium"
              >
                <option value="Água">💧 Água (Água Mineral / Líquidos)</option>
                <option value="Laticínios">🥛 Laticínios</option>
                <option value="Açúcares/Bases">🍬 Açúcares & Bases (Sacarose, Dextrose, Neutra...)</option>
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

          {/* BLOCO: Compra por Unidades / Embalagens Fracionadas (Apenas para ingredientes com peso em gramas) */}
          {!isPackaging && (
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
          )}

          {/* Preço Pago no Lote e Volume / Quantidade Total */}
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
                  {isPackaging ? 'Quantidade em Estoque (un) *' : 'Volume Total (g) *'}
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
                  placeholder={isPackaging ? '500' : '6000'}
                  className={`w-full h-10 px-3 bg-white border rounded-lg text-[#22191B] font-mono font-bold focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs ${
                    isUnitCalcActive 
                      ? 'border-[#006B5F]/50 ring-1 ring-[#006B5F]/20' 
                      : 'border-[#DAC1C2]/60'
                  }`}
                />
                <span className="absolute right-3 top-2.5 text-[#544244] font-bold text-xs pointer-events-none">
                  {isPackaging ? 'un' : 'g'}
                </span>
              </div>
            </div>
          </div>

          {/* PAINEL DE RESULTADOS: Preço por volume/unidade e métricas automáticas */}
          {isPackaging ? (
            <div className="p-3 bg-gradient-to-br from-[#E6FAF7] to-[#D5F5F0] border border-[#006B5F]/25 rounded-xl space-y-2 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#006B5F]/15 pb-2">
                <span className="text-xs text-[#006B5F] font-bold flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base">price_change</span>
                  Custo Unitário da Embalagem:
                </span>
                <span className="text-base font-bold text-[#006B5F] font-mono">
                  {formatBRL(computedCostPerUnit)} <span className="text-xs font-normal">/ un</span>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-[11px] pt-0.5">
                <div className="bg-white/80 rounded-lg p-1.5 border border-[#006B5F]/10">
                  <span className="text-[10px] text-[#544244] block">Quantidade em Estoque</span>
                  <span className="font-bold text-[#006B5F] font-mono text-xs">
                    {Math.round(weightNum).toLocaleString('pt-BR')} un
                  </span>
                </div>

                <div className="bg-white/80 rounded-lg p-1.5 border border-[#006B5F]/10">
                  <span className="text-[10px] text-[#544244] block">Custo por Unidade</span>
                  <span className="font-bold text-[#98434F] font-mono text-xs">
                    {formatBRL(computedCostPerUnit)} / un
                  </span>
                </div>

                <div className="bg-white/80 rounded-lg p-1.5 border border-[#006B5F]/10">
                  <span className="text-[10px] text-[#544244] block">Valor Total do Lote</span>
                  <span className="font-bold text-[#22191B] font-mono text-xs">
                    {formatBRL(costNum)}
                  </span>
                </div>
              </div>

              <div className="text-[10px] text-[#006B5F]/80 font-mono text-center pt-0.5 truncate">
                Fórmula: {formatBRL(costNum)} ÷ {Math.round(weightNum)} un = {formatBRL(computedCostPerUnit)} / unidade
              </div>
            </div>
          ) : (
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
          )}

          {/* PERFIL FÍSICO-QUÍMICO: Omitido para Embalagens, ativo para insumos de calda */}
          {isPackaging ? (
            <div className="p-3.5 bg-white border border-[#DAC1C2]/60 rounded-xl flex items-center gap-3 shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-[#FFF0F2] text-[#98434F] flex items-center justify-center shrink-0 border border-[#F58D99]/30">
                <span className="material-symbols-outlined text-xl">takeout_dining</span>
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#22191B]">Insumo do Tipo Embalagem (Descartável)</h4>
                <p className="text-[11px] text-[#544244] mt-0.5 leading-snug">
                  Embalagens não utilizam cálculo em gramas nem perfil físico-químico (PAC, POD, gordura e sólidos são exclusivos para formulações de caldas). O controle é feito por <strong>unidade</strong>.
                </p>
              </div>
            </div>
          ) : (
            <>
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
                      onChange={(e) => handleSugarsChange(e.target.value)}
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
                    Gordura Total (%)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={fatPercentage}
                      onChange={(e) => handleFatChange(e.target.value)}
                      placeholder="ex: 35 ou 6.5"
                      className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#98434F] outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">%</span>
                  </div>
                  <span className="text-[9px] text-[#877273]">Gorduras Totais (Sync)</span>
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

            {/* PERFIL NUTRICIONAL ANVISA (RDC 429 / IN 75 por 100g) */}
            <div className="p-3.5 bg-white border border-[#DAC1C2]/60 rounded-xl space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#DAC1C2]/30 pb-2">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[#006B5F] text-base">nutrition</span>
                  <div>
                    <h4 className="text-xs font-bold text-[#22191B]">Informações Nutricionais ANVISA (por 100g)</h4>
                    <p className="text-[10px] text-[#544244]">Dados do laudo/rótulo do fornecedor para rotulagem (RDC 429/20 & IN 75/20)</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#006B5F]/10 text-[#006B5F]">
                  Rótulo Obrigatório
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {/* Carboidratos */}
                <div>
                  <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                    Carboidratos (g)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={carbohydrates}
                      onChange={(e) => setCarbohydrates(e.target.value)}
                      placeholder={sugarsPercentage || 'ex: 20'}
                      className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#006B5F] outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">g</span>
                  </div>
                  <span className="text-[9px] text-[#877273]">Totais (inc. açúcares)</span>
                </div>

                {/* Proteínas */}
                <div>
                  <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                    Proteínas (g)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={proteins}
                      onChange={(e) => setProteins(e.target.value)}
                      placeholder="ex: 3.2 ou 21"
                      className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#006B5F] outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">g</span>
                  </div>
                  <span className="text-[9px] text-[#877273]">Teor proteico</span>
                </div>

                {/* Gorduras Totais */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#22191B] text-[11px]">
                      Gorduras Totais (g) *
                    </label>
                    <span className="text-[9px] text-[#006B5F] font-bold bg-[#E6FAF7] px-1 rounded">
                      Sync
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={totalFat}
                      onChange={(e) => handleTotalFatChange(e.target.value)}
                      placeholder={fatPercentage !== '0' ? fatPercentage : 'ex: 3.5 ou 35'}
                      className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#006B5F] outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">g</span>
                  </div>
                  <span className="text-[9px] text-[#877273]">Sincroniza com perfil</span>
                </div>

                {/* Fibra Alimentar */}
                <div>
                  <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                    Fibra Alimentar (g)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={fibers}
                      onChange={(e) => setFibers(e.target.value)}
                      placeholder="ex: 0 ou 10"
                      className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#006B5F] outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">g</span>
                  </div>
                  <span className="text-[9px] text-[#877273]">Fibras / Polidextrose</span>
                </div>

                {/* Sódio */}
                <div>
                  <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                    Sódio (mg)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={sodiumMg}
                      onChange={(e) => setSodiumMg(e.target.value)}
                      placeholder="ex: 45 ou 530"
                      className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#006B5F] outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">mg</span>
                  </div>
                  <span className="text-[9px] text-[#877273]">Miligramas de sódio</span>
                </div>

                {/* Cálcio */}
                <div>
                  <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                    Cálcio (mg)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={calciumMg}
                      onChange={(e) => setCalciumMg(e.target.value)}
                      placeholder="ex: 120 ou 1250"
                      className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#006B5F] outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">mg</span>
                  </div>
                  <span className="text-[9px] text-[#877273]">Cálcio por 100g</span>
                </div>
              </div>

              {/* Botão de Expansão para Detalhamento Adicional (Gordura Saturada e Açúcares Adicionados) */}
              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowExtraNutrients(!showExtraNutrients)}
                  className="text-[11px] text-[#006B5F] font-bold flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">
                    {showExtraNutrients ? 'expand_less' : 'expand_more'}
                  </span>
                  {showExtraNutrients
                    ? 'Ocultar campos complementares'
                    : '+ Detalhar Gorduras Saturadas e Açúcares Adicionados (Opcional)'}
                </button>

                {showExtraNutrients && (
                  <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-[#DAC1C2]/30 text-xs">
                    <div>
                      <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                        Gorduras Saturadas (g)
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={saturatedFat}
                          onChange={(e) => setSaturatedFat(e.target.value)}
                          placeholder="ex: 2.3 ou 22.5"
                          className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#006B5F] outline-none"
                        />
                        <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">g</span>
                      </div>
                      <span className="text-[9px] text-[#877273]">Fração saturada da gordura</span>
                    </div>

                    <div>
                      <label className="font-bold text-[#22191B] block mb-1 text-[11px]">
                        Açúcares Adicionados (g)
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={addedSugars}
                          onChange={(e) => setAddedSugars(e.target.value)}
                          placeholder="ex: 0 ou 100"
                          className="w-full h-9 px-2.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] font-mono text-xs font-bold focus:ring-1 focus:ring-[#006B5F] outline-none"
                        />
                        <span className="absolute right-2 top-2 text-[10px] text-[#877273] font-bold">g</span>
                      </div>
                      <span className="text-[9px] text-[#877273]">Exclui lactose/frutose natural</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
            </>
          )}

          {/* Parâmetros de Gestão de Estoque */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">
                {isPackaging ? 'Capacidade Máx (unidades)' : 'Capacidade Máx (g)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={maxCapacityGrams}
                onChange={(e) => setMaxCapacityGrams(e.target.value)}
                placeholder={isPackaging ? '2000' : '10000'}
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none shadow-2xs font-medium"
              />
            </div>
            <div>
              <label className="font-bold text-[#22191B] block mb-1">
                {isPackaging ? 'Ponto Reposição Mínimo (unidades)' : 'Ponto Reposição Mínimo (g)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={minStockThresholdGrams}
                onChange={(e) => setMinStockThresholdGrams(e.target.value)}
                placeholder={isPackaging ? '100' : '1500'}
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

      {/* Modal Interativo de Resolução de Duplicidade (Cenários BDD) */}
      {isDuplicateModalOpen && (detectedDuplicates.length > 0 || detectedDuplicate) && (
        <DuplicateIngredientModal
          isOpen={isDuplicateModalOpen}
          candidate={detectedDuplicate}
          candidates={detectedDuplicates}
          newIngredient={
            pendingNewIngredient || {
              name: name.trim(),
              brandOrSupplier: brandOrSupplier.trim(),
              category,
              fatPercentage: parseFloat(totalFat || fatPercentage) || 0,
              totalFatPercentage: parseFloat(totalFat || fatPercentage) || 0,
            }
          }
          newWeightGrams={effectiveTotalGrams}
          newTotalCost={costNum}
          onUnifyWithExisting={handleUnifyWithExisting}
          onCreateAsNew={handleCreateAsNew}
          onCancel={handleCancelDuplicate}
        />
      )}
    </div>
  );
};
