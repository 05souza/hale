import { RecipeIngredientRow, Ingredient, RecipeVersion, Recipe } from '../types';

export const formatBRL = (value?: number | null): string => {
  const num = typeof value === 'number' && !isNaN(value) ? value : 0;
  return num.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export function getBatchIngredientWeights(rows: Recipe['ingredients'], scale: number) {
  const weights = new Map<string, number>();
  for (const row of rows) {
    weights.set(row.ingredientId, (weights.get(row.ingredientId) ?? 0) + row.weightGrams * scale);
  }
  return weights;
}

export const formatGrams = (grams?: number | null): string => {
  const num = typeof grams === 'number' && !isNaN(grams) ? Math.round(grams) : 0;
  return num.toLocaleString('pt-BR') + 'g';
};

export const formatPercent = (percent?: number | null, decimals: number = 1): string => {
  const num = typeof percent === 'number' && !isNaN(percent) ? percent : 0;
  return num.toFixed(decimals).replace('.', ',') + '%';
};

export const formatDecimal = (value?: number | null, decimals: number = 4): string => {
  const num = typeof value === 'number' && !isNaN(value) ? value : 0;
  return num.toFixed(decimals).replace('.', ',');
};

export interface ParameterRangeStatus {
  value: number;
  min: number;
  max: number;
  status: 'ideal' | 'low' | 'high';
  label: string;
  unit: string;
  diff: number; // how far from ideal target
}

export interface DetailedGelatoBalance {
  totalWeight: number;
  totalCost: number;
  costPerGram: number;
  portionCost120g: number;
  pac: number;
  pod: number;
  sugarsPercent: number;
  fatPercent: number;
  msnfPercent: number;
  stabilizerPercent: number;
  solidsPercent: number;
  waterPercent: number;
  // Parameter Statuses according to technical ranges
  sugars: ParameterRangeStatus;
  fat: ParameterRangeStatus;
  msnf: ParameterRangeStatus;
  stabilizer: ParameterRangeStatus;
  solids: ParameterRangeStatus;
  isBalanced: boolean;
  suggestions: string[];
}

/**
 * Returns safe default nutritional values for known ingredient categories / names
 * if not already set on the ingredient.
 */
export const getIngredientNutritionalProfile = (ing: Ingredient) => {
  const name = ing.name.toLowerCase();

  // Water / Água has 100% water and 0% solids
  if (ing.category === 'Água' || name.includes('água') || name.includes('agua')) {
    return {
      fat: ing.fatPercentage ?? 0,
      sugars: ing.sugarsPercentage ?? 0,
      msnf: ing.msnfPercentage ?? 0,
      solids: ing.solidsPercentage ?? 0,
      water: ing.waterPercentage ?? 100,
      isStabilizer: false,
    };
  }

  // 1. Fat %
  let fat = ing.fatPercentage ?? 0;
  if (fat === 0) {
    if (name.includes('creme de leite') || name.includes('nata')) fat = 35;
    else if (name.includes('leite integral')) fat = 3.6;
    else if (name.includes('pistache')) fat = 54;
    else if (name.includes('chocolate')) fat = 39;
    else if (name.includes('doce de leite')) fat = 6.5;
    else if (name.includes('leite em p')) fat = 0.8;
  }

  // 2. Sugars % (sucrose equivalent)
  let sugars = ing.sugarsPercentage;
  if (sugars === undefined) {
    if (name.includes('sacarose') || name.includes('a') || name.includes('cristal') || name.includes('refinado')) sugars = 100;
    else if (name.includes('dextrose')) sugars = 92;
    else if (name.includes('glicose')) sugars = 75;
    else if (name.includes('frutose')) sugars = 100;
    else if (name.includes('doce de leite')) sugars = 55;
    else if (name.includes('variegato')) sugars = 60;
    else if (name.includes('leite em p')) sugars = 50; // lactose
    else if (name.includes('leite integral')) sugars = 4.8; // lactose
    else if (name.includes('creme de leite')) sugars = 3.0;
    else if (name.includes('chocolate')) sugars = 28;
    else if (name.includes('pistache')) sugars = 8;
    else sugars = 0;
  }

  // 3. MSNF % (Milk Solids Non Fat / Sólidos Lácteos Não Gordurosos)
  let msnf = ing.msnfPercentage;
  if (msnf === undefined) {
    if (name.includes('leite em p') && !name.includes('integral')) msnf = 96;
    else if (name.includes('leite integral')) msnf = 8.9;
    else if (name.includes('creme de leite')) msnf = 5.8;
    else if (name.includes('doce de leite')) msnf = 14;
    else msnf = 0;
  }

  // 4. Stabilizer check
  const isStabilizer =
    ing.isStabilizer ??
    (name.includes('base neutra') ||
      name.includes('estabilizante') ||
      name.includes('liga neutra') ||
      name.includes('emulsificante'));

  // 5. Total Solids %
  let solids = ing.solidsPercentage;
  if (!solids || solids <= 0) {
    if (name.includes('sacarose') || name.includes('a')) solids = 100;
    else if (name.includes('dextrose')) solids = 92;
    else if (name.includes('leite em p')) solids = 97;
    else if (name.includes('pistache')) solids = 98;
    else if (name.includes('chocolate')) solids = 99;
    else if (name.includes('doce de leite')) solids = 70;
    else if (name.includes('creme de leite')) solids = 41;
    else if (name.includes('leite integral')) solids = 12.5;
    else if (isStabilizer) solids = 98;
    else solids = Math.min(100, fat + msnf + sugars);
  }

  // 6. Water %
  const water = ing.waterPercentage ?? Math.max(0, 100 - solids);

  return {
    fat,
    sugars,
    msnf,
    solids,
    water,
    isStabilizer,
  };
};

/**
 * Calculates physical-chemical balance metrics for gelato against official technical ranges:
 * - Açúcares (equivalente sacarose): 16–20%
 * - Gordura: 5–8%
 * - MSNF: 9–11%
 * - Estabilizante: 0,2–0,4%
 * - Sólidos totais: 34–38%
 * - PAC: 250 - 280
 * - POD: 16% - 19%
 */
export const calculateGelatoBalance = (
  ingredients: RecipeIngredientRow[],
  inventoryMap: Record<string, Ingredient>
): DetailedGelatoBalance => {
  const totalWeight = ingredients.reduce((sum, item) => sum + item.weightGrams, 0);

  const makeStatus = (
    value: number,
    min: number,
    max: number,
    label: string,
    unit: string = '%'
  ): ParameterRangeStatus => {
    let status: 'ideal' | 'low' | 'high' = 'ideal';
    let diff = 0;
    if (value < min) {
      status = 'low';
      diff = min - value;
    } else if (value > max) {
      status = 'high';
      diff = value - max;
    }
    return {
      value: parseFloat(value.toFixed(2)),
      min,
      max,
      status,
      label,
      unit,
      diff: parseFloat(diff.toFixed(2)),
    };
  };

  if (totalWeight === 0) {
    return {
      totalWeight: 0,
      totalCost: 0,
      costPerGram: 0,
      portionCost120g: 0,
      pac: 0,
      pod: 0,
      sugarsPercent: 0,
      fatPercent: 0,
      msnfPercent: 0,
      stabilizerPercent: 0,
      solidsPercent: 0,
      waterPercent: 0,
      sugars: makeStatus(0, 16, 20, 'Açúcares'),
      fat: makeStatus(0, 5, 8, 'Gordura'),
      msnf: makeStatus(0, 9, 11, 'MSNF (SLNG)'),
      stabilizer: makeStatus(0, 0.2, 0.4, 'Estabilizante'),
      solids: makeStatus(0, 34, 38, 'Sólidos Totais'),
      isBalanced: false,
      suggestions: ['Adicione ingredientes à receita para iniciar o balanceamento.'],
    };
  }

  let totalCost = 0;
  let totalPacScore = 0;
  let totalPodScore = 0;
  let totalFatGrams = 0;
  let totalSugarsGrams = 0;
  let totalMsnfGrams = 0;
  let totalStabilizerGrams = 0;
  let totalSolidsGrams = 0;

  ingredients.forEach((row) => {
    const inv = inventoryMap[row.ingredientId];
    const weight = row.weightGrams;
    const cost = weight * row.costPerGram;
    totalCost += cost;

    if (inv) {
      const profile = getIngredientNutritionalProfile(inv);

      // PAC & POD
      totalPacScore += (weight / totalWeight) * inv.pacFactor * 10;
      totalPodScore += (weight / totalWeight) * inv.podFactor * 100;

      // Real Nutritional Breakdown
      totalFatGrams += weight * (profile.fat / 100);
      totalSugarsGrams += weight * (profile.sugars / 100);
      totalMsnfGrams += weight * (profile.msnf / 100);
      totalSolidsGrams += weight * (profile.solids / 100);

      if (profile.isStabilizer) {
        totalStabilizerGrams += weight;
      }
    }
  });

  const costPerGram = totalCost / totalWeight;
  const portionCost120g = costPerGram * 120;

  const sugarsPercent = (totalSugarsGrams / totalWeight) * 100;
  const fatPercent = (totalFatGrams / totalWeight) * 100;
  const msnfPercent = (totalMsnfGrams / totalWeight) * 100;
  const stabilizerPercent = (totalStabilizerGrams / totalWeight) * 100;
  const solidsPercent = (totalSolidsGrams / totalWeight) * 100;
  const waterPercent = Math.max(0, 100 - solidsPercent);

  const pac = Math.round(totalPacScore);
  const pod = parseFloat(totalPodScore.toFixed(1));

  // Faixas técnicas oficiais do Gelato Artesanal:
  // Açúcares: 16–20%
  // Gordura: 5–8%
  // MSNF: 9–11%
  // Estabilizante: 0,2–0,4%
  // Sólidos totais: 34–38%
  const sugarsStatus = makeStatus(sugarsPercent, 16, 20, 'Açúcares');
  const fatStatus = makeStatus(fatPercent, 5, 8, 'Gordura');
  const msnfStatus = makeStatus(msnfPercent, 9, 11, 'MSNF (SLNG)');
  const stabilizerStatus = makeStatus(stabilizerPercent, 0.2, 0.4, 'Estabilizante');
  const solidsStatus = makeStatus(solidsPercent, 34, 38, 'Sólidos Totais');

  const isBalanced =
    sugarsStatus.status === 'ideal' &&
    fatStatus.status === 'ideal' &&
    msnfStatus.status === 'ideal' &&
    stabilizerStatus.status === 'ideal' &&
    solidsStatus.status === 'ideal';

  // Gerador de Sugestões de Ajuste Inteligente (Critério 3 do Aceite)
  const suggestions: string[] = [];

  if (msnfStatus.status === 'low') {
    const targetMsnfGrams = totalWeight * 0.1; // 10% ideal
    const missingMsnfGrams = targetMsnfGrams - totalMsnfGrams;
    // Leite em pó desnatado é 96% MSNF
    const gramsSmpNeeded = Math.round(missingMsnfGrams / 0.96);
    suggestions.push(
      `Adicione ~${Math.max(5, gramsSmpNeeded)} g de Leite em Pó Desnatado para elevar o MSNF para 10,0% (evita perda de cremosidade).`
    );
  } else if (msnfStatus.status === 'high') {
    const excessMsnfGrams = totalMsnfGrams - totalWeight * 0.1;
    const gramsSmpToRemove = Math.round(excessMsnfGrams / 0.96);
    suggestions.push(
      `Reduza ~${Math.max(5, gramsSmpToRemove)} g de Leite em Pó Desnatado para normalizar o MSNF (evita risco de arenosidade por cristalização de lactose).`
    );
  }

  if (sugarsStatus.status === 'high') {
    const excessSugarsGrams = totalSugarsGrams - totalWeight * 0.18; // 18% ideal
    suggestions.push(
      `Reduza ~${Math.round(excessSugarsGrams)} g de Sacarose (Açúcar) para trazer os açúcares para 18,0% (evita ponto de congelamento excessivamente baixo e gelato mole na vitrine).`
    );
  } else if (sugarsStatus.status === 'low') {
    const missingSugarsGrams = totalWeight * 0.17 - totalSugarsGrams; // 17% ideal
    suggestions.push(
      `Adicione ~${Math.round(missingSugarsGrams)} g de Sacarose para elevar açúcares a 17,0% (garante maciez ao servir e corpo aveludado).`
    );
  }

  if (fatStatus.status === 'high') {
    const excessFatGrams = totalFatGrams - totalWeight * 0.07; // 7% ideal
    // Creme de leite fresco 35%
    const gramsCreamToRemove = Math.round(excessFatGrams / 0.35);
    suggestions.push(
      `Reduza ~${Math.round(gramsCreamToRemove)} g de Creme de Leite 35% para normalizar a gordura em 7,0% (evita sensação pesada/gordurosa no palato).`
    );
  } else if (fatStatus.status === 'low') {
    const missingFatGrams = totalWeight * 0.065 - totalFatGrams; // 6.5% ideal
    const gramsCreamToAdd = Math.round(missingFatGrams / 0.35);
    suggestions.push(
      `Adicione ~${Math.round(gramsCreamToAdd)} g de Creme de Leite 35% para atingir 6,5% de gordura (típica do gelato artesanal italiano).`
    );
  }

  if (stabilizerStatus.status === 'low') {
    const targetStabGrams = totalWeight * 0.003; // 0.3% ideal
    const missingStab = Math.max(1, Math.round(targetStabGrams - totalStabilizerGrams));
    suggestions.push(
      `Adicione ~${missingStab} g de Base Neutra para alcançar 0,3% de estabilizante (essencial para overrun homogêneo e resistência térmica).`
    );
  } else if (stabilizerStatus.status === 'high') {
    const excessStab = Math.max(1, Math.round(totalStabilizerGrams - totalWeight * 0.0035));
    suggestions.push(
      `Reduza ~${excessStab} g de Base Neutra para manter estabilizante em até 0,35% (evita textura gomosa ou elástica).`
    );
  }

  if (solidsStatus.status === 'low' && suggestions.length === 0) {
    suggestions.push(
      `Sólidos totais em ${solidsPercent.toFixed(1)}% (alvo: 34-38%). Há muita água livre na mistura, o que pode formar cristais de gelo perceptíveis.`
    );
  } else if (solidsStatus.status === 'high' && suggestions.length === 0) {
    suggestions.push(
      `Sólidos totais em ${solidsPercent.toFixed(1)}% (alvo: 34-38%). Calda muito densa; considere aumentar levemente a proporção de leite integral.`
    );
  }

  if (suggestions.length === 0 && isBalanced) {
    suggestions.push(
      'Excelente! Todos os 5 parâmetros físico-químicos estão rigorosamente dentro das faixas técnicas do gelato artesanal.'
    );
  }

  return {
    totalWeight,
    totalCost,
    costPerGram,
    portionCost120g,
    pac,
    pod,
    sugarsPercent: parseFloat(sugarsPercent.toFixed(1)),
    fatPercent: parseFloat(fatPercent.toFixed(1)),
    msnfPercent: parseFloat(msnfPercent.toFixed(1)),
    stabilizerPercent: parseFloat(stabilizerPercent.toFixed(2)),
    solidsPercent: parseFloat(solidsPercent.toFixed(1)),
    waterPercent: parseFloat(waterPercent.toFixed(1)),
    sugars: sugarsStatus,
    fat: fatStatus,
    msnf: msnfStatus,
    stabilizer: stabilizerStatus,
    solids: solidsStatus,
    isBalanced,
    suggestions,
  };
};

export interface FlavoringAdjustmentRow {
  ingredientId: string;
  name: string;
  originalWeightGrams: number;
  adjustedWeightGrams: number;
  deltaGrams: number;
  costPerGram: number;
  reason: string;
  isFlavoring?: boolean;
}

export interface FlavoringBalancingResult {
  adjustedIngredients: RecipeIngredientRow[];
  comparisonRows: FlavoringAdjustmentRow[];
  preBalance: DetailedGelatoBalance;
  postBalance: DetailedGelatoBalance;
  flavorContributions: {
    weightGrams: number;
    sugarsGrams: number;
    fatGrams: number;
    msnfGrams: number;
    solidsGrams: number;
  };
  summaryExplanations: string[];
}

/**
 * Core Algorithm: Balanceamento Automático ao Adicionar Flavorizante
 *
 * Exemplo prático do mestre sorveteiro:
 * - Base tem ~4.000g / 4.500g
 * - Adiciona 500g de Doce de Leite (55% açúcar, 6.5% gordura, 14% MSNF, 70% sólidos)
 * - Traz: +275g açúcar, +32.5g gordura, +70g MSNF
 * - O sistema compensa:
 *   - Reduz açúcar (sacarose) em ~200g
 *   - Reduz leite em pó em ~20g
 *   - Reduz creme de leite em ~60-80g (se necessário para gordura)
 *   - Calibra o leite integral (líquido base) para manter o lote balanceado e fechar o peso!
 */
export const balanceRecipeWithFlavoring = (
  baseIngredients: RecipeIngredientRow[],
  flavorIngredient: Ingredient,
  flavorWeightGrams: number,
  inventoryMap: Record<string, Ingredient>,
  targetBatchWeight?: number
): FlavoringBalancingResult => {
  const flavorProfile = getIngredientNutritionalProfile(flavorIngredient);
  const currentTotalWeight = baseIngredients.reduce((s, r) => s + r.weightGrams, 0);
  const targetWeight = targetBatchWeight || (currentTotalWeight > 0 ? currentTotalWeight : 4500);

  // Contributions brought by the added flavor
  const sugarsBrought = flavorWeightGrams * (flavorProfile.sugars / 100);
  const fatBrought = flavorWeightGrams * (flavorProfile.fat / 100);
  const msnfBrought = flavorWeightGrams * (flavorProfile.msnf / 100);
  const solidsBrought = flavorWeightGrams * (flavorProfile.solids / 100);

  const preBalance = calculateGelatoBalance(baseIngredients, inventoryMap);

  // Identify roles of ingredients in the base
  let sucroseRowIndex = baseIngredients.findIndex((r) => {
    const n = r.name.toLowerCase();
    return n.includes('sacarose') || (n.includes('a') && !n.includes('leite'));
  });
  let dextroseRowIndex = baseIngredients.findIndex((r) => r.name.toLowerCase().includes('dextrose'));
  let smpRowIndex = baseIngredients.findIndex((r) => {
    const n = r.name.toLowerCase();
    return n.includes('leite em p') || n.includes('desnatado');
  });
  let creamRowIndex = baseIngredients.findIndex((r) => {
    const n = r.name.toLowerCase();
    return n.includes('creme de leite') || n.includes('nata');
  });
  let milkRowIndex = baseIngredients.findIndex((r) => {
    const n = r.name.toLowerCase();
    return n.includes('leite integral') || n.includes('leite tipo a') || n.includes('leite pasteurizado');
  });
  let stabilizerRowIndex = baseIngredients.findIndex((r) => {
    const n = r.name.toLowerCase();
    return n.includes('base neutra') || n.includes('estabilizante') || n.includes('liga neutra');
  });

  // Calculate target technical amounts for the batch
  const idealSugarsTargetGrams = targetWeight * 0.18; // 18% açúcar
  const idealMsnfTargetGrams = targetWeight * 0.10; // 10% MSNF
  const idealFatTargetGrams = targetWeight * 0.07; // 7% gordura
  const idealStabilizerTargetGrams = Math.round(targetWeight * 0.003); // 0.3% estabilizante

  // Work on a mutable copy
  const adjustedMap: Record<string, { weight: number; reason: string }> = {};
  baseIngredients.forEach((row) => {
    adjustedMap[row.ingredientId] = {
      weight: row.weightGrams,
      reason: 'Mantido',
    };
  });

  const summaryExplanations: string[] = [];

  // 1. Compensação de Açúcar (Sacarose / Dextrose)
  if (sucroseRowIndex >= 0 && sugarsBrought > 0) {
    const sucroseRow = baseIngredients[sucroseRowIndex];
    // In artisanal formulation, reduce sucrose directly to keep sugars in target (18%)
    // Ex.: 500g doce de leite (275g açúcar) -> reduz sacarose em ~180-220g (ex: ~200g)
    const currentSugarsInBatch = (preBalance.sugarsPercent / 100) * targetWeight;
    const projectedSugars = currentSugarsInBatch + sugarsBrought;
    let reductionSugar = projectedSugars - idealSugarsTargetGrams;

    // Dampen smoothly to avoid over-reduction
    if (reductionSugar > sucroseRow.weightGrams - 100) {
      reductionSugar = Math.max(0, sucroseRow.weightGrams - 150);
    }
    const safeReductionSugar = Math.max(20, Math.min(sucroseRow.weightGrams - 80, Math.round(reductionSugar)));

    if (safeReductionSugar > 0) {
      const newWeight = Math.max(50, sucroseRow.weightGrams - safeReductionSugar);
      const actualDelta = sucroseRow.weightGrams - newWeight;
      adjustedMap[sucroseRow.ingredientId] = {
        weight: newWeight,
        reason: `Reduzido em ~${actualDelta}g para compensar os açúcares adicionados pelo sabor (${Math.round(sugarsBrought)}g).`,
      };
      summaryExplanations.push(
        `Sacarose: reduzida em ${actualDelta}g para manter açúcares totais dentro da faixa de 16–20%.`
      );
    }
  }

  // 2. Compensação de MSNF (Leite em Pó Desnatado)
  if (smpRowIndex >= 0 && msnfBrought > 0) {
    const smpRow = baseIngredients[smpRowIndex];
    // 1g SMP ~ 0.96g MSNF.
    // Ex.: 500g doce de leite (70g MSNF) -> reduzir leite em pó em ~20g a 40g
    let reductionSmp = Math.round(msnfBrought * 0.35); // Balanço prático sorveteiro
    if (reductionSmp > smpRow.weightGrams - 40) {
      reductionSmp = Math.max(0, smpRow.weightGrams - 50);
    }

    if (reductionSmp > 0) {
      const newWeight = Math.max(30, smpRow.weightGrams - reductionSmp);
      const actualDelta = smpRow.weightGrams - newWeight;
      adjustedMap[smpRow.ingredientId] = {
        weight: newWeight,
        reason: `Reduzido em ~${actualDelta}g para equilibrar os sólidos lácteos (MSNF) do sabor.`,
      };
      summaryExplanations.push(
        `Leite em pó desnatado: reduzido em ${actualDelta}g para prevenir arenosidade (MSNF alvo: 9–11%).`
      );
    }
  }

  // 3. Compensação de Gordura (Creme de Leite 35%)
  if (creamRowIndex >= 0 && fatBrought > 15) {
    const creamRow = baseIngredients[creamRowIndex];
    // Fat brought by paste (e.g. pistache has 54% fat, chocolate has 39% fat)
    // Reduce cream by fatBrought / 0.35
    const creamReduction = Math.round(fatBrought / 0.35);
    const safeReductionCream = Math.min(creamRow.weightGrams - 100, Math.max(0, creamReduction));

    if (safeReductionCream > 15) {
      const newWeight = Math.max(100, creamRow.weightGrams - safeReductionCream);
      const actualDelta = creamRow.weightGrams - newWeight;
      adjustedMap[creamRow.ingredientId] = {
        weight: newWeight,
        reason: `Reduzido em ~${actualDelta}g para absorver a gordura nobre introduzida pelo sabor.`,
      };
      summaryExplanations.push(
        `Creme de leite 35%: reduzido em ${actualDelta}g para manter a gordura final na faixa técnica de 5–8%.`
      );
    }
  }

  // 4. Estabilizante (Base Neutra)
  if (stabilizerRowIndex >= 0) {
    const stabRow = baseIngredients[stabilizerRowIndex];
    // Keep at ~0.3% of target total weight
    const idealGrams = Math.max(15, Math.min(25, idealStabilizerTargetGrams));
    adjustedMap[stabRow.ingredientId] = {
      weight: idealGrams,
      reason: 'Calibrado para 0,3% da batelada total.',
    };
  }

  // 5. Ajuste do Líquido Base (Leite Integral) para Fechar o Lote
  let sumOthers = flavorWeightGrams;
  baseIngredients.forEach((row) => {
    if (milkRowIndex >= 0 && row.ingredientId === baseIngredients[milkRowIndex].ingredientId) {
      return;
    }
    sumOthers += adjustedMap[row.ingredientId]?.weight || row.weightGrams;
  });

  if (milkRowIndex >= 0) {
    const milkRow = baseIngredients[milkRowIndex];
    const newMilkWeight = Math.max(500, targetWeight - sumOthers);
    const deltaMilk = newMilkWeight - milkRow.weightGrams;
    adjustedMap[milkRow.ingredientId] = {
      weight: newMilkWeight,
      reason: deltaMilk >= 0
        ? `Ajustado em +${deltaMilk}g para fechar o volume total da batelada em ${formatGrams(targetWeight)}.`
        : `Ajustado em ${deltaMilk}g para acomodar a entrada do sabor no lote de ${formatGrams(targetWeight)}.`,
    };
    summaryExplanations.push(
      `Leite integral: recalibrado para ${formatGrams(newMilkWeight)} (ajuste fino de volume total e água livre).`
    );
  }

  // Build final adjusted ingredients list including the flavor
  const adjustedIngredients: RecipeIngredientRow[] = [];
  const comparisonRows: FlavoringAdjustmentRow[] = [];

  baseIngredients.forEach((row) => {
    const adj = adjustedMap[row.ingredientId];
    const adjustedWeight = adj ? adj.weight : row.weightGrams;
    const delta = adjustedWeight - row.weightGrams;

    adjustedIngredients.push({
      ...row,
      weightGrams: adjustedWeight,
      adjustmentNote: adj ? adj.reason : undefined,
    });

    comparisonRows.push({
      ingredientId: row.ingredientId,
      name: row.name,
      originalWeightGrams: row.weightGrams,
      adjustedWeightGrams: adjustedWeight,
      deltaGrams: delta,
      costPerGram: row.costPerGram,
      reason: adj ? adj.reason : 'Mantido na mesma proporção',
      isFlavoring: false,
    });
  });

  // Check if flavor ingredient is already in the list
  const existingFlavorIdx = adjustedIngredients.findIndex(
    (r) => r.ingredientId === flavorIngredient.id || r.name.toLowerCase() === flavorIngredient.name.toLowerCase()
  );

  if (existingFlavorIdx >= 0) {
    const currentWeight = adjustedIngredients[existingFlavorIdx].weightGrams;
    adjustedIngredients[existingFlavorIdx] = {
      ...adjustedIngredients[existingFlavorIdx],
      weightGrams: currentWeight + flavorWeightGrams,
      isSpecialty: true,
      specialtyTag: 'SABOR',
    };
    // update comparison
    comparisonRows[existingFlavorIdx].adjustedWeightGrams += flavorWeightGrams;
    comparisonRows[existingFlavorIdx].deltaGrams += flavorWeightGrams;
    comparisonRows[existingFlavorIdx].isFlavoring = true;
    comparisonRows[existingFlavorIdx].reason = `Flavorizante adicionado (+${flavorWeightGrams}g).`;
  } else {
    // Add as new row
    adjustedIngredients.push({
      ingredientId: flavorIngredient.id,
      name: flavorIngredient.name,
      weightGrams: flavorWeightGrams,
      costPerGram: flavorIngredient.costPerGram,
      isSpecialty: true,
      specialtyTag: 'SABOR',
      adjustmentNote: `Flavorizante adicionado (+${flavorWeightGrams}g).`,
    });

    comparisonRows.push({
      ingredientId: flavorIngredient.id,
      name: flavorIngredient.name,
      originalWeightGrams: 0,
      adjustedWeightGrams: flavorWeightGrams,
      deltaGrams: flavorWeightGrams,
      costPerGram: flavorIngredient.costPerGram,
      reason: `Flavorizante adicionado (+${flavorWeightGrams}g).`,
      isFlavoring: true,
    });
  }

  // Calculate post balance
  // Ensure flavor ingredient is available in inventoryMap
  const fullInventory = {
    ...inventoryMap,
    [flavorIngredient.id]: flavorIngredient,
  };
  const postBalance = calculateGelatoBalance(adjustedIngredients, fullInventory);

  return {
    adjustedIngredients,
    comparisonRows,
    preBalance,
    postBalance,
    flavorContributions: {
      weightGrams: flavorWeightGrams,
      sugarsGrams: Math.round(sugarsBrought),
      fatGrams: Math.round(fatBrought),
      msnfGrams: Math.round(msnfBrought),
      solidsGrams: Math.round(solidsBrought),
    },
    summaryExplanations,
  };
};

/**
 * Creates a version snapshot for recipe history tracking (Critério 6)
 */
export const createRecipeVersionSnapshot = (
  recipe: Recipe,
  note: string,
  inventoryMap: Record<string, Ingredient>
): RecipeVersion => {
  const balance = calculateGelatoBalance(recipe.ingredients, inventoryMap);
  const nextVer = (recipe.version || (recipe.versionHistory?.length || 0)) + 1;

  const now = new Date();
  const dateFormatted = now.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    id: 'ver-' + Date.now(),
    versionNumber: nextVer,
    createdAt: dateFormatted,
    name: recipe.name,
    note: note.trim() || `Versão ${nextVer}: Atualização de formulação`,
    totalWeightGrams: balance.totalWeight,
    ingredients: JSON.parse(JSON.stringify(recipe.ingredients)),
    metrics: {
      sugarsPercent: balance.sugarsPercent,
      fatPercent: balance.fatPercent,
      msnfPercent: balance.msnfPercent,
      stabilizerPercent: balance.stabilizerPercent,
      solidsPercent: balance.solidsPercent,
      pac: balance.pac,
      pod: balance.pod,
    },
  };
};

