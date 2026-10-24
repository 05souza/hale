import React, { useState, useEffect, useMemo } from 'react';
import {
  Ingredient,
  Recipe,
  SalesFormat,
  FixedCostItem,
  VariableCostItem,
  Employee,
  FinancialBill,
  ProductionBatchLog,
  SensitivityScenario,
  AuthUser,
} from './types';
import {
  INITIAL_INGREDIENTS,
  INITIAL_RECIPES,
  INITIAL_SALES_FORMATS,
  INITIAL_FIXED_COSTS,
  INITIAL_VARIABLE_COSTS,
  INITIAL_EMPLOYEES,
  INITIAL_BILLS,
  INITIAL_SCENARIOS,
  INITIAL_BATCH_LOGS,
} from './data/initialData';
import { Header } from './components/Header';
import { BottomNav, NavTabId } from './components/BottomNav';
import { CatalogView } from './components/CatalogView';
import { BatchesView } from './components/BatchesView';
import { InventoryView } from './components/InventoryView';
import { CostingView } from './components/CostingView';
import { NotificationsModal } from './components/NotificationsModal';
import { AddIngredientModal } from './components/AddIngredientModal';
import { AddRecipeModal } from './components/AddRecipeModal';
import { AddTransactionModal } from './components/AddTransactionModal';
import { AddEmployeeModal, AddFixedCostModal } from './components/AddEmployeeModal';
import { LoginView } from './components/LoginView';

