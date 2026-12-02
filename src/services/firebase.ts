import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDocFromServer,
  getDocs,
  writeBatch,
  runTransaction,
  getDocsFromServer,
} from 'firebase/firestore';
import {
  Employee,
  Ingredient,
  Recipe,
  FixedCostItem,
  FinancialBill,
  ProductionBatchLog,
  SalesFormat,
} from '../types';
import { getBatchIngredientWeights } from '../utils/gelatoMath';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore (using custom firestoreDatabaseId if configured)
export const db =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);

// Test Connection as mandated by the Firebase skill
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase Firestore: o cliente está offline ou conectando...');
    }
  }
}
testConnection();

// Collection names
export const COLLECTIONS = {
  EMPLOYEES: 'employees',
  INGREDIENTS: 'ingredients',
  RECIPES: 'recipes',
  FIXED_COSTS: 'fixedCosts',
  BILLS: 'bills',
  BATCH_LOGS: 'batchLogs',
  SALES_FORMATS: 'salesFormats',
} as const;

// Helper to seed a collection only ONCE on initial deployment.
// Never re-seeds if documents were deleted by the user!
async function seedCollectionIfEmpty<T extends { id: string }>(
  collectionName: string,
  initialItems: T[]
) {
  try {
    const localSeedKey = `halehana_seeded_${collectionName}`;
    if (typeof window !== 'undefined' && localStorage.getItem(localSeedKey)) {
      return;
    }

    const systemDocRef = doc(db, '_system', 'seed_status');
    const systemSnap = await getDocFromServer(systemDocRef).catch(() => null);
    if (systemSnap && systemSnap.exists() && systemSnap.data()?.[collectionName]) {
      if (typeof window !== 'undefined') localStorage.setItem(localSeedKey, 'true');
      return;
    }

    const colRef = collection(db, collectionName);
    const snap = await getDocs(colRef);
    if (snap.empty && initialItems.length > 0) {
      const batch = writeBatch(db);
      initialItems.forEach((item) => {
        const docRef = doc(db, collectionName, item.id);
        batch.set(docRef, item);
      });
      batch.set(systemDocRef, { [collectionName]: true }, { merge: true });
      await batch.commit();
      if (typeof window !== 'undefined') localStorage.setItem(localSeedKey, 'true');
    } else {
      await setDoc(systemDocRef, { [collectionName]: true }, { merge: true });
      if (typeof window !== 'undefined') localStorage.setItem(localSeedKey, 'true');
    }
  } catch (err) {
    console.error(`Erro ao semear coleção ${collectionName}:`, err);
  }
}

// ================= EMPLOYEES =================
export function subscribeEmployees(
  onData: (employees: Employee[]) => void,
  initialEmployees: Employee[] = []
) {
  const colRef = collection(db, COLLECTIONS.EMPLOYEES);

  seedCollectionIfEmpty(COLLECTIONS.EMPLOYEES, initialEmployees);

  return onSnapshot(
    colRef,
    (snapshot) => {
      // Unconditionally map all current documents, respecting deletions
      const items = snapshot.docs.map((d) => d.data() as Employee);
      onData(items);
    },
    (err) => {
      console.error('Erro na sincronização de colaboradores:', err);
    }
  );
}

export async function saveEmployeeCloud(employee: Employee) {
  try {
    const docRef = doc(db, COLLECTIONS.EMPLOYEES, employee.id);
    await setDoc(docRef, employee, { merge: true });
  } catch (err) {
    console.error('Erro ao salvar colaborador no Firestore:', err);
  }
}

export async function deleteEmployeeCloud(employeeId: string) {
  try {
    const docRef = doc(db, COLLECTIONS.EMPLOYEES, employeeId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Erro ao excluir colaborador no Firestore:', err);
  }
}

// ================= INGREDIENTS =================
export function subscribeIngredients(
  onData: (ingredients: Ingredient[]) => void,
  initialIngredients: Ingredient[] = []
) {
  const colRef = collection(db, COLLECTIONS.INGREDIENTS);

  seedCollectionIfEmpty(COLLECTIONS.INGREDIENTS, initialIngredients);

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as Ingredient);
      onData(items);
    },
    (err) => {
      console.error('Erro na sincronização de insumos:', err);
    }
  );
}

export async function saveIngredientCloud(ingredient: Ingredient) {
  try {
    const docRef = doc(db, COLLECTIONS.INGREDIENTS, ingredient.id);
    await setDoc(docRef, ingredient, { merge: true });
  } catch (err) {
    console.error('Erro ao salvar insumo no Firestore:', err);
  }
}