/**
 * Scale ingredients proportionally to a target batch weight (Critério 5)
 * Linear scaling strictly preserves all nutritional percentages.
 */
export const scaleIngredients = (
  ingredients: RecipeIngredientRow[],
  targetTotalWeight: number
): RecipeIngredientRow[] => {
  const currentTotal = ingredients.reduce((sum, item) => sum + item.weightGrams, 0);
  if (currentTotal === 0) return ingredients;

  const ratio = targetTotalWeight / currentTotal;
  return ingredients.map((item) => ({
    ...item,
    weightGrams: Math.round(item.weightGrams * ratio),
  }));
};

/**
 * Generate CSV data for download
 */
export const exportToCSV = (filename: string, rows: (string | number)[][]) => {
  const csvContent =
    'data:text/csv;charset=utf-8,\uFEFF' +
    rows.map((e) => e.map((val) => `"${val}"`).join(';')).join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// ==========================================
// DETECÇÃO DE DUPLICIDADE & CUSTO MÉDIO PONDERADO (CMP)
// ==========================================

export interface DuplicateCandidate {
  ingredient: Ingredient;
  matchType: 'exact' | 'partial' | 'token';
  similarityScore: number;
  reason: string;
}

export interface WeightedAverageResult {
  existingWeightGrams: number;
  newWeightGrams: number;
  combinedWeightGrams: number;
  existingCostPerKg: number;
  newCostPerKg: number;
  existingTotalCost: number;
  newTotalCost: number;
  combinedTotalCost: number;
  weightedCostPerGram: number;
  weightedCostPerKg: number;
}

/**
 * Normaliza o nome do insumo removendo acentos, parênteses técnicos (ex: percentual de gordura) e pontuações
 */
export const normalizeIngredientName = (text: string = ''): string => {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ') // remove conteúdo entre parênteses ex: "(45% gordura)"
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Extrai palavras-chave significativas do nome do insumo
 */
export const extractKeywords = (text: string): string[] => {
  const stopWords = new Set([
    'de', 'do', 'da', 'dos', 'das', 'e', 'com', 'para', 'em', 'sem',
    'tipo', 'marca', 'puro', 'pura', 'fresco', 'fresca', 'po', 'artesanal',
    'industrial', 'gordura', 'kg', 'g', 'litro', 'litros', 'ml', 'cx', 'cxs'
  ]);
  const norm = normalizeIngredientName(text);
  return norm
    .split(' ')
    .filter((w) => w.length >= 3 && !stopWords.has(w));
};

/**
 * Detecta duplicidades ou insumos homônimos no estoque de insumos
 */
export const detectDuplicateIngredients = (
  rawName: string,
  existingIngredients: Ingredient[],
  excludeId?: string
): DuplicateCandidate[] => {
  const trimmed = rawName.trim();
  if (!trimmed || trimmed.length < 2) return [];

  const normTarget = normalizeIngredientName(trimmed);
  const targetTokens = extractKeywords(trimmed);
  const rawTargetLower = trimmed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  // Verificadores de família técnica de gelateria artesanal
  const isTargetCream =
    normTarget.includes('nata') ||
    normTarget.includes('creme de leite') ||
    normTarget.includes('creme fresco') ||
    normTarget.includes('panna') ||
    normTarget.includes('heavy cream');

  const isTargetFluidMilk =
    !isTargetCream &&
    !normTarget.includes('po') &&
    !normTarget.includes('solidos') &&
    !normTarget.includes('condensado') &&
    normTarget.includes('leite');

  const isTargetMilkPowder =
    normTarget.includes('leite em po') ||
    normTarget.includes('leite desnatado em po') ||
    normTarget.includes('leite integral em po') ||
    normTarget.includes('solidos de leite') ||
    normTarget.includes('msnf');

  const isTargetSugar =
    normTarget.includes('sacarose') ||
    normTarget.includes('acucar') ||
    normTarget.includes('cristal') ||
    normTarget.includes('demerara');

  const isTargetGlucose =
    normTarget.includes('dextrose') ||
    normTarget.includes('glicose') ||
    normTarget.includes('glucose');

  const isTargetWater =
    normTarget.includes('agua') ||
    normTarget.includes('mineral') ||
    normTarget.includes('filtrada');

  const isTargetPistachio =
    normTarget.includes('pistache') ||
    normTarget.includes('pistacchio');

  const isTargetCocoa =
    normTarget.includes('cacau') ||
    normTarget.includes('chocolate');

  const candidates: DuplicateCandidate[] = [];

  for (const existing of existingIngredients) {
    if (excludeId && existing.id === excludeId) continue;

    const rawExistingLower = existing.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
    const normExisting = normalizeIngredientName(existing.name);
    const existingTokens = extractKeywords(existing.name);

    const isExistingCream =
      normExisting.includes('nata') ||
      normExisting.includes('creme de leite') ||
      normExisting.includes('creme fresco') ||
      normExisting.includes('panna') ||
      normExisting.includes('heavy cream');

    const isExistingFluidMilk =
      !isExistingCream &&
      !normExisting.includes('po') &&
      !normExisting.includes('solidos') &&
      !normExisting.includes('condensado') &&
      normExisting.includes('leite');

    const isExistingMilkPowder =
      normExisting.includes('leite em po') ||
      normExisting.includes('leite desnatado em po') ||
      normExisting.includes('leite integral em po') ||
      normExisting.includes('solidos de leite') ||
      normExisting.includes('msnf');

    const isExistingSugar =
      normExisting.includes('sacarose') ||
      normExisting.includes('acucar') ||
      normExisting.includes('cristal') ||
      normExisting.includes('demerara');

    const isExistingGlucose =
      normExisting.includes('dextrose') ||
      normExisting.includes('glicose') ||
      normExisting.includes('glucose');

    const isExistingWater =
      normExisting.includes('agua') ||
      normExisting.includes('mineral') ||
      normExisting.includes('filtrada');

    const isExistingPistachio =
      normExisting.includes('pistache') ||
      normExisting.includes('pistacchio');

    const isExistingCocoa =
      normExisting.includes('cacau') ||
      normExisting.includes('chocolate');

    // 1. Exact match (sem acentos ou normalizado)
    if (rawTargetLower === rawExistingLower || normTarget === normExisting) {
      candidates.push({
        ingredient: existing,
        matchType: 'exact',
        similarityScore: 1.0,
        reason: 'Nome idêntico já cadastrado no almoxarifado',
      });
      continue;
    }

    // 2. Família Nata & Creme de Leite (Equivalência Técnica de Gordura Láctea)
    // Se ambos são Nata / Creme de Leite, trata como duplicidade de alta relevância (0.95)
    if (isTargetCream && isExistingCream) {
      candidates.push({
        ingredient: existing,
        matchType: 'partial',
        similarityScore: 0.95,
        reason: `Insumo correspondente na família Nata / Creme de Leite ("${existing.name}")`,
      });
      continue;
    }

    // 3. Substring / Prefix / Inclusion match (ex: "Nata" em "Nata Marca A" ou "Leite Desnatado" em "Leite Desnatado Pasteurizado")
    if (
      (normTarget.length >= 3 && normExisting.includes(normTarget)) ||
      (normExisting.length >= 3 && normTarget.includes(normExisting))
    ) {
      candidates.push({
        ingredient: existing,
        matchType: 'partial',
        similarityScore: 0.92,
        reason: `Nome homônimo similar a "${existing.name}"`,
      });
      continue;
    }

    // 4. Família Leite Fluido (Leite Integral, Leite Desnatado, Pasteurizado, etc.)
    if (isTargetFluidMilk && isExistingFluidMilk) {
      candidates.push({
        ingredient: existing,
        matchType: 'partial',
        similarityScore: 0.88,
        reason: `Insumo correspondente na família de Leite Fluido ("${existing.name}")`,
      });
      continue;
    }

    // 5. Família Leite em Pó / MSNF
    if (isTargetMilkPowder && isExistingMilkPowder) {
      candidates.push({
        ingredient: existing,
        matchType: 'partial',
        similarityScore: 0.88,
        reason: `Insumo correspondente na família de Leite em Pó / MSNF ("${existing.name}")`,
      });
      continue;
    }

    // 6. Família Açúcares (Sacarose)
    if (isTargetSugar && isExistingSugar) {
      candidates.push({
        ingredient: existing,
        matchType: 'partial',
        similarityScore: 0.88,
        reason: `Insumo correspondente na família de Açúcares ("${existing.name}")`,
      });
      continue;
    }

    // 7. Família Glicose / Dextrose
    if (isTargetGlucose && isExistingGlucose) {
      candidates.push({
        ingredient: existing,
        matchType: 'partial',
        similarityScore: 0.88,
        reason: `Insumo correspondente na família de Glicose/Dextrose ("${existing.name}")`,
      });
      continue;
    }

    // 8. Família Água
    if (isTargetWater && isExistingWater) {
      candidates.push({
        ingredient: existing,
        matchType: 'partial',
        similarityScore: 0.88,
        reason: `Insumo correspondente na família de Água ("${existing.name}")`,
      });
      continue;
    }

    // 9. Família Pistache
    if (isTargetPistachio && isExistingPistachio) {
      candidates.push({
        ingredient: existing,
        matchType: 'partial',
        similarityScore: 0.88,
        reason: `Insumo correspondente na família de Pistache ("${existing.name}")`,
      });
      continue;
    }

    // 10. Família Cacau / Chocolate
    if (isTargetCocoa && isExistingCocoa) {
      candidates.push({
        ingredient: existing,
        matchType: 'partial',
        similarityScore: 0.85,
        reason: `Insumo correspondente na família de Cacau/Chocolate ("${existing.name}")`,
      });
      continue;
    }

    // 11. Token match significativo geral (exclui conflito entre Nata/Creme e Leite Fluido)
    // Se um é creme de leite/nata e o outro é leite fluido, NÃO correlaciona pelo token genérico "leite"
    const isCreamVsMilkConflict =
      (isTargetCream && isExistingFluidMilk) || (isTargetFluidMilk && isExistingCream);

    if (!isCreamVsMilkConflict) {
      const sharedTokens = targetTokens.filter((t) => existingTokens.includes(t));
      if (sharedTokens.length > 0) {
        candidates.push({
          ingredient: existing,
          matchType: 'token',
          similarityScore: 0.75,
          reason: `Compartilha o insumo base "${sharedTokens.join(', ')}"`,
        });
      }
    }
  }

  return candidates.sort((a, b) => b.similarityScore - a.similarityScore);
};

/**
 * Calcula o Custo Médio Ponderado (CMP) para unificação de insumos idênticos:
 * Custo Médio = (Saldo Antigo × Custo Antigo + Saldo Novo × Custo Novo) ÷ Saldo Total
 */
export const calculateWeightedAverageCost = (
  existingStockGrams: number,
  existingCostPerGram: number,
  newStockGrams: number,
  newCostTotal: number
): WeightedAverageResult => {
  const existingTotalCost = existingStockGrams * existingCostPerGram;
  const combinedTotalCost = existingTotalCost + newCostTotal;
  const combinedWeightGrams = existingStockGrams + newStockGrams;
  const weightedCostPerGram =
    combinedWeightGrams > 0 ? combinedTotalCost / combinedWeightGrams : existingCostPerGram;

  return {
    existingWeightGrams: existingStockGrams,
    newWeightGrams: newStockGrams,
    combinedWeightGrams,
    existingCostPerKg: existingCostPerGram * 1000,
    newCostPerKg: newStockGrams > 0 ? (newCostTotal / newStockGrams) * 1000 : 0,
    existingTotalCost,
    newTotalCost: newCostTotal,
    combinedTotalCost,
    weightedCostPerGram,
    weightedCostPerKg: weightedCostPerGram * 1000,
  };
};