export default function App() {
  // Navigation State
  const [currentTab, setCurrentTab] = useState<NavTabId>('catalog');
  const [activeRecipeId, setActiveRecipeId] = useState<string>('rec-pistache');
  const [costingSubTab, setCostingSubTab] = useState<string>('formatos');

  // App Data with LocalStorage Persistence
  const [ingredients, setIngredients] = useState<Ingredient[]>(() => {
    const saved = localStorage.getItem('halehana_ingredients');
    if (saved) {
      try {
        const parsed: Ingredient[] = JSON.parse(saved);
        const hasWater = parsed.some(
          (i) =>
            i.id === 'ing-agua' ||
            i.name.toLowerCase().includes('água') ||
            i.name.toLowerCase().includes('agua')
        );
        if (!hasWater) {
          const waterIng = INITIAL_INGREDIENTS.find((i) => i.id === 'ing-agua');
          if (waterIng) return [waterIng, ...parsed];
        }
        return parsed;
      } catch {
        return INITIAL_INGREDIENTS;
      }
    }
    return INITIAL_INGREDIENTS;
  });

  const [recipes, setRecipes] = useState<Recipe[]>(() => {
    const saved = localStorage.getItem('halehana_recipes');
    return saved ? JSON.parse(saved) : INITIAL_RECIPES;
  });

  const [formats, setFormats] = useState<SalesFormat[]>(() => {
    const saved = localStorage.getItem('halehana_formats');
    return saved ? JSON.parse(saved) : INITIAL_SALES_FORMATS;
  });

  const [fixedCosts, setFixedCosts] = useState<FixedCostItem[]>(() => {
    const saved = localStorage.getItem('halehana_fixed_costs');
    return saved ? JSON.parse(saved) : INITIAL_FIXED_COSTS;
  });

  const [variableCosts, setVariableCosts] = useState<VariableCostItem[]>(() => {
    const saved = localStorage.getItem('halehana_variable_costs');
    return saved ? JSON.parse(saved) : INITIAL_VARIABLE_COSTS;
  });

  const [employees, setEmployees] = useState<Employee[]>(() => {
    const saved = localStorage.getItem('halehana_employees');
    if (saved) {
      try {
        const parsed: Employee[] = JSON.parse(saved);
        // Ensure credentials exist for all stored employees
        return parsed.map((e) => {
          const initMatch = INITIAL_EMPLOYEES.find((ie) => ie.id === e.id);
          return {
            ...e,
            username:
              e.username ||
              initMatch?.username ||
              e.name.toLowerCase().split(' ')[0].replace(/[^a-z0-9]/g, ''),
            password: e.password || initMatch?.password || '123',
            roleType:
              e.roleType ||
              initMatch?.roleType ||
              (e.role.toLowerCase().includes('maestro') || e.role.toLowerCase().includes('gerente')
                ? 'admin'
                : 'padrao'),
          };
        });
      } catch {
        return INITIAL_EMPLOYEES;
      }
    }
    return INITIAL_EMPLOYEES;
  });

  // Authentication State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('halehana_auth_user');
    return saved ? JSON.parse(saved) : null;
  });

  const handleLogin = (user: AuthUser) => {
    setCurrentUser(user);
    localStorage.setItem('halehana_auth_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('halehana_auth_user');
  };

  const [bills, setBills] = useState<FinancialBill[]>(() => {
    const saved = localStorage.getItem('halehana_bills');
    return saved ? JSON.parse(saved) : INITIAL_BILLS;
  });

  const [batchLogs, setBatchLogs] = useState<ProductionBatchLog[]>(() => {
    const saved = localStorage.getItem('halehana_batch_logs');
    return saved ? JSON.parse(saved) : INITIAL_BATCH_LOGS;
  });

  const [scenarios] = useState<SensitivityScenario[]>(INITIAL_SCENARIOS);

  // Modals state
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isAddIngredientOpen, setIsAddIngredientOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [isAddRecipeOpen, setIsAddRecipeOpen] = useState(false);
  const [isAddTransactionOpen, setIsAddTransactionOpen] = useState(false);
  const [transactionType, setTransactionType] = useState<'PAGAR' | 'RECEBER'>('PAGAR');
  const [isAddEmployeeOpen, setIsAddEmployeeOpen] = useState(false);
  const [isAddFixedCostOpen, setIsAddFixedCostOpen] = useState(false);

  // Sync to LocalStorage
  useEffect(() => {
    localStorage.setItem('halehana_ingredients', JSON.stringify(ingredients));
  }, [ingredients]);

  useEffect(() => {
    localStorage.setItem('halehana_recipes', JSON.stringify(recipes));
  }, [recipes]);

  useEffect(() => {
    localStorage.setItem('halehana_formats', JSON.stringify(formats));
  }, [formats]);

  useEffect(() => {
    localStorage.setItem('halehana_fixed_costs', JSON.stringify(fixedCosts));
  }, [fixedCosts]);

  useEffect(() => {
    localStorage.setItem('halehana_bills', JSON.stringify(bills));
  }, [bills]);

  useEffect(() => {
    localStorage.setItem('halehana_employees', JSON.stringify(employees));
  }, [employees]);

  useEffect(() => {
    localStorage.setItem('halehana_batch_logs', JSON.stringify(batchLogs));
  }, [batchLogs]);

  // Inventory Map for Fast Lookups
  const inventoryMap = useMemo(() => {
    const map: Record<string, Ingredient> = {};
    ingredients.forEach((ing) => {
      map[ing.id] = ing;
    });
    return map;
  }, [ingredients]);

  // Critical Alerts Calculation
  const criticalIngredients = useMemo(
    () => ingredients.filter((ing) => ing.stockGrams <= ing.minStockThresholdGrams),
    [ingredients]
  );

  const urgentBills = useMemo(
    () =>
      bills.filter(
        (b) =>
          b.type === 'PAGAR' && (b.status === 'Vence Hoje' || b.status === 'Atrasado')
      ),
    [bills]
  );

  const totalUnreadAlerts = criticalIngredients.length + urgentBills.length;

  // Handlers for ingredients
  const handleSaveIngredient = (saved: Ingredient) => {
    setIngredients((prev) => {
      const exists = prev.some((i) => i.id === saved.id);
      if (exists) {
        return prev.map((i) => (i.id === saved.id ? saved : i));
      }
      return [saved, ...prev];
    });

    // Also update any matching ingredient in active recipes
    setRecipes((prev) =>
      prev.map((rec) => ({
        ...rec,
        ingredients: rec.ingredients.map((rIng) =>
          rIng.ingredientId === saved.id
            ? { ...rIng, name: saved.name, costPerGram: saved.costPerGram }
            : rIng
        ),
      }))
    );
  };

  const handleDeleteIngredient = (id: string) => {
    setIngredients((prev) => prev.filter((i) => i.id !== id));
    setRecipes((prev) =>
      prev.map((rec) => ({
        ...rec,
        ingredients: rec.ingredients.filter((rIng) => rIng.ingredientId !== id),
      }))
    );
  };

  const handleQuickAddIngredient = (name: string, lotCost: number, weightGrams: number) => {
    const costPerGram = weightGrams > 0 ? lotCost / weightGrams : 0.05;
    const newIng: Ingredient = {
      id: 'ing-' + Date.now(),
      name: name.trim(),
      category: 'Pastas & Sabores',
      brandOrSupplier: 'Fornecedor Cadastrado',
      packageType: 'Lote Padrão',
      stockGrams: weightGrams,
      maxCapacityGrams: weightGrams * 2,
      lastBatchCost: lotCost,
      costPerGram,
      minStockThresholdGrams: Math.round(weightGrams * 0.25),
      pacFactor: 15,
      podFactor: 0.1,
      fatPercentage: 10,
      solidsPercentage: 40,
    };
    handleSaveIngredient(newIng);
  };

  // Handlers for recipes
  const handleUpdateRecipe = (updated: Recipe) => {
    setRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleDeleteRecipe = (recipeId: string) => {
    setRecipes((prev) => {
      const filtered = prev.filter((r) => r.id !== recipeId);
      if (activeRecipeId === recipeId && filtered.length > 0) {
        setActiveRecipeId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleSaveNewRecipe = (newRec: Recipe) => {
    setRecipes((prev) => [newRec, ...prev]);
    setActiveRecipeId(newRec.id);
    setCurrentTab('batches');
  };

  const handleDuplicateRecipe = (recipeId: string) => {
    const source = recipes.find((r) => r.id === recipeId);
    if (!source) return;

    const cloned: Recipe = {
      ...source,
      id: 'rec-' + Date.now(),
      name: `${source.name} (Cópia)`,
    };
    setRecipes((prev) => [...prev, cloned]);
    setActiveRecipeId(cloned.id);
  };

  // Handlers for batch logs
  const handleUpdateBatchLog = (logId: string, newRecipeName: string, newLotNumber?: string) => {
    setBatchLogs((prev) =>
      prev.map((b) =>
        b.id === logId
          ? {
              ...b,
              recipeName: newRecipeName.trim(),
              ...(newLotNumber ? { lotNumber: newLotNumber.trim() } : {}),
            }
          : b
      )
    );
  };

  const handleDeleteBatchLog = (logId: string) => {
    setBatchLogs((prev) => prev.filter((b) => b.id !== logId));
  };

  // Handlers for finance & bills
  const handleSaveBill = (savedBill: FinancialBill) => {
    setBills((prev) => {
      const exists = prev.some((b) => b.id === savedBill.id);
      if (exists) {
        return prev.map((b) => (b.id === savedBill.id ? savedBill : b));
      }
      return [savedBill, ...prev];
    });
  };

  const handleDeleteBill = (billId: string) => {
    setBills((prev) => prev.filter((b) => b.id !== billId));
  };

  const handleSaveTransaction = handleSaveBill;

  // Handlers for employees
  const handleSaveEmployee = (emp: Employee) => {
    setEmployees((prev) => {
      const exists = prev.some((e) => e.id === emp.id);
      if (exists) {
        return prev.map((e) => (e.id === emp.id ? emp : e));
      }
      return [...prev, emp];
    });

    // If the saved employee is currently logged in, update session
    if (currentUser && currentUser.id === emp.id) {
      const updatedAuth: AuthUser = {
        ...currentUser,
        name: emp.name,
        username: emp.username || currentUser.username,
        roleType: emp.roleType || currentUser.roleType,
        roleTitle: emp.role,
        avatarUrl: emp.avatarUrl,
      };
      setCurrentUser(updatedAuth);
      localStorage.setItem('halehana_auth_user', JSON.stringify(updatedAuth));
    }
  };

  const handleDeleteEmployee = (empId: string) => {
    setEmployees((prev) => prev.filter((e) => e.id !== empId));
    if (currentUser && currentUser.id === empId) {
      handleLogout();
    }
  };

  // Handlers for fixed costs (DRE)
  const handleSaveFixedCost = (cost: FixedCostItem) => {
    setFixedCosts((prev) => {
      const exists = prev.some((c) => c.id === cost.id);
      if (exists) {
        return prev.map((c) => (c.id === cost.id ? cost : c));
      }
      return [...prev, cost];
    });
  };

  const handleDeleteFixedCost = (costId: string) => {
    setFixedCosts((prev) => prev.filter((c) => c.id !== costId));
  };

  const handlePayBill = (billId: string) => {
    setBills((prev) =>
      prev.map((b) => {
        if (b.id === billId) {
          return {
            ...b,
            status: b.type === 'PAGAR' ? 'Pago' : 'Recebido',
            dueDateFormatted: b.type === 'PAGAR' ? 'Pago Hoje' : 'Recebido Hoje',
          };
        }
        return b;
      })
    );
  };

  const handleWhatsAppCharge = (bill: FinancialBill) => {
    const text = encodeURIComponent(
      `Olá! Aqui é da Hale Hana Gelateria. Passando para confirmar os detalhes do pagamento referente a ${bill.title} (${bill.description}) no valor de R$ ${bill.amount.toFixed(
        2
      )}. Chave Pix CNPJ: 45.892.120/0001-44. Obrigado!`
    );
    try {
      const url = `https://wa.me/?text=${text}`;
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // safe fallback
    }
  };

  // Restock trigger
  const handleOpenRestockModal = (ing: Ingredient) => {
    setEditingIngredient(ing);
    setIsAddIngredientOpen(true);
  };

  // Formats handlers
  const handleSaveFormat = (savedFormat: SalesFormat) => {
    setFormats((prev) => {
      const exists = prev.some((f) => f.id === savedFormat.id);
      if (exists) {
        return prev.map((f) => (f.id === savedFormat.id ? savedFormat : f));
      }
      return [...prev, savedFormat];
    });
  };

  const handleDeleteFormat = (formatId: string) => {
    setFormats((prev) => prev.filter((f) => f.id !== formatId));
  };

  // Add new format simulator
  const handleSimulateNewFormat = () => {
    const newFormat: SalesFormat = {
      id: 'format-' + Date.now(),
      name: 'Cascão Recheado Especial',
      description: 'Cone artesanal duplo com borda de brigadeiro de pistache',
      portionGrams: 160,
      gelatoCost: 2.21,
      packagingCost: 1.5,
      packagingName: 'Cascão + Borda',
      totalCost: 3.71,
      suggestedPrice: 22.0,
      currentPrice: 22.0,
      marginPercentage: 83.1,
      grossProfit: 18.29,
      icon: 'cake',
    };
    setFormats((prev) => [...prev, newFormat]);
  };

  // Enforce Login Gate
  if (!currentUser) {
    return <LoginView employees={employees} onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-[#FFF8F8] text-[#22191B] flex flex-col font-sans">
      <div className="mx-auto w-full max-w-7xl flex-1 flex flex-col">
        {/* Global Header */}
        <Header
          currentTab={currentTab}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          unreadAlertsCount={totalUnreadAlerts}
          onNavigateHome={() => setCurrentTab('catalog')}
          currentUser={currentUser}
          onLogout={handleLogout}
        />

        {/* Main Content Router */}
        <main className="px-3 sm:px-6 lg:px-8 pt-4 flex-1 pb-24">
          {currentTab === 'catalog' && (
            <CatalogView
              onNavigateToBatches={(recipeId) => {
                if (recipeId) setActiveRecipeId(recipeId);
                setCurrentTab('batches');
              }}
              onNavigateToInventory={() => setCurrentTab('inventory')}
              onNavigateToCosting={(subTabTarget) => {
                if (subTabTarget) setCostingSubTab(subTabTarget);
                setCurrentTab('costing');
              }}
              onOpenAddIngredient={() => {
                setEditingIngredient(null);
                setIsAddIngredientOpen(true);
              }}
              onOpenAddRecipe={() => setIsAddRecipeOpen(true)}
              onRestockIngredient={handleOpenRestockModal}
              ingredients={ingredients}
              recipes={recipes}
              onUpdateRecipe={handleUpdateRecipe}
              onDeleteRecipe={handleDeleteRecipe}
              batchLogs={batchLogs}
              onUpdateBatchLog={handleUpdateBatchLog}
              onDeleteBatchLog={handleDeleteBatchLog}
            />
          )}

          {currentTab === 'batches' && (
            <BatchesView
              recipes={recipes}
              activeRecipeId={activeRecipeId}
              onSelectRecipe={(id) => setActiveRecipeId(id)}
              onUpdateRecipe={handleUpdateRecipe}
              onDeleteRecipe={handleDeleteRecipe}
              onDuplicateRecipe={handleDuplicateRecipe}
              onOpenAddRecipe={() => setIsAddRecipeOpen(true)}
              inventoryMap={inventoryMap}
              ingredients={ingredients}
              onSaveAsNewRecipe={(newRec) => {
                setRecipes((prev) => [newRec, ...prev]);
                setActiveRecipeId(newRec.id);
              }}
            />
          )}

          {currentTab === 'inventory' && (
            <InventoryView
              ingredients={ingredients}
              onOpenAddIngredient={() => {
                setEditingIngredient(null);
                setIsAddIngredientOpen(true);
              }}
              onRestock={handleOpenRestockModal}
              onDeleteIngredient={handleDeleteIngredient}
              onQuickAddIngredient={handleQuickAddIngredient}
            />
          )}

          {currentTab === 'costing' && (
            <CostingView
              initialSubTab={costingSubTab}
              recipes={recipes}
              formats={formats}
              fixedCosts={fixedCosts}
              variableCosts={variableCosts}
              employees={employees}
              bills={bills}
              scenarios={scenarios}
              currentUser={currentUser}
              onOpenAddTransaction={(type) => {
                setTransactionType(type);
                setIsAddTransactionOpen(true);
              }}
              onOpenAddEmployee={() => setIsAddEmployeeOpen(true)}
              onOpenAddFixedCost={() => setIsAddFixedCostOpen(true)}
              onPayBill={handlePayBill}
              onWhatsAppCharge={handleWhatsAppCharge}
              onSimulateNewFormat={handleSimulateNewFormat}
              onSaveFormat={handleSaveFormat}
              onDeleteFormat={handleDeleteFormat}
              onSaveEmployee={handleSaveEmployee}
              onDeleteEmployee={handleDeleteEmployee}
              onSaveFixedCost={handleSaveFixedCost}
              onDeleteFixedCost={handleDeleteFixedCost}
              onSaveBill={handleSaveBill}
              onDeleteBill={handleDeleteBill}
            />
          )}
        </main>

        {/* Fixed Bottom Navigation */}
        <BottomNav activeTab={currentTab} onChangeTab={(tab) => setCurrentTab(tab)} />
      </div>

      {/* Global Modals */}
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        criticalIngredients={criticalIngredients}
        urgentBills={urgentBills}
        onRestock={handleOpenRestockModal}
        onPayBill={handlePayBill}
      />

      <AddIngredientModal
        isOpen={isAddIngredientOpen}
        onClose={() => {
          setIsAddIngredientOpen(false);
          setEditingIngredient(null);
        }}
        onSave={handleSaveIngredient}
        onDelete={handleDeleteIngredient}
        editingIngredient={editingIngredient}
      />

      <AddRecipeModal
        isOpen={isAddRecipeOpen}
        onClose={() => setIsAddRecipeOpen(false)}
        onSave={handleSaveNewRecipe}
        availableIngredients={ingredients}
      />

      <AddTransactionModal
        isOpen={isAddTransactionOpen}
        onClose={() => setIsAddTransactionOpen(false)}
        onSave={handleSaveTransaction}
        defaultType={transactionType}
      />

      <AddEmployeeModal
        isOpen={isAddEmployeeOpen}
        onClose={() => setIsAddEmployeeOpen(false)}
        onSave={(emp) => setEmployees((prev) => [...prev, emp])}
      />

      <AddFixedCostModal
        isOpen={isAddFixedCostOpen}
        onClose={() => setIsAddFixedCostOpen(false)}
        onSave={(cost) => setFixedCosts((prev) => [...prev, cost])}
      />
    </div>
  );
}
