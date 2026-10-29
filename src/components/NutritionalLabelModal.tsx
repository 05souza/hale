import React, { useState, useMemo } from 'react';
import { Recipe, Ingredient } from '../types';

interface NutritionalLabelModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipe: Recipe | null;
  inventoryMap: Record<string, Ingredient>;
}

interface IngredientNutrition {
  carbsPer100g: number;
  totalSugarsPer100g: number;
  addedSugarsPer100g: number;
  proteinPer100g: number;
  totalFatPer100g: number;
  satFatPer100g: number;
  transFatPer100g: number;
  fiberPer100g: number;
  sodiumMgPer100g: number;
  calciumMgPer100g: number;
  allergens: string[];
  mayContain: string[];
  containsGluten: boolean;
}

const getIngredientDetailedNutrition = (name: string, inv?: Ingredient): IngredientNutrition => {
  const n = name.toLowerCase();

  // Default fallback based on inventory profile if available
  const fat = inv?.totalFatPercentage ?? inv?.fatPercentage ?? 0;
  const sugars = inv?.sugarsPercentage ?? 0;
  const msnf = inv?.msnfPercentage ?? 0;

  const getBase = (): IngredientNutrition => {
    if (n.includes('leite integral')) {
    return {
      carbsPer100g: 4.8,
      totalSugarsPer100g: 4.8, // lactose natural
      addedSugarsPer100g: 0,
      proteinPer100g: 3.2,
      totalFatPer100g: 3.6,
      satFatPer100g: 2.3,
      transFatPer100g: 0,
      fiberPer100g: 0,
      sodiumMgPer100g: 45,
      calciumMgPer100g: 120,
      allergens: ['LEITE E DERIVADOS'],
      mayContain: [],
      containsGluten: false,
    };
  }

  if (n.includes('creme de leite') || n.includes('nata')) {
    return {
      carbsPer100g: 3.0,
      totalSugarsPer100g: 3.0, // lactose natural
      addedSugarsPer100g: 0,
      proteinPer100g: 2.1,
      totalFatPer100g: 35.0,
      satFatPer100g: 22.5,
      transFatPer100g: 0.4,
      fiberPer100g: 0,
      sodiumMgPer100g: 35,
      calciumMgPer100g: 65,
      allergens: ['LEITE E DERIVADOS'],
      mayContain: [],
      containsGluten: false,
    };
  }

  if (n.includes('leite em p')) {
    return {
      carbsPer100g: 52.0,
      totalSugarsPer100g: 52.0, // lactose natural
      addedSugarsPer100g: 0,
      proteinPer100g: 35.5,
      totalFatPer100g: 0.8,
      satFatPer100g: 0.5,
      transFatPer100g: 0,
      fiberPer100g: 0,
      sodiumMgPer100g: 530,
      calciumMgPer100g: 1250,
      allergens: ['LEITE E DERIVADOS'],
      mayContain: [],
      containsGluten: false,
    };
  }

  if (n.includes('sacarose') || n.includes('açúcar') || n.includes('acucar') || n.includes('cristal') || n.includes('refinado')) {
    return {
      carbsPer100g: 100.0,
      totalSugarsPer100g: 100.0,
      addedSugarsPer100g: 100.0,
      proteinPer100g: 0,
      totalFatPer100g: 0,
      satFatPer100g: 0,
      transFatPer100g: 0,
      fiberPer100g: 0,
      sodiumMgPer100g: 0,
      calciumMgPer100g: 0,
      allergens: [],
      mayContain: [],
      containsGluten: false,
    };
  }

  if (n.includes('dextrose') || n.includes('glicose')) {
    return {
      carbsPer100g: 92.0,
      totalSugarsPer100g: 92.0,
      addedSugarsPer100g: 92.0,
      proteinPer100g: 0,
      totalFatPer100g: 0,
      satFatPer100g: 0,
      transFatPer100g: 0,
      fiberPer100g: 0,
      sodiumMgPer100g: 5,
      calciumMgPer100g: 0,
      allergens: [],
      mayContain: [],
      containsGluten: false,
    };
  }

  if (n.includes('pistache')) {
    return {
      carbsPer100g: 18.0,
      totalSugarsPer100g: 8.0,
      addedSugarsPer100g: 0,
      proteinPer100g: 21.0,
      totalFatPer100g: 54.0,
      satFatPer100g: 6.5,
      transFatPer100g: 0,
      fiberPer100g: 10.0,
      sodiumMgPer100g: 10,
      calciumMgPer100g: 105,
      allergens: ['PISTACHE'],
      mayContain: ['AMÊNDOA', 'AVELÃ', 'CASTANHA-DE-CAJU', 'AMENDOIM', 'SOJA'],
      containsGluten: false,
    };
  }

  if (n.includes('chocolate') || n.includes('cacau') || n.includes('callebaut')) {
    return {
      carbsPer100g: 46.0,
      totalSugarsPer100g: 28.0,
      addedSugarsPer100g: 27.0,
      proteinPer100g: 8.8,
      totalFatPer100g: 39.0,
      satFatPer100g: 23.5,
      transFatPer100g: 0,
      fiberPer100g: 11.0,
      sodiumMgPer100g: 20,
      calciumMgPer100g: 80,
      allergens: ['DERIVADOS DE SOJA'],
      mayContain: ['LEITE'],
      containsGluten: false,
    };
  }

  if (n.includes('doce de leite')) {
    return {
      carbsPer100g: 55.0,
      totalSugarsPer100g: 55.0,
      addedSugarsPer100g: 42.0,
      proteinPer100g: 6.5,
      totalFatPer100g: 6.5,
      satFatPer100g: 4.0,
      transFatPer100g: 0,
      fiberPer100g: 0,
      sodiumMgPer100g: 140,
      calciumMgPer100g: 210,
      allergens: ['LEITE E DERIVADOS'],
      mayContain: [],
      containsGluten: false,
    };
  }

  if (n.includes('marshmallow')) {
    return {
      carbsPer100g: 81.0,
      totalSugarsPer100g: 75.0,
      addedSugarsPer100g: 75.0,
      proteinPer100g: 2.0,
      totalFatPer100g: 0,
      satFatPer100g: 0,
      transFatPer100g: 0,
      fiberPer100g: 0,
      sodiumMgPer100g: 60,
      calciumMgPer100g: 5,
      allergens: [],
      mayContain: ['OVOS', 'SOJA'],
      containsGluten: false,
    };
  }

  if (n.includes('frutas') || n.includes('amora') || n.includes('framboesa') || n.includes('morango') || n.includes('variegato')) {
    const isVariegato = n.includes('variegato');
    return {
      carbsPer100g: isVariegato ? 45.0 : 12.0,
      totalSugarsPer100g: isVariegato ? 42.0 : 9.0,
      addedSugarsPer100g: isVariegato ? 35.0 : 0,
      proteinPer100g: 1.2,
      totalFatPer100g: 0.3,
      satFatPer100g: 0,
      transFatPer100g: 0,
      fiberPer100g: 4.2,
      sodiumMgPer100g: 5,
      calciumMgPer100g: 15,
      allergens: [],
      mayContain: [],
      containsGluten: false,
    };
  }

  if (n.includes('base neutra') || n.includes('estabilizante') || n.includes('liga neutra')) {
    return {
      carbsPer100g: 30.0,
      totalSugarsPer100g: 5.0,
      addedSugarsPer100g: 5.0,
      proteinPer100g: 1.0,
      totalFatPer100g: 0,
      satFatPer100g: 0,
      transFatPer100g: 0,
      fiberPer100g: 62.0, // hidrocoloides / gomas (goma guar, tara, locusta)
      sodiumMgPer100g: 120,
      calciumMgPer100g: 50,
      allergens: [],
      mayContain: ['SOJA'],
      containsGluten: false,
    };
  }

  if (n.includes('trigo') || n.includes('biscoito') || n.includes('bolacha') || n.includes('wafer') || n.includes('malt')) {
    return {
      carbsPer100g: 68.0,
      totalSugarsPer100g: 28.0,
      addedSugarsPer100g: 25.0,
      proteinPer100g: 7.0,
      totalFatPer100g: 16.0,
      satFatPer100g: 8.0,
      transFatPer100g: 0,
      fiberPer100g: 2.5,
      sodiumMgPer100g: 280,
      calciumMgPer100g: 35,
      allergens: ['DERIVADOS DE TRIGO', 'DERIVADOS DE SOJA'],
      mayContain: ['LEITE', 'CEVADA', 'AVEIA', 'CENTEIO'],
      containsGluten: true,
    };
  }

    // Generic fallback using basic profile
    const estProtein = msnf * 0.36;
    const estLactose = msnf * 0.52;
    const estAddedSugars = Math.max(0, sugars - estLactose);
    return {
      carbsPer100g: Math.max(sugars, estLactose + estAddedSugars),
      totalSugarsPer100g: sugars,
      addedSugarsPer100g: estAddedSugars,
      proteinPer100g: estProtein,
      totalFatPer100g: fat,
      satFatPer100g: fat * 0.6,
      transFatPer100g: 0,
      fiberPer100g: 0,
      sodiumMgPer100g: msnf * 5,
      calciumMgPer100g: Math.round(msnf * 13),
      allergens: msnf > 0 ? ['LEITE E DERIVADOS'] : [],
      mayContain: [],
      containsGluten: false,
    };
  };

  const base = getBase();

  // Prioritize supplier/user configured nutritional values from inventory
  if (inv) {
    if (inv.carbohydratesPercentage !== undefined) {
      base.carbsPer100g = inv.carbohydratesPercentage;
    }
    if (inv.sugarsPercentage !== undefined) {
      base.totalSugarsPer100g = inv.sugarsPercentage;
    }
    if (inv.addedSugarsPercentage !== undefined) {
      base.addedSugarsPer100g = inv.addedSugarsPercentage;
    }
    if (inv.proteinsPercentage !== undefined) {
      base.proteinPer100g = inv.proteinsPercentage;
    }
    if (inv.totalFatPercentage !== undefined) {
      base.totalFatPer100g = inv.totalFatPercentage;
    } else if (inv.fatPercentage !== undefined) {
      base.totalFatPer100g = inv.fatPercentage;
    }
    if (inv.saturatedFatPercentage !== undefined) {
      base.satFatPer100g = inv.saturatedFatPercentage;
    }
    if (inv.fibersPercentage !== undefined) {
      base.fiberPer100g = inv.fibersPercentage;
    }
    if (inv.sodiumMg !== undefined) {
      base.sodiumMgPer100g = inv.sodiumMg;
    }
    if (inv.calciumMg !== undefined) {
      base.calciumMgPer100g = inv.calciumMg;
    }
  }

  return base;
};

