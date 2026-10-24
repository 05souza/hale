import React, { useState } from 'react';
import { Employee } from '../types';
import { formatBRL } from '../utils/gelatoMath';

interface PayslipModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: Employee | null;
}

export const PayslipModal: React.FC<PayslipModalProps> = ({
  isOpen,
  onClose,
  employee,
}) => {
  const [competenceMonth, setCompetenceMonth] = useState('Outubro / 2026');
  const [copiedToast, setCopiedToast] = useState(false);

  if (!isOpen || !employee) return null;

  // Calculate detailed Brazilian CLT payroll components based on base salary
  // employee.baseSalaryWithTaxes represents total employer cost (~1.3x to 1.4x CLT salary or gross)
  // Let's compute realistic Gross Base Salary and legal deductions:
  const totalCost = employee.baseSalaryWithTaxes;
  
  // Approximate gross salary (Salário Bruto Contratual):
  // Typically, baseSalaryWithTaxes includes INSS Patronal, FGTS (8%), provision 13º/férias.
  // Gross salary is roughly ~75% of total cost or base salary:
  const isProductionRole =
    employee.role.toLowerCase().includes('produção') ||
    employee.role.toLowerCase().includes('gelatiere') ||
    employee.role.toLowerCase().includes('cozinha');

  const grossSalary = Math.round((totalCost * 0.72) * 100) / 100;
  
  // Insalubridade for cold room / production (20% of minimum wage ~ R$ 1412 * 0.20 = R$ 282.40)
  const additionalHazard = isProductionRole ? 282.40 : 0.0;
  
  // DSR or overtime / assiduidade
  const bonusAssiduidade = 120.0;

  const totalProventos = grossSalary + additionalHazard + bonusAssiduidade;

  // Progressive INSS calculation (tabela 2024/2026 approx)
  let inssPercent = 0.075;
  if (totalProventos > 4000) inssPercent = 0.14;
  else if (totalProventos > 2666) inssPercent = 0.12;
  else if (totalProventos > 1412) inssPercent = 0.09;
  
  const inssDeduction = Math.round(totalProventos * inssPercent * 100) / 100;

  // IRRF calculation
  const irrfBase = totalProventos - inssDeduction;
  let irrfDeduction = 0;
  if (irrfBase > 2826.65) {
    irrfDeduction = Math.round((irrfBase * 0.075 - 158.4) * 100) / 100;
  }
  if (irrfDeduction < 0) irrfDeduction = 0;

  // Vale Transporte discount (up to 6% of gross base salary)
  const vtDeduction = Math.round(grossSalary * 0.06 * 100) / 100;

  // Coparticipação Alimentação / Cesta
  const vrDeduction = 45.0;

  const totalDescontos = inssDeduction + irrfDeduction + vtDeduction + vrDeduction;
  const netSalary = Math.max(0, totalProventos - totalDescontos);

  // FGTS (8% paid by employer, informational)
  const fgtsAmount = Math.round(totalProventos * 0.08 * 100) / 100;

  const handlePrint = () => {
    window.print();
  };

  const handleCopyWhatsApp = () => {
    const text = `📋 *HALE HANA GELATERIA - DEMONSTRATIVO DE PAGAMENTO*
👤 *Colaborador:* ${employee.name} (${employee.role})
📅 *Competência:* ${competenceMonth}
💼 *Turno:* ${employee.shift}
----------------------------------------
💰 *Total Vencimentos (Bruto):* ${formatBRL(totalProventos)}
  • Salário Base: ${formatBRL(grossSalary)}
  ${additionalHazard > 0 ? `• Adic. Insalubridade (Câmara Fria): ${formatBRL(additionalHazard)}\n` : ''}  • Gratificação Assiduidade: ${formatBRL(bonusAssiduidade)}
🔻 *Total Descontos:* -${formatBRL(totalDescontos)}
  • INSS Oficial: -${formatBRL(inssDeduction)}
  ${irrfDeduction > 0 ? `• IRRF Retido: -${formatBRL(irrfDeduction)}\n` : ''}  • Vale Transporte (6%): -${formatBRL(vtDeduction)}
  • Coparticipação Benefícios: -${formatBRL(vrDeduction)}
----------------------------------------
💵 *VALOR LÍQUIDO A RECEBER:* ${formatBRL(netSalary)}
🏦 *FGTS do Mês (Depósito pela Empresa):* ${formatBRL(fgtsAmount)}
Status: Quitado e Creditado na conta bancária.`;

    navigator.clipboard.writeText(text).then(() => {
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 3000);
    });
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static">
      <div className="bg-white border border-[#DAC1C2]/60 rounded-2xl w-full max-w-2xl overflow-hidden flex flex-col shadow-2xl my-auto animate-in fade-in zoom-in-95 print:shadow-none print:border-none print:w-full print:max-w-none">
        
        {/* Screen Header (Hidden on print) */}
        <div className="p-4 border-b border-[#DAC1C2]/30 flex items-center justify-between bg-[#FFF0F2] print:hidden">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#98434F] text-xl">description</span>
            <div>
              <h3 className="font-bold text-[#22191B] text-base leading-tight">
                Demonstrativo de Pagamento (Holerite)
              </h3>
              <p className="text-[11px] text-[#544244]">
                Recibo oficial de vencimentos e encargos trabalhistas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#DAC1C2]/30 text-[#544244] transition-colors"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Toolbar Controls (Hidden on print) */}
        <div className="px-4 py-2.5 bg-[#FFF8F8] border-b border-[#DAC1C2]/20 flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#544244]">Mês de Referência:</span>
            <select
              value={competenceMonth}
              onChange={(e) => setCompetenceMonth(e.target.value)}
              className="px-2.5 py-1 bg-white border border-[#DAC1C2]/60 rounded-lg text-xs font-semibold text-[#22191B] outline-none"
            >
              <option value="Outubro / 2026">Outubro / 2026 (Atual)</option>
              <option value="Setembro / 2026">Setembro / 2026</option>
              <option value="Agosto / 2026">Agosto / 2026</option>
              <option value="Julho / 2026">Julho / 2026</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="px-3 py-1.5 rounded-lg border border-[#DAC1C2]/60 bg-white hover:bg-[#FBEAEC] text-[#544244] font-bold text-xs transition-all flex items-center gap-1 active:scale-95"
              title="Copiar texto formatado para enviar no WhatsApp"
            >
              <span className="material-symbols-outlined text-sm text-[#006B5F]">chat</span>
              <span>{copiedToast ? 'Copiado!' : 'Copiar WhatsApp'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg bg-[#98434F] text-white hover:brightness-110 font-bold text-xs transition-all flex items-center gap-1 active:scale-95 shadow-2xs"
              title="Imprimir ou Salvar PDF"
            >
              <span className="material-symbols-outlined text-sm">print</span>
              <span>Imprimir / PDF</span>
            </button>
          </div>
        </div>

        {/* PRINTABLE DOCUMENT BODY */}
        <div className="p-4 sm:p-6 space-y-4 text-xs text-[#22191B] font-sans bg-white overflow-y-auto max-h-[75vh] print:max-h-none print:p-2">
          
          {/* Company & Document Header */}
          <div className="border border-gray-300 rounded-lg p-3 bg-gray-50/50 flex flex-col sm:flex-row justify-between gap-3 items-start sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm tracking-wide text-[#98434F]">
                  HALE HANA GELATERIA ARTESANAL LTDA
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#62FAE3]/20 text-[#006B5F]">
                  Matriz
                </span>
              </div>
              <p className="text-[11px] text-gray-600 mt-0.5">
                CNPJ: 48.912.345/0001-89 • Caxias do Sul - RS • Galeria Central
              </p>
            </div>

            <div className="text-left sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-gray-200">
              <span className="font-bold text-xs block uppercase tracking-wider text-gray-700">
                Recibo de Pagamento de Salário
              </span>
              <span className="font-mono font-bold text-sm text-[#98434F]">
                Competência: {competenceMonth}
              </span>
            </div>
          </div>

          {/* Employee Identification Card */}
          <div className="border border-gray-300 rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white">
            <div>
              <span className="text-[10px] text-gray-500 block uppercase font-bold">Matrícula</span>
              <span className="font-mono font-semibold text-xs">{employee.id}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-500 block uppercase font-bold">Nome do Colaborador</span>
              <span className="font-bold text-xs text-[#22191B]">{employee.name}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-500 block uppercase font-bold">Cargo / Função</span>
              <span className="font-medium text-xs">{employee.role}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-500 block uppercase font-bold">Data Admissão</span>
              <span className="font-mono text-xs">{employee.hireDate}</span>
            </div>
            <div className="col-span-2">
              <span className="text-[10px] text-gray-500 block uppercase font-bold">Escala / Turno</span>
              <span className="text-xs">{employee.shift}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-500 block uppercase font-bold">Situação</span>
              <span className="text-xs font-bold text-[#006B5F]">● {employee.status}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-500 block uppercase font-bold">Banco / Pagamento</span>
              <span className="text-xs text-gray-700">Pix / Conta Salário</span>
            </div>
          </div>

          {/* Items Table: Proventos & Descontos */}
          <div className="border border-gray-300 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-100 border-b border-gray-300 text-[11px] text-gray-700 font-bold uppercase">
                <tr>
                  <th className="py-2 px-3 w-14">Cód.</th>
                  <th className="py-2 px-3">Descrição da Rubrica</th>
                  <th className="py-2 px-3 text-center w-20">Ref.</th>
                  <th className="py-2 px-3 text-right w-28">Vencimentos</th>
                  <th className="py-2 px-3 text-right w-28">Descontos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {/* 001 Salário Base */}
                <tr>
                  <td className="py-2 px-3 font-mono text-gray-500">001</td>
                  <td className="py-2 px-3 font-medium">Salário Base Mensal</td>
                  <td className="py-2 px-3 text-center text-gray-600">30d</td>
                  <td className="py-2 px-3 text-right font-mono font-semibold text-gray-900">
                    {formatBRL(grossSalary)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-gray-400">-</td>
                </tr>

                {/* 014 Adicional de Insalubridade se Produção */}
                {additionalHazard > 0 && (
                  <tr>
                    <td className="py-2 px-3 font-mono text-gray-500">014</td>
                    <td className="py-2 px-3 font-medium">
                      Adicional Insalubridade (Câmara Fria & Produtora)
                    </td>
                    <td className="py-2 px-3 text-center text-gray-600">20%</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-gray-900">
                      {formatBRL(additionalHazard)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-gray-400">-</td>
                  </tr>
                )}

                {/* 022 Gratificação Assiduidade */}
                <tr>
                  <td className="py-2 px-3 font-mono text-gray-500">022</td>
                  <td className="py-2 px-3 font-medium">Prêmio Assiduidade & Qualidade Hale Hana</td>
                  <td className="py-2 px-3 text-center text-gray-600">100%</td>
                  <td className="py-2 px-3 text-right font-mono font-semibold text-gray-900">
                    {formatBRL(bonusAssiduidade)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-gray-400">-</td>
                </tr>

                {/* 901 INSS */}
                <tr>
                  <td className="py-2 px-3 font-mono text-gray-500">901</td>
                  <td className="py-2 px-3 font-medium">INSS - Previdência Social</td>
                  <td className="py-2 px-3 text-center text-gray-600">{(inssPercent * 100).toFixed(1)}%</td>
                  <td className="py-2 px-3 text-right font-mono text-gray-400">-</td>
                  <td className="py-2 px-3 text-right font-mono font-semibold text-[#BA1A1A]">
                    {formatBRL(inssDeduction)}
                  </td>
                </tr>

                {/* 905 IRRF se aplicável */}
                {irrfDeduction > 0 && (
                  <tr>
                    <td className="py-2 px-3 font-mono text-gray-500">905</td>
                    <td className="py-2 px-3 font-medium">IRRF s/ Salário</td>
                    <td className="py-2 px-3 text-center text-gray-600">7.5%</td>
                    <td className="py-2 px-3 text-right font-mono text-gray-400">-</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-[#BA1A1A]">
                      {formatBRL(irrfDeduction)}
                    </td>
                  </tr>
                )}

                {/* 915 Vale Transporte */}
                <tr>
                  <td className="py-2 px-3 font-mono text-gray-500">915</td>
                  <td className="py-2 px-3 font-medium">Desconto Vale Transporte (CLT 6%)</td>
                  <td className="py-2 px-3 text-center text-gray-600">6.0%</td>
                  <td className="py-2 px-3 text-right font-mono text-gray-400">-</td>
                  <td className="py-2 px-3 text-right font-mono font-semibold text-[#BA1A1A]">
                    {formatBRL(vtDeduction)}
                  </td>
                </tr>

                {/* 920 Coparticipação Benefícios */}
                <tr>
                  <td className="py-2 px-3 font-mono text-gray-500">920</td>
                  <td className="py-2 px-3 font-medium">Coparticipação Cesta / Refeição</td>
                  <td className="py-2 px-3 text-center text-gray-600">Fixo</td>
                  <td className="py-2 px-3 text-right font-mono text-gray-400">-</td>
                  <td className="py-2 px-3 text-right font-mono font-semibold text-[#BA1A1A]">
                    {formatBRL(vrDeduction)}
                  </td>
                </tr>
              </tbody>

              {/* Subtotais */}
              <tfoot className="bg-gray-50 border-t border-gray-300 font-bold">
                <tr>
                  <td colSpan={3} className="py-2 px-3 text-right uppercase text-[11px] text-gray-600">
                    Totais:
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-gray-900">
                    {formatBRL(totalProventos)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[#BA1A1A]">
                    {formatBRL(totalDescontos)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* VALOR LÍQUIDO A RECEBER HIGHLIGHT */}
          <div className="bg-[#FFF0F2] border-2 border-[#98434F]/40 rounded-xl p-3.5 flex items-center justify-between">
            <div>
              <span className="text-[11px] text-[#712532] font-extrabold uppercase tracking-wider block">
                Valor Líquido Creditado ao Funcionário
              </span>
              <span className="text-[10px] text-[#544244]">
                Creditado até o 5º dia útil do mês subsequente
              </span>
            </div>
            <div className="text-right">
              <span className="text-xl sm:text-2xl font-bold font-mono text-[#98434F]">
                {formatBRL(netSalary)}
              </span>
            </div>
          </div>

          {/* Fiscal & Employer Bases Footer */}
          <div className="border border-gray-300 rounded-lg p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 bg-gray-50 text-[10px]">
            <div>
              <span className="text-gray-500 uppercase block font-semibold">Salário Base</span>
              <span className="font-mono font-bold">{formatBRL(grossSalary)}</span>
            </div>
            <div>
              <span className="text-gray-500 uppercase block font-semibold">Base Cálc. INSS</span>
              <span className="font-mono font-bold">{formatBRL(totalProventos)}</span>
            </div>
            <div>
              <span className="text-gray-500 uppercase block font-semibold">Base Cálc. FGTS</span>
              <span className="font-mono font-bold">{formatBRL(totalProventos)}</span>
            </div>
            <div>
              <span className="text-gray-500 uppercase block font-semibold">FGTS do Mês (8%)</span>
              <span className="font-mono font-bold text-[#006B5F]">{formatBRL(fgtsAmount)}</span>
            </div>
          </div>

          {/* Signature Acknowledgement Section */}
          <div className="pt-4 border-t border-gray-300 flex flex-col sm:flex-row justify-between items-center gap-6 text-[10px] text-gray-600">
            <div className="w-full sm:w-1/2 space-y-1">
              <p>
                DECLARO TER RECEBIDO A IMPORTÂNCIA LÍQUIDA DISCRIMINADA NESTE RECIBO,
                CORRESPONDENTE AO PAGAMENTO DE MEUS SERVIÇOS PRESTADOS.
              </p>
              <p className="font-mono text-gray-400">Emissão: {new Date().toLocaleDateString('pt-BR')}</p>
            </div>

            <div className="w-full sm:w-1/2 flex flex-col items-center">
              <div className="w-full border-b border-gray-400 h-8"></div>
              <span className="mt-1 font-bold text-gray-800">{employee.name}</span>
              <span className="text-[9px] text-gray-500">Assinatura do Colaborador</span>
            </div>
          </div>
        </div>

        {/* Modal Actions Footer (Hidden on print) */}
        <div className="p-3.5 bg-[#FFF0F2] border-t border-[#DAC1C2]/30 flex items-center justify-between print:hidden">
          <span className="text-[11px] text-[#544244]">
            Hale Hana Gelateria • Departamento Pessoal & Folha
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[#DAC1C2]/60 text-xs font-bold text-[#544244] hover:bg-[#FBEAEC]"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-2 rounded-full bg-[#98434F] text-white text-xs font-bold shadow-xs hover:brightness-110 active:scale-95 flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-xs">print</span>
              <span>Imprimir Holerite</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
