import React, { useState } from 'react';
import { Recipe, Ingredient } from '../types';

interface AddRecipeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (recipe: Recipe) => void;
  availableIngredients: Ingredient[];
}

export const AddRecipeModal: React.FC<AddRecipeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  availableIngredients,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Linha Clássica Artesanal');
  const [tubLitres, setTubLitres] = useState('5');
  const [batchWeight, setBatchWeight] = useState('4500');
  const [targetPrice, setTargetPrice] = useState('16.00');
  const [maturationNotes, setMaturationNotes] = useState(
    'Pasteurizar calda a 85°C. Resfriar rapidamente a 4°C e maturar por 6 horas antes da batelada.'
  );
  const [considerStock, setConsiderStock] = useState(true);
  const [showInCatalog, setShowInCatalog] = useState(true);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    // Default basic formulation setup (exclude packaging supplies)
    const basicIngredients = availableIngredients
      .filter((ing) => ing.category !== 'Embalagens')
      .slice(0, 5)
      .map((ing, idx) => ({
        ingredientId: ing.id,
        name: ing.name,
        weightGrams: idx === 0 ? 2500 : idx === 1 ? 700 : idx === 2 ? 550 : 200,
        costPerGram: ing.costPerGram,
      }));

    const newRecipe: Recipe = {
      id: 'rec-' + Date.now(),
      name: name.trim(),
      category: category.trim(),
      targetBatchWeightGrams: parseFloat(batchWeight) || 4500,
      tubCapacityLitres: parseFloat(tubLitres) || 5,
      portionWeightGrams: 120,
      targetPortionPrice: parseFloat(targetPrice) || 16.0,
      targetTempCelsius: -13.5,
      realOverrunPercentage: 35.0,
      considerStock,
      showInCatalog,
      ingredients: basicIngredients,
      maturationInstructions: maturationNotes,
    };

    onSave(newRecipe);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-md max-h-[88vh] overflow-hidden flex flex-col shadow-2xl">
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F]">menu_book</span>
            <h3 className="font-bold text-[#22191B] text-base">Criar Nova Ficha de Receita</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244]"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 overflow-y-auto custom-scrollbar space-y-3 flex-1 min-h-0 text-xs overscroll-contain">
          <div>
            <label className="font-bold text-[#22191B] block mb-1">Nome do Sabor / Gelato *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex: Gelato de Avelã Piemonte, Caramelo Salgado"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Linha / Categoria</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Linha Clássica Artesanal"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Capacidade da Cuba / Batelada</label>
              <select
                value={tubLitres}
                onChange={(e) => {
                  const val = e.target.value;
                  setTubLitres(val);
                  if (val === '60') {
                    setBatchWeight('54000');
                  } else if (val === '10') {
                    setBatchWeight('9000');
                  } else if (val === '5') {
                    setBatchWeight('4500');
                  } else if (val === '2.5') {
                    setBatchWeight('2250');
                  }
                }}
                className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none font-medium"
              >
                <option value="60">Tina / Cuba 60L (Batelada 60 Litros • 54kg)</option>
                <option value="10">Cuba 10L (Produção Dobrada • 9kg)</option>
                <option value="5">Cuba 5L (Panetta Padrão • 4,5kg)</option>
                <option value="2.5">Cuba 2.5L (Meia Panetta • 2,25kg)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Peso da Batelada (g) *</label>
              <input
                type="number"
                required
                value={batchWeight}
                onChange={(e) => setBatchWeight(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>
            <div>
              <label className="font-bold text-[#22191B] block mb-1">Preço Sugerido (120g) R$</label>
              <input
                type="text"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                placeholder="16.00"
                className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Instruções de Maturação & Batelada</label>
            <textarea
              rows={3}
              value={maturationNotes}
              onChange={(e) => setMaturationNotes(e.target.value)}
              className="w-full p-2.5 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          {/* Configuração de Produção & Visibilidade: Flags Solicitadas */}
          <div className="p-3 bg-[#FFF0F2] rounded-xl border border-[#DAC1C2]/50 space-y-2.5">
            <span className="text-[11px] font-bold text-[#712532] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-sm">tune</span>
              Controle de Estoque e Destinação da Batelada
            </span>

            {/* Flag 1: Considerar no Estoque */}
            <label className="flex items-start gap-2.5 cursor-pointer select-none p-2 bg-white rounded-lg border border-[#DAC1C2]/40 hover:bg-[#FFF8F8] transition-colors">
              <input
                type="checkbox"
                checked={considerStock}
                onChange={(e) => setConsiderStock(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-[#98434F] focus:ring-[#98434F] accent-[#98434F] cursor-pointer"
              />
              <div className="flex-1 min-w-0">
                <span className="font-bold text-[#22191B] flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm text-[#006B5F]">inventory_2</span>
                  Considerar no estoque (dar baixa nos insumos)
                </span>
                <p className="text-[10px] text-[#544244] mt-0.5 leading-tight">
                  Ao produzir esta batelada, desconta automaticamente os insumos do almoxarifado/estoque para manter o saldo sempre atualizado.
                </p>
              </div>
            </label>

            {/* Flag 2: Mostrar no Catálogo */}
            <label className="flex items-start gap-2.5 cursor-pointer select-none p-2 bg-white rounded-lg border border-[#DAC1C2]/40 hover:bg-[#FFF8F8] transition-colors">
              <input
                type="checkbox"
                checked={showInCatalog}
                onChange={(e) => setShowInCatalog(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-[#98434F] focus:ring-[#98434F] accent-[#98434F] cursor-pointer"
              />
              <div className="flex-1 min-w-0">
                <span className="font-bold text-[#22191B] flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm text-[#98434F]">storefront</span>
                  Mostrar no catálogo de produtos
                </span>
                <p className="text-[10px] text-[#544244] mt-0.5 leading-tight">
                  Mantenha marcado para gelatos de venda. Desmarque para <strong>bases intermediárias</strong> (caldas-mãe usadas apenas para produzir outras bateladas).
                </p>
              </div>
            </label>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#DAC1C2]/30">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#98434F] text-white hover:brightness-110 text-xs font-bold shadow-xs active:scale-95"
            >
              Criar Receita
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
