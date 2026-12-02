export type IngredientCategory =
  | 'Água'
  | 'Laticínios'
  | 'Açúcares/Bases'
  | 'Açúcares'
  | 'Pastas & Sabores'
  | 'Frutas'
  | 'Embalagens';

export interface Ingredient {
  id: string;
  name: string;
  category: IngredientCategory;
  brandOrSupplier: string;
  packageType: string;
  stockGrams: number;
  maxCapacityGrams: number;
  lastBatchCost: number; // Cost paid for current batch/lot
  costPerGram: number; // Calculated: lastBatchCost / batchSizeGrams
  minStockThresholdGrams: number;
  pacFactor: number; // Freezing point depression coefficient (PAC)
  podFactor: number; // Relative sweetness coefficient (POD, sucrose = 1.0)
  fatPercentage: number; // Fat percentage (0 to 100)
  solidsPercentage: number; // Total solids %
  sugarsPercentage?: number; // Açúcares (equivalente sacarose por 100g, 0 a 100%)
  msnfPercentage?: number; // Sólidos lácteos não gordurosos / MSNF (por 100g, 0 a 100%)
  waterPercentage?: number; // Água (por 100g, padrão: 100 - solidsPercentage)
  isStabilizer?: boolean; // Insumo base neutra / estabilizante
  unitQuantity?: number; // e.g. 30 (caixas / unidades)
  unitVolumeGrams?: number; // e.g. 200 (g ou ml por unidade)
  // Perfil Nutricional ANVISA (RDC 429 / IN 75 por 100g)
  carbohydratesPercentage?: number; // Carboidratos totais (g por 100g)
  proteinsPercentage?: number; // Proteínas (g por 100g)
  totalFatPercentage?: number; // Gorduras totais (g por 100g)
  fibersPercentage?: number; // Fibras alimentares (g por 100g)
  sodiumMg?: number; // Sódio (mg por 100g)
  calciumMg?: number; // Cálcio (mg por 100g)
  saturatedFatPercentage?: number; // Gorduras saturadas (g por 100g)
  addedSugarsPercentage?: number; // Açúcares adicionados (g por 100g)
}

export interface RecipeIngredientRow {
  ingredientId: string;
  name: string;
  weightGrams: number;
  costPerGram: number;
  isSpecialty?: boolean;
  specialtyTag?: string;
  adjustmentNote?: string;
}

export interface RecipeVersion {
  id: string;
  versionNumber: number;
  createdAt: string;
  name: string;
  note: string;
  totalWeightGrams: number;
  ingredients: RecipeIngredientRow[];
  metrics: {
    sugarsPercent: number;
    fatPercent: number;
    msnfPercent: number;
    stabilizerPercent: number;
    solidsPercent: number;
    pac: number;
    pod: number;
  };
}

export interface Recipe {
  id: string;
  name: string;
  category: string;
  targetBatchWeightGrams: number; // e.g. 4500g for 5L panetta
  tubCapacityLitres: number; // 5L
  portionWeightGrams: number; // e.g. 120g
  targetPortionPrice: number; // e.g. R$ 16,00
  targetGrossMarginPercent?: number; // Margem bruta alvo/configurada (%)
  ingredients: RecipeIngredientRow[];
  maturationInstructions: string;
  churningNotes?: string;
  targetTempCelsius: number; // -13.5°C
  realOverrunPercentage: number; // 34.2%
  version?: number;
  versionHistory?: RecipeVersion[];
  baseRecipeId?: string;
  considerStock?: boolean; // Se true (padrão), consome insumos do estoque ao produzir
  showInCatalog?: boolean; // Se true (padrão), exibe no catálogo de vendas; se false, é base intermediária de produção
  isProduced?: boolean; // Se true, a batelada já foi produzida
  lastProducedLot?: string; // Número do lote da última batelada produzida
  lastProducedAt?: string; // Data/hora da última batelada produzida
}

export interface ProductionBatchLog {
  id: string;
  lotNumber: string; // e.g. #2025-084
  recipeId: string;
  recipeName: string;
  date: string;
  producedAt?: number; // Unix timestamp in milliseconds
  producedWeightGrams: number;
  totalCost: number;
  costPerGram: number;
  status: 'Concluído' | 'Maturando' | 'Em Cuba';
  panettaTubCount: number;
}

export interface SalesFormat {
  id: string;
  name: string;
  description: string;
  portionGrams: number;
  gelatoCost: number;
  packagingCost: number;
  packagingName: string;
  totalCost: number;
  suggestedPrice: number;
  currentPrice: number;
  marginPercentage: number;
  grossProfit: number;
  icon: string;
  isSpecialTub?: boolean;
}

export interface FixedCostItem {
  id: string;
  name: string;
  category: string;
  description: string;
  amount: number;
  dueDate: string;
  status: 'Pago' | 'A Pagar';
  icon: string;
}

export interface VariableCostItem {
  id: string;
  name: string;
  description: string;
  amount: number;
  percentageOrMetric: string;
  statusNote: string;
  icon: string;
}

export type UserRole = 'admin' | 'padrao';

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  roleType: UserRole;
  isMaster?: boolean;
  roleTitle?: string;
  avatarUrl?: string;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  shift: string;
  hireDate: string;
  baseSalaryWithTaxes: number;
  avatarUrl: string;
  status: 'Ativo' | 'Férias';
  username?: string;
  password?: string;
  roleType?: UserRole;
}

export interface FinancialBill {
  id: string;
  type: 'PAGAR' | 'RECEBER';
  title: string;
  description: string;
  amount: number;
  dueDate: string;
  dueDateFormatted: string;
  status: 'Vence Hoje' | 'Atrasado' | 'A Vencer' | 'Pago' | 'Recebido' | 'Aguardando Pix' | 'Previsto' | 'Em Aberto';
  statusColor?: string;
  category?: string;
  actionType?: 'pix' | 'whatsapp' | 'comprovante' | 'confirmar';
}

export interface SensitivityScenario {
  id: string;
  name: string;
  dairyHikePercent: number;
  nutPasteHikePercent: number;
  sugarsHikePercent: number;
  packagingHikePercent: number;
  projectedCostImpactMonthly: number;
  averageMarginDeltaPP: number;
  recommendationNote: string;
}