export async function deleteIngredientCloud(ingredientId: string) {
  try {
    const docRef = doc(db, COLLECTIONS.INGREDIENTS, ingredientId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Erro ao excluir insumo no Firestore:', err);
  }
}

// ================= RECIPES =================
export function subscribeRecipes(
  onData: (recipes: Recipe[]) => void,
  initialRecipes: Recipe[] = []
) {
  const colRef = collection(db, COLLECTIONS.RECIPES);

  seedCollectionIfEmpty(COLLECTIONS.RECIPES, initialRecipes);

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as Recipe);
      onData(items);
    },
    (err) => {
      console.error('Erro na sincronização de receitas:', err);
    }
  );
}

export async function saveRecipeCloud(recipe: Recipe) {
  try {
    const docRef = doc(db, COLLECTIONS.RECIPES, recipe.id);
    await setDoc(docRef, recipe, { merge: true });
  } catch (err) {
    console.error('Erro ao salvar receita no Firestore:', err);
  }
}

export async function deleteRecipeCloud(recipeId: string) {
  try {
    const docRef = doc(db, COLLECTIONS.RECIPES, recipeId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Erro ao excluir receita no Firestore:', err);
  }
}

// ================= FIXED COSTS =================
export function subscribeFixedCosts(
  onData: (costs: FixedCostItem[]) => void,
  initialCosts: FixedCostItem[] = []
) {
  const colRef = collection(db, COLLECTIONS.FIXED_COSTS);

  seedCollectionIfEmpty(COLLECTIONS.FIXED_COSTS, initialCosts);

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as FixedCostItem);
      onData(items);
    },
    (err) => {
      console.error('Erro na sincronização de custos fixos:', err);
    }
  );
}

export async function saveFixedCostCloud(cost: FixedCostItem) {
  try {
    const docRef = doc(db, COLLECTIONS.FIXED_COSTS, cost.id);
    await setDoc(docRef, cost, { merge: true });
  } catch (err) {
    console.error('Erro ao salvar custo fixo no Firestore:', err);
  }
}

export async function deleteFixedCostCloud(costId: string) {
  try {
    const docRef = doc(db, COLLECTIONS.FIXED_COSTS, costId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Erro ao excluir custo fixo no Firestore:', err);
  }
}

// ================= BATCH LOGS =================
export function subscribeBatchLogs(
  onData: (logs: ProductionBatchLog[]) => void,
  initialLogs: ProductionBatchLog[] = []
) {
  const colRef = collection(db, COLLECTIONS.BATCH_LOGS);

  seedCollectionIfEmpty(COLLECTIONS.BATCH_LOGS, initialLogs);

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as ProductionBatchLog);
      const timestamp = (log: ProductionBatchLog) =>
        log.producedAt ?? Number(/^batch-(\d{13})$/.exec(log.id)?.[1] ?? 0);
      onData(items.sort((a, b) => timestamp(b) - timestamp(a)));
    },
    (err) => {
      console.error('Erro na sincronização de bateladas:', err);
    }
  );
}

export async function saveBatchLogCloud(log: ProductionBatchLog) {
  try {
    const docRef = doc(db, COLLECTIONS.BATCH_LOGS, log.id);
    await setDoc(docRef, log, { merge: true });
  } catch (err) {
    console.error('Erro ao salvar batelada no Firestore:', err);
  }
}

export async function deleteBatchLogCloud(logId: string) {
  try {
    const docRef = doc(db, COLLECTIONS.BATCH_LOGS, logId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Erro ao excluir batelada no Firestore:', err);
  }
}

// ================= FINANCIAL BILLS =================
export function subscribeBills(
  onData: (bills: FinancialBill[]) => void,
  initialBills: FinancialBill[] = []
) {
  const colRef = collection(db, COLLECTIONS.BILLS);

  seedCollectionIfEmpty(COLLECTIONS.BILLS, initialBills);

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as FinancialBill);
      onData(items);
    },
    (err) => {
      console.error('Erro na sincronização financeira:', err);
    }
  );
}

export async function saveBillCloud(bill: FinancialBill) {
  try {
    const docRef = doc(db, COLLECTIONS.BILLS, bill.id);
    await setDoc(docRef, bill, { merge: true });
  } catch (err) {
    console.error('Erro ao salvar lançamento no Firestore:', err);
  }
}

