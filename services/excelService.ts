import * as XLSX from 'xlsx';
import { TaxData } from '../types';

export const exportToExcel = (data: TaxData[]) => {
  const worksheetData = data.map(item => ({
    "Status Auditoria": item.statusAudit,
    "CNPJ": item.cnpj,
    "Razão Social": item.razaoSocial,
    "Período": item.periodo,
    "Atividade": item.atividade,
    "Receita (Resumo)": item.receitaResumo,
    "Receita (Detalhe)": item.receitaDetalheTotal,
    "Divergência Receita": item.receitaResumo - item.receitaDetalheTotal,
    "DAS (Resumo)": item.dasResumo,
    "DAS (Detalhe)": item.dasDetalheTotal,
    "Divergência DAS": item.dasResumo - item.dasDetalheTotal,
    "RPA Interno": item.receitaDetalheInt,
    "RPA Externo": item.receitaDetalheExt,
    "RBT12": item.rbt12,
    "CPP": item.cpp,
    "ICMS": item.icms,
    "ISS": item.iss
  }));

  const worksheet = XLSX.utils.json_to_sheet(worksheetData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Auditoria PGDAS");
  
  // Generate filename with date
  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(workbook, `Auditoria_PGDAS_${dateStr}.xlsx`);
};