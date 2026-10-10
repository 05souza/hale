import React, { useState } from 'react';
import { Employee, FixedCostItem } from '../types';

interface AddEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (employee: Employee) => void;
}

export const AddEmployeeModal: React.FC<AddEmployeeModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Gelatiere (Produção)');
  const [shift, setShift] = useState('Turno Manhã (07h - 15h)');
  const [salary, setSalary] = useState('2800.00');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newEmp: Employee = {
      id: 'emp-' + Date.now(),
      name: name.trim(),
      role: role.trim(),
      shift: shift.trim(),
      hireDate: new Date().toLocaleDateString('pt-BR'),
      baseSalaryWithTaxes: parseFloat(salary.replace(',', '.')) || 2500,
      avatarUrl:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuAZ31A_OmSEVJZmkO-xoKVumzPwuYXIIEaDqq8NrhXPDSojV-DTOAALbc96d6JKA47eyyrOZtZN59xnuEpLq67OKE67upiO6PnqZTEQFuPLxRgs3J3QPaLGc3a_-V7IbMLzC3FVpbRp8pjVZQTSfksBb5rexvxlfXJmQ0Udu00Lhq0DXklzYbG-QQvxWBNZc8SAcbCFvkdVbY02rPmJOYIquzfJMTA75Dr0y9YhqIywiRbztvKLm8kQ',
      status: 'Ativo',
    };

    onSave(newEmp);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl">
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F]">person_add</span>
            <h3 className="font-bold text-[#22191B] text-base">Cadastrar Colaborador</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244]"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          <div>
            <label className="font-bold text-[#22191B] block mb-1">Nome Completo *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex: Juliana Prado"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Cargo / Função</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            >
              <option value="Maestro Gelatiere (Produção)">Maestro Gelatiere (Produção)</option>
              <option value="Gelatiere (Produção)">Gelatiere (Produção)</option>
              <option value="Atendimento & Balcão">Atendimento & Balcão</option>
              <option value="Atendente & Barista">Atendente & Barista</option>
              <option value="Gerente de Loja">Gerente de Loja</option>
            </select>
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Turno de Trabalho</label>
            <input
              type="text"
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              placeholder="ex: Turno Manhã (07h - 15h)"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Salário Base + Encargos (R$) *</label>
            <input
              type="text"
              required
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              placeholder="2800.00"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
            />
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
              className="px-5 py-2 rounded-full bg-[#98434F] text-white text-xs font-bold shadow-xs active:scale-95"
            >
              Cadastrar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface AddFixedCostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (cost: FixedCostItem) => void;
}

export const AddFixedCostModal: React.FC<AddFixedCostModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Utilidades');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('800.00');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newCost: FixedCostItem = {
      id: 'fix-' + Date.now(),
      name: name.trim(),
      category: category.trim(),
      description: description.trim() || 'Despesa fixa mensal',
      amount: parseFloat(amount.replace(',', '.')) || 0,
      dueDate: '10/' + new Date().toLocaleDateString('pt-BR').slice(3),
      status: 'A Pagar',
      icon: 'receipt_long',
    };

    onSave(newCost);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-[#FFF8F8] border border-[#DAC1C2]/40 rounded-2xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl">
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2]">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F]">add_card</span>
            <h3 className="font-bold text-[#22191B] text-base">Adicionar Custo Fixo</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244]"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          <div>
            <label className="font-bold text-[#22191B] block mb-1">Nome da Despesa *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex: Internet Dedicada, Limpeza Pós-Produção"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Categoria</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 px-2 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            >
              <option value="Utilidades">Utilidades (Energia, Água, Gás)</option>
              <option value="Espaço Físico">Espaço Físico (Aluguel, Condomínio)</option>
              <option value="Tecnologia">Tecnologia (PDV, Softwares)</option>
              <option value="Comercial">Comercial (Marketing, Anúncios)</option>
              <option value="Serviços">Serviços (Contabilidade, Manutenção)</option>
            </select>
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Descrição</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ex: Fibra ótica 500MB + backup 4G"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] focus:ring-1 focus:ring-[#98434F] outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-[#22191B] block mb-1">Valor Mensal (R$) *</label>
            <input
              type="text"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="450.00"
              className="w-full h-10 px-3 bg-white border border-[#DAC1C2]/50 rounded-lg text-[#22191B] font-mono focus:ring-1 focus:ring-[#98434F] outline-none"
            />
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
              className="px-5 py-2 rounded-full bg-[#98434F] text-white text-xs font-bold shadow-xs active:scale-95"
            >
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