export async function deleteBillCloud(billId: string) {
  try {
    const docRef = doc(db, COLLECTIONS.BILLS, billId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Erro ao excluir lançamento no Firestore:', err);
  }
}

export async function registerProductionBatch(
  recipeId: string,
  producedWeightGrams: number,
  customLot: string | undefined,
  options: Pick<Recipe, 'considerStock' | 'showInCatalog'>
) {
  const recipeRef = doc(db, COLLECTIONS.RECIPES, recipeId);
  const logRef = doc(collection(db, COLLECTIONS.BATCH_LOGS));
  const now = new Date();
  const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(now);
  const lotNumber = customLot?.trim() || `#${now.getFullYear()}-${logRef.id.slice(0, 6).toUpperCase()}`;

  return runTransaction(db, async (transaction) => {
    const recipeSnapshot = await transaction.get(recipeRef);
    if (!recipeSnapshot.exists()) {
      return { success: false, message: 'A ficha técnica não está disponível. Atualize e tente novamente.' };
    }
    const recipe = recipeSnapshot.data() as Recipe;
    const baseWeight = recipe.targetBatchWeightGrams ||
      recipe.ingredients.reduce((sum, row) => sum + row.weightGrams, 0);
    if (!Number.isFinite(baseWeight) || baseWeight <= 0 ||
        !Number.isFinite(producedWeightGrams) || producedWeightGrams <= 0 ||
        !recipe.ingredients.length ||
        recipe.ingredients.some((row) => !Number.isFinite(row.weightGrams) || row.weightGrams < 0)) {
      return { success: false, message: 'Confira os pesos da ficha técnica e da batelada.' };
    }

    const scale = producedWeightGrams / baseWeight;
    const weights = options.considerStock === false ? [] : getBatchIngredientWeights(recipe.ingredients, scale);
    const stock = await Promise.all([...weights].filter(([, grams]) => grams > 0).map(async ([id, grams]) => {
      const ref = doc(db, COLLECTIONS.INGREDIENTS, id);
      const snapshot = await transaction.get(ref);
      return { id, ref, grams, ingredient: snapshot.data() as Ingredient | undefined };
    }));

    const unavailable = stock.filter(({ ingredient, grams }) =>
      !ingredient || !Number.isFinite(ingredient.stockGrams) || ingredient.stockGrams < grams
    );
    if (unavailable.length) {
      const names = unavailable.map(({ id, ingredient }) =>
        ingredient?.name ?? recipe.ingredients.find((row) => row.ingredientId === id)?.name ?? id
      );
      return { success: false, message: `Estoque insuficiente ou indisponível: ${names.join(', ')}.` };
    }

    const lowStockWarnings: string[] = [];
    for (const { ref, ingredient, grams } of stock) {
      if (!ingredient) continue;
      const remaining = ingredient.stockGrams - grams;
      transaction.update(ref, { stockGrams: remaining });
      if (remaining <= ingredient.minStockThresholdGrams) {
        lowStockWarnings.push(`${ingredient.name} (restam ${(remaining / 1000).toFixed(2)} kg)`);
      }
    }

    const totalCost = recipe.ingredients.reduce((sum, row) => sum + row.weightGrams * scale * row.costPerGram, 0);
    const log: ProductionBatchLog = {
      id: logRef.id,
      lotNumber,
      recipeId,
      recipeName: recipe.name,
      date,
      producedAt: now.getTime(),
      producedWeightGrams,
      totalCost,
      costPerGram: totalCost / producedWeightGrams,
      status: 'Concluído',
      panettaTubCount: Math.max(1, Math.round(producedWeightGrams / 4500)),
    };
    transaction.set(logRef, log);
    transaction.update(recipeRef, {
      considerStock: options.considerStock !== false,
      showInCatalog: options.showInCatalog !== false,
      isProduced: true,
      lastProducedLot: lotNumber,
      lastProducedAt: date,
    });

    const message = options.considerStock === false
      ? `Batelada "${recipe.name}" registrada sem baixa no estoque.`
      : `Batelada "${recipe.name}" registrada com baixa de ${stock.length} insumos.`;
    return { success: true, message, lowStockWarnings };
  });
}

export async function initializeSalesFormats(initialFormats: SalesFormat[]) {
  const marker = doc(db, '_system', 'sales_formats_initialized');
  if ((await getDocFromServer(marker)).exists()) return;

  const formats = collection(db, COLLECTIONS.SALES_FORMATS);
  const existing = await getDocsFromServer(formats);
  await runTransaction(db, async (transaction) => {
    if ((await transaction.get(marker)).exists()) return;
    if (existing.empty) {
      for (const format of initialFormats) {
        transaction.set(doc(formats, format.id), format);
      }
    }
    transaction.set(marker, { initialized: true });
  });
}

export function subscribeSalesFormats(
  onData: (formats: SalesFormat[]) => void,
  onError: (error: Error) => void
) {
  return onSnapshot(
    collection(db, COLLECTIONS.SALES_FORMATS),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
        onData(snapshot.docs.map((format) => format.data() as SalesFormat));
      }
    },
    onError
  );
}

export async function saveSalesFormatsCloud(formats: SalesFormat[], create = false) {
  const batch = writeBatch(db);
  for (const format of formats) {
    const ref = doc(db, COLLECTIONS.SALES_FORMATS, format.id);
    if (create) batch.set(ref, format);
    else batch.update(ref, { ...format });
  }
  await batch.commit();
}

export function deleteSalesFormatCloud(formatId: string) {
  return deleteDoc(doc(db, COLLECTIONS.SALES_FORMATS, formatId));
}
