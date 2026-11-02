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
} from 'firebase/firestore';
import {
  Employee,
  Ingredient,
  Recipe,
  FixedCostItem,
  FinancialBill,
  ProductionBatchLog,
} from '../types';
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
      onData(items);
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