// Format helper following ANVISA IN 75/2020 rounding rules
const fmtNum = (val: number, decimals: number = 1): string => {
  if (val < 0.05) return '0';
  if (val < 10 && decimals >= 1) {
    return val.toFixed(1).replace('.', ',');
  }
  return Math.round(val).toString();
};

export const NutritionalLabelModal: React.FC<NutritionalLabelModalProps> = ({
  isOpen,
  onClose,
  recipe,
  inventoryMap,
}) => {
  const [netWeightGrams, setNetWeightGrams] = useState<string>('480');
  const [portionGrams, setPortionGrams] = useState<number>(60); // Padrão ANVISA sorvetes: 60g (1 bola / 130 mL)
  const [customSalesDenomination, setCustomSalesDenomination] = useState<string>('');
  const [customAllergensNote, setCustomAllergensNote] = useState<string>('');
  const [glutenOverride, setGlutenOverride] = useState<'auto' | 'contem' | 'nao_contem'>('auto');

  const labelData = useMemo(() => {
    if (!recipe) return null;

    const totalBatchWeight = recipe.ingredients.reduce((acc, row) => acc + row.weightGrams, 0) || 1;

    let carbs100 = 0;
    let totalSugars100 = 0;
    let addedSugars100 = 0;
    let protein100 = 0;
    let totalFat100 = 0;
    let satFat100 = 0;
    let transFat100 = 0;
    let fiber100 = 0;
    let sodium100 = 0;
    let calcium100 = 0;

    const allergenSet = new Set<string>();
    const mayContainSet = new Set<string>(['SOJA', 'AMÊNDOA', 'AVELÃ', 'CASTANHA-DE-CAJU', 'PISTACHE', 'TRIGO']);
    let hasGluten = false;

    recipe.ingredients.forEach((row) => {
      const inv = inventoryMap[row.ingredientId];
      const share = row.weightGrams / totalBatchWeight; // proportion in recipe
      const nut = getIngredientDetailedNutrition(row.name, inv);

      carbs100 += nut.carbsPer100g * share;
      totalSugars100 += nut.totalSugarsPer100g * share;
      addedSugars100 += nut.addedSugarsPer100g * share;
      protein100 += nut.proteinPer100g * share;
      totalFat100 += nut.totalFatPer100g * share;
      satFat100 += nut.satFatPer100g * share;
      transFat100 += nut.transFatPer100g * share;
      fiber100 += nut.fiberPer100g * share;
      sodium100 += nut.sodiumMgPer100g * share;
      calcium100 += (nut.calciumMgPer100g || 0) * share;

      nut.allergens.forEach((a) => allergenSet.add(a));
      nut.mayContain.forEach((m) => mayContainSet.add(m));
      if (nut.containsGluten) hasGluten = true;
    });

    // Remove from mayContain if already confirmed in allergens
    allergenSet.forEach((a) => {
      if (a.includes('LEITE')) mayContainSet.delete('LEITE');
      if (a.includes('PISTACHE')) mayContainSet.delete('PISTACHE');
      if (a.includes('SOJA')) mayContainSet.delete('SOJA');
      if (a.includes('TRIGO')) mayContainSet.delete('TRIGO');
    });

    // Energy calculation (ANVISA IN 75/2020: Carbs 4 kcal/g, Protein 4 kcal/g, Fat 9 kcal/g, Fiber 2 kcal/g)
    const energyKcal100 = carbs100 * 4 + protein100 * 4 + totalFat100 * 9 + fiber100 * 2;
    const energyKj100 = energyKcal100 * 4.184;

    const factor = portionGrams / 100;

    // Daily Reference Values (VDR - IN 75/2020 Anvisa base 2.000 kcal)
    // Valor energético: 2000 kcal | Carboidratos: 300g | Açúcares adicionados: 50g | Proteínas: 50g
    // Gorduras totais: 65g | Gorduras saturadas: 20g | Fibra alimentar: 25g | Sódio: 2000mg | Cálcio: 1000mg
    const calcVD = (portionVal: number, refVal: number) => Math.round((portionVal / refVal) * 100);

    // Front-of-pack nutrition labeling (Lupa Frontal ANVISA IN 75/2020 - Limites para Sólidos/Semissólidos)
    // Alto em Açúcar Adicionado: >= 15g por 100g
    // Alto em Gordura Saturada: >= 6g por 100g
    // Alto em Sódio: >= 600mg por 100g
    const highAddedSugar = addedSugars100 >= 15;
    const highSatFat = satFat100 >= 6;
    const highSodium = sodium100 >= 600;
    const fopAlerts: string[] = [];
    if (highAddedSugar) fopAlerts.push('AÇÚCAR ADICIONADO');
    if (highSatFat) fopAlerts.push('GORDURA SATURADA');
    if (highSodium) fopAlerts.push('SÓDIO');

    // Descending ingredient list (RDC 713/2022 & RDC 727/2022)
    const sortedIngredients = [...recipe.ingredients]
      .sort((a, b) => b.weightGrams - a.weightGrams)
      .map((r) => {
        const lower = r.name.toLowerCase();
        if (lower.includes('base neutra')) {
          return 'base neutra estabilizante (espessantes goma guar INS 412, goma locusta INS 410 e emulsificante mono e diglicerídeos de ácidos graxos INS 471)';
        }
        return r.name.toLowerCase();
      });

    const netGramsNum = parseFloat(netWeightGrams) || 480;
    const portionsPerPackage = Math.max(1, Math.round(netGramsNum / portionGrams));

    // Default denomination according to RDC 713/2022
    const defaultDenomination = recipe.name.toLowerCase().includes('sorbet')
      ? `Gelado comestível à base de fruta sabor ${recipe.name.replace(/gelato|sorbet/gi, '').trim()}`
      : `Gelado comestível à base de leite sabor ${recipe.name.replace(/gelato/gi, '').trim()} (Sorvete de Massa)`;

    return {
      per100g: {
        energyKcal: Math.round(energyKcal100),
        energyKj: Math.round(energyKj100),
        carbs: carbs100,
        totalSugars: totalSugars100,
        addedSugars: addedSugars100,
        protein: protein100,
        totalFat: totalFat100,
        satFat: satFat100,
        transFat: transFat100,
        fiber: fiber100,
        sodium: sodium100,
        calcium: calcium100,
      },
      perPortion: {
        energyKcal: Math.round(energyKcal100 * factor),
        energyKj: Math.round(energyKj100 * factor),
        carbs: carbs100 * factor,
        totalSugars: totalSugars100 * factor,
        addedSugars: addedSugars100 * factor,
        protein: protein100 * factor,
        totalFat: totalFat100 * factor,
        satFat: satFat100 * factor,
        transFat: transFat100 * factor,
        fiber: fiber100 * factor,
        sodium: sodium100 * factor,
        calcium: calcium100 * factor,
      },
      vd: {
        energy: calcVD(energyKcal100 * factor, 2000),
        carbs: calcVD(carbs100 * factor, 300),
        totalSugars: '', // ANVISA IN 75/2020: Açúcares totais não possuem VDR estabelecido
        addedSugars: calcVD(addedSugars100 * factor, 50),
        protein: calcVD(protein100 * factor, 50),
        totalFat: calcVD(totalFat100 * factor, 65),
        satFat: calcVD(satFat100 * factor, 20),
        transFat: '0',
        fiber: calcVD(fiber100 * factor, 25),
        sodium: calcVD(sodium100 * factor, 2000),
        calcium: calcVD(calcium100 * factor, 1000),
      },
      fopAlerts,
      sortedIngredients,
      allergens: Array.from(allergenSet),
      mayContain: Array.from(mayContainSet),
      hasGluten:
        glutenOverride === 'auto' ? hasGluten : glutenOverride === 'contem',
      portionsPerPackage,
      defaultDenomination,
      netGramsNum,
    };
  }, [recipe, inventoryMap, portionGrams, netWeightGrams, glutenOverride]);

  if (!isOpen || !recipe || !labelData) return null;

  const salesDenomination = customSalesDenomination.trim() || labelData.defaultDenomination;
  const allergensText =
    customAllergensNote.trim() ||
    `ALÉRGICOS: CONTÉM ${
      labelData.allergens.length > 0 ? labelData.allergens.join(', ') : 'DERIVADOS DE LEITE'
    }. PODE CONTER ${labelData.mayContain.join(', ')}.`;

  const hasLactose = labelData.allergens.some((a) => a.includes('LEITE'));

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/50 rounded-2xl w-full max-w-3xl max-h-[88vh] sm:max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Cabeçalho do Modal */}
        <div className="p-3.5 sm:p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#98434F] text-white flex items-center justify-center shadow-xs">
              <span className="material-symbols-outlined text-lg">fact_check</span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-[#22191B]">
                  Etiqueta Nutricional ANVISA — {recipe.name}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E6FAF7] text-[#006B5F] border border-[#006B5F]/20">
                  RDC 713/2022 • IN 75/2020
                </span>
              </div>
              <p className="text-[11px] text-[#544244]">
                Rotulagem nutricional obrigatória por 100g e por porção de 60g (130 mL) com Lupa Frontal
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#544244] hover:bg-[#F5E4E7] transition-colors"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Corpo com Rolagem */}
        <div className="p-3.5 sm:p-5 overflow-y-auto custom-scrollbar space-y-5 flex-1 min-h-0 overscroll-contain">
          {/* Painel de Configuração Rápida da Embalagem */}
          <div className="bg-white p-3.5 rounded-xl border border-[#DAC1C2]/40 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#98434F] flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">tune</span>
                Parâmetros da Embalagem & Rótulo
              </span>
              <span className="text-[10px] text-[#544244]">
                Porção de referência ANVISA gelados comestíveis: <strong>60 g (130 mL)</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-[#544244] uppercase mb-1">
                  Peso Líquido da Embalagem (g)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="60"
                    step="10"
                    value={netWeightGrams}
                    onChange={(e) => setNetWeightGrams(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg font-mono font-bold text-[#22191B] outline-none focus:border-[#98434F]"
                  />
                  <div className="flex gap-1 shrink-0">
                    {[120, 480, 1000, 4500].map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setNetWeightGrams(String(w))}
                        className={`px-2 py-1 rounded text-[10px] font-bold border transition-all ${
                          Number(netWeightGrams) === w
                            ? 'bg-[#98434F] text-white border-[#98434F]'
                            : 'bg-[#FFF0F2] text-[#544244] border-[#DAC1C2]/40 hover:bg-[#FBEAEC]'
                        }`}
                      >
                        {w >= 1000 ? `${w / 1000}kg` : `${w}g`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#544244] uppercase mb-1">
                  Porção de Referência (ANVISA)
                </label>
                <select
                  value={portionGrams}
                  onChange={(e) => setPortionGrams(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg font-bold text-[#22191B] outline-none focus:border-[#98434F]"
                >
                  <option value={60}>60 g (1 bola / 130 mL - Padrão IN 75)</option>
                  <option value={120}>120 g (2 bolas / Copo M)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#544244] uppercase mb-1">
                  Declaração de Glúten
                </label>
                <select
                  value={glutenOverride}
                  onChange={(e) => setGlutenOverride(e.target.value as 'auto' | 'contem' | 'nao_contem')}
                  className="w-full px-2.5 py-1.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg font-bold text-[#22191B] outline-none focus:border-[#98434F]"
                >
                  <option value="auto">
                    Automático ({labelData.hasGluten ? 'CONTÉM GLÚTEN' : 'NÃO CONTÉM GLÚTEN'})
                  </option>
                  <option value="nao_contem">NÃO CONTÉM GLÚTEN</option>
                  <option value="contem">CONTÉM GLÚTEN</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <label className="block text-[10px] font-bold text-[#544244] uppercase mb-1">
                  Denominação de Venda (RDC 713/2022)
                </label>
                <input
                  type="text"
                  value={customSalesDenomination}
                  onChange={(e) => setCustomSalesDenomination(e.target.value)}
                  placeholder={labelData.defaultDenomination}
                  className="w-full px-2.5 py-1.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] outline-none focus:border-[#98434F]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#544244] uppercase mb-1">
                  Declaração de Alérgicos Personalizada (Opcional)
                </label>
                <input
                  type="text"
                  value={customAllergensNote}
                  onChange={(e) => setCustomAllergensNote(e.target.value)}
                  placeholder={allergensText}
                  className="w-full px-2.5 py-1.5 bg-[#FFF8F8] border border-[#DAC1C2]/60 rounded-lg text-[#22191B] outline-none focus:border-[#98434F]"
                />
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* PREVIEW OFICIAL DA ETIQUETA NUTRICIONAL (PADRÃO IMAGEM ANVISA) */}
          {/* Fundo branco e linhas pretas 100% conforme IN 75/2020          */}
          {/* ============================================================== */}
          <div className="bg-white p-4 sm:p-6 rounded-xl border-2 border-black shadow-md text-black font-sans space-y-4">
            {/* Cabeçalho de Identificação do Produto e Peso Líquido */}
            <div className="border-b-2 border-black pb-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-600 block">
                  HALE HANA GELATERia ARTESANAL • ROTULAGEM OFICIAL ANVISA
                </span>
                <h4 className="text-base sm:text-lg font-black uppercase tracking-tight text-black leading-tight">
                  {recipe.name}
                </h4>
                <p className="text-xs font-semibold text-neutral-800">
                  Denominação de venda: <span className="font-normal">{salesDenomination}</span>
                </p>
              </div>

              {/* Selo Rotulagem Nutricional Frontal (Lupa ANVISA IN 75/2020) */}
              <div className="flex flex-col sm:items-end gap-2 shrink-0">
                {labelData.fopAlerts.length > 0 ? (
                  <div className="inline-flex items-stretch border-2 border-black rounded-md overflow-hidden bg-white shadow-2xs">
                    <div className="bg-black text-white px-2.5 py-1.5 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-lg">search</span>
                      <div className="leading-none text-left">
                        <span className="block text-[9px] font-bold uppercase tracking-wider">ALTO EM</span>
                      </div>
                    </div>
                    <div className="bg-black text-white px-2.5 py-1.5 flex flex-col justify-center border-l border-white/30">
                      {labelData.fopAlerts.map((alert) => (
                        <span key={alert} className="text-[10px] font-black uppercase tracking-wide leading-tight">
                          {alert}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-neutral-400 text-[10px] font-bold text-neutral-700">
                    <span className="material-symbols-outlined text-xs">verified</span>
                    Isento de Lupa Frontal (Abaixo dos limites IN 75/2020)
                  </div>
                )}

                <div className="text-xs font-black uppercase border border-black px-2.5 py-0.5 bg-neutral-100">
                  PESO LÍQUIDO: {labelData.netGramsNum} g
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* TABELA DE INFORMAÇÃO NUTRICIONAL (Padrão Exato da Imagem enviada) */}
              <div className="md:col-span-7 border-2 border-black p-2 bg-white text-black">
                <div className="text-center border-b border-black pb-1">
                  <h5 className="text-sm sm:text-base font-black tracking-tight uppercase leading-none">
                    INFORMAÇÃO NUTRICIONAL
                  </h5>
                </div>

                <div className="py-1 border-b-4 border-black text-xs leading-snug">
                  <p className="font-normal">
                    Porções por embalagem: {labelData.portionsPerPackage === 1 ? '1 porção' : `Cerca de ${labelData.portionsPerPackage}`}
                  </p>
                  <p className="font-bold">
                    Porção: {portionGrams} g (1 bola / {Math.round((portionGrams / 60) * 130)} mL)
                  </p>
                </div>

                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b-2 border-black font-bold">
                      <th className="py-1 text-left"></th>
                      <th className="py-1 px-1.5 text-center border-l border-black w-16">100 g</th>
                      <th className="py-1 px-1.5 text-center border-l border-black w-16">
                        {portionGrams} g
                      </th>
                      <th className="py-1 px-1 text-center border-l border-black w-14">%VD*</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black">
                    <tr>
                      <td className="py-1 pr-1 font-normal">Valor energético (kcal)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {labelData.per100g.energyKcal}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {labelData.perPortion.energyKcal}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.energy}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 pr-1 font-normal">Carboidratos (g)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.per100g.carbs)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.perPortion.carbs)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.carbs}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 pl-2.5 pr-1 font-normal">Açúcares totais (g)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.per100g.totalSugars)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.perPortion.totalSugars)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.totalSugars}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 pl-4 pr-1 font-normal">Açúcares adicionados (g)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.per100g.addedSugars)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.perPortion.addedSugars)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.addedSugars}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 pr-1 font-normal">Proteínas (g)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.per100g.protein)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.perPortion.protein)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.protein}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 pr-1 font-normal">Gorduras totais (g)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.per100g.totalFat)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.perPortion.totalFat)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.totalFat}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 pl-2.5 pr-1 font-normal">Gorduras saturadas (g)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.per100g.satFat)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.perPortion.satFat)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.satFat}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 pl-2.5 pr-1 font-normal">Gorduras trans (g)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.per100g.transFat)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.perPortion.transFat)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.transFat}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 pr-1 font-normal">Fibras alimentares (g)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.per100g.fiber)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {fmtNum(labelData.perPortion.fiber)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.fiber}
                      </td>
                    </tr>
                    <tr className="border-b-2 border-black">
                      <td className="py-1 pr-1 font-normal">Sódio (mg)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {Math.round(labelData.per100g.sodium)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {Math.round(labelData.perPortion.sodium)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.sodium}
                      </td>
                    </tr>
                    <tr className="border-b-4 border-black">
                      <td className="py-1 pr-1 font-normal">Cálcio (mg)</td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {Math.round(labelData.per100g.calcium)}
                      </td>
                      <td className="py-1 px-1.5 text-center border-l border-black font-mono">
                        {Math.round(labelData.perPortion.calcium)}
                      </td>
                      <td className="py-1 px-1 text-center border-l border-black font-mono">
                        {labelData.vd.calcium}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <p className="pt-1.5 text-[10px] leading-tight text-black">
                  *Percentual de valores diários fornecidos pela porção.
                </p>
              </div>

              {/* COLUNA DIREITA: LISTA DE INGREDIENTES, ALÉRGICOS, LACTOSE E GLÚTEN */}
              <div className="md:col-span-5 space-y-3 text-xs leading-relaxed text-black">
                {/* Lista de Ingredientes em Ordem Decrescente */}
                <div className="border border-black p-2.5 bg-white">
                  <p className="text-xs leading-snug">
                    <strong className="font-black uppercase">INGREDIENTES: </strong>
                    {labelData.sortedIngredients.join(', ')}.
                  </p>
                </div>

                {/* Alérgicos e Glúten em Caixa Alta e Negrito (RDC 727/2022) */}
                <div className="border-2 border-black p-2.5 bg-white space-y-1.5">
                  <p className="text-xs font-black uppercase leading-snug">
                    {allergensText}
                  </p>
                  {hasLactose && (
                    <p className="text-xs font-black uppercase leading-snug">
                      CONTÉM LACTOSE.
                    </p>
                  )}
                  <p className="text-xs font-black uppercase leading-snug">
                    {labelData.hasGluten ? 'CONTÉM GLÚTEN.' : 'NÃO CONTÉM GLÚTEN.'}
                  </p>
                </div>

                {/* Resumo de Auditoria ANVISA (Lupa Frontal) */}
                <div className="border border-neutral-300 rounded-lg p-2.5 bg-neutral-50 space-y-1.5 text-[11px]">
                  <span className="font-bold uppercase text-[10px] text-neutral-700 block">
                    Critérios Lupa Frontal ANVISA (Por 100 g):
                  </span>
                  <div className="flex items-center justify-between">
                    <span>Açúcar adicionado (limite ≥ 15g):</span>
                    <strong className={labelData.per100g.addedSugars >= 15 ? 'text-red-700' : 'text-emerald-700'}>
                      {fmtNum(labelData.per100g.addedSugars)} g/100g {labelData.per100g.addedSugars >= 15 ? '(ALTO)' : '(OK)'}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Gordura saturada (limite ≥ 6g):</span>
                    <strong className={labelData.per100g.satFat >= 6 ? 'text-red-700' : 'text-emerald-700'}>
                      {fmtNum(labelData.per100g.satFat)} g/100g {labelData.per100g.satFat >= 6 ? '(ALTO)' : '(OK)'}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Sódio (limite ≥ 600mg):</span>
                    <strong className={labelData.per100g.sodium >= 600 ? 'text-red-700' : 'text-emerald-700'}>
                      {Math.round(labelData.per100g.sodium)} mg/100g {labelData.per100g.sodium >= 600 ? '(ALTO)' : '(OK)'}
                    </strong>
                  </div>
                </div>

                {/* Conservação recomendada para gelados comestíveis */}
                <div className="text-[10px] text-neutral-700 border-t border-neutral-300 pt-2">
                  <strong>CONSERVAÇÃO:</strong> Manter congelado a {recipe.targetTempCelsius || -18}°C ou mais frio. Uma vez descongelado, não recongelar.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Rodapé de Ações Fixo */}
        <div className="p-3.5 sm:p-4 border-t border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full border border-[#DAC1C2] text-xs font-bold text-[#544244] hover:bg-white transition-all"
          >
            Fechar
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-5 py-2 rounded-full bg-[#98434F] text-white hover:brightness-110 active:scale-95 text-xs font-bold shadow-md flex items-center gap-1.5 transition-all"
          >
            <span className="material-symbols-outlined text-sm">print</span>
            <span>Imprimir Etiqueta ANVISA</span>
          </button>
        </div>
      </div>
    </div>
  );
};
