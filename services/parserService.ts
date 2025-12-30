import * as pdfjsLib from 'pdfjs-dist';
import { TaxData } from '../types';

// Helper to normalize Brazilian currency strings "1.234,56" -> 1234.56
const normalizeValue = (valStr: string | undefined): number => {
  if (!valStr) return 0.0;
  try {
    // Remove dots (thousand separators) and replace comma with dot
    const cleaned = valStr.replace(/\./g, '').replace(',', '.');
    const floatVal = parseFloat(cleaned);
    return isNaN(floatVal) ? 0.0 : floatVal;
  } catch {
    return 0.0;
  }
};

const currencyRegex = /\d{1,3}(?:\.\d{3})*,\d{2}/g;

const normalizeText = (input: string): string => {
  return input
    .replace(/\u00a0/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\S\r\n]+/g, ' ')
    .toLowerCase();
};

const extractCurrencyValues = (input: string): string[] => {
  return input.match(currencyRegex) ?? [];
};

const extractFromText = (text: string, fileName: string): TaxData => {
  const data: TaxData = {
    fileName,
    cnpj: 'N/D',
    razaoSocial: 'N/D',
    periodo: 'N/D',
    receitaResumo: 0,
    dasResumo: 0,
    receitaDetalheTotal: 0,
    receitaDetalheInt: 0,
    receitaDetalheExt: 0,
    rbt12: 0,
    dasDetalheTotal: 0,
    cpp: 0,
    icms: 0,
    iss: 0,
    atividade: 'N/D',
    statusAudit: 'PENDING',
    rawText: text
  };

  try {
    const normalizedText = normalizeText(text);

    // 1. Identification
    const cnpjMatch = text.match(/CNPJ\s+Matriz:\s*([\d\.\/-]+)/i);
    if (cnpjMatch) data.cnpj = cnpjMatch[1];

    const nameMatch = text.match(/Nome\s+empresarial:\s*(.+?)(?:\n|$)/i);
    if (nameMatch) data.razaoSocial = nameMatch[1].trim();

    const periodoMatch = normalizedText.match(/periodo\s+de\s+apuracao:\s*([\d\/]+(?:\s*a\s*[\d\/]+)?)/i);
    if (periodoMatch) data.periodo = periodoMatch[1];

    // 2. Summary Section (2.6)
    // Looking for the block between "2.6) Resumo" and "2.7)"
    const resumoBlockMatch = normalizedText.match(/2\.6\)\s+resumo\s+da\s+declaracao([\s\S]*?)2\.7\)/);
    if (resumoBlockMatch) {
      const resumoText = resumoBlockMatch[1];
      // Find all currency-like patterns
      const values = extractCurrencyValues(resumoText);
      if (values && values.length >= 2) {
        // Typically: [Principal Revenue, ..., Total DAS]
        data.receitaResumo = normalizeValue(values[0]);
        data.dasResumo = normalizeValue(values[values.length - 1]);
      } else if (values && values.length === 1) {
        data.receitaResumo = normalizeValue(values[0]);
      }
    }

    // 3. Detailed Revenue (2.1)
    // OCR Model: "Receita Bruta do PA (RPA) - Competencia"
    // Regex allows for optional " - " or just space between (RPA) and Competencia
    // We search for 3 distinct values following this header: Internal, External, Total
    const rpaRegex = /receita\s+bruta\s+do\s+pa\s*\(rpa\)\s*(?:-\s*)?competencia[\s\S]*?(\d{1,3}(?:\.\d{3})*,\d{2})[\s\S]*?(\d{1,3}(?:\.\d{3})*,\d{2})[\s\S]*?(\d{1,3}(?:\.\d{3})*,\d{2})/;
    const rpaMatch = normalizedText.match(rpaRegex);
    if (rpaMatch) {
      data.receitaDetalheInt = normalizeValue(rpaMatch[1]); // Interno
      data.receitaDetalheExt = normalizeValue(rpaMatch[2]); // Externo
      data.receitaDetalheTotal = normalizeValue(rpaMatch[3]); // Total
    }

    // RBT12
    const rbt12RowMatch = normalizedText.match(/rbt12\)?[\s\S]*?(\d{1,3}(?:\.\d{3})*,\d{2})\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s+(\d{1,3}(?:\.\d{3})*,\d{2})/);
    if (rbt12RowMatch) {
      data.rbt12 = normalizeValue(rbt12RowMatch[3]);
    } else {
      const rbt12Fallback = normalizedText.match(/receita\s+bruta\s+acumulada\s+nos\s+doze\s+meses\s+anteriores[\s\S]*?(\d{1,3}(?:\.\d{3})*,\d{2})/);
      if (rbt12Fallback) {
        const lineValues = extractCurrencyValues(rbt12Fallback[0]);
        if (lineValues.length > 0) {
          data.rbt12 = normalizeValue(lineValues[lineValues.length - 1]);
        }
      }
    }

    // 4. Activity
    // OCR Model: "Valor do Debito por Tributo para a Atividade (R$): Prestacao de Servicos..."
    const activityMatch = normalizedText.match(/valor\s+do\s+debito\s+por\s+tributo\s+para\s+a\s+atividade\s*\(r\$\):\s*([^\n]+)/);
    if (activityMatch) {
      data.atividade = activityMatch[1].replace(/\s+/g, ' ').trim();
    } else if (normalizedText.includes('nenhuma atividade selecionada')) {
      data.atividade = 'Sem Movimento';
    }

    // 5. Detailed Taxes (Target: "Total do Debito Exigivel (R$)")
    // Use section 2.8, then the "Total do Debito Exigivel (R$)" row inside it.
    const totalSectionMatch = normalizedText.match(/2\.8\)\s+total\s+geral\s+da\s+empresa([\s\S]*?)(?:numero\s+da\s+declaracao|autenticacao|2\.\d\)|$)/);
    if (totalSectionMatch) {
      const totalSection = totalSectionMatch[1];
      const exigivelMatch = totalSection.match(/total\s+do\s+debito\s+exigivel\s*\(r\$\)([\s\S]*?)(?:total\s+do\s+debito|$)/);
      const tableContent = exigivelMatch ? exigivelMatch[1] : totalSection;
      const allValues = extractCurrencyValues(tableContent);

      if (allValues.length >= 9) {
        const row = allValues.slice(0, 9);
        data.cpp = normalizeValue(row[4]);
        data.icms = normalizeValue(row[5]);
        data.iss = normalizeValue(row[7]);
        data.dasDetalheTotal = normalizeValue(row[8]);
      }
    }

    // 6. Audit Logic
    const diffReceita = Math.abs(data.receitaResumo - data.receitaDetalheTotal);
    const diffDas = Math.abs(data.dasResumo - data.dasDetalheTotal);
    
    // Margin of error 0.05 for rounding
    if (diffReceita < 0.05 && diffDas < 0.05) {
      data.statusAudit = 'OK';
    } else {
      data.statusAudit = 'DIVERGENCIA';
    }

    // Special case for empty/no movement
    if (data.receitaResumo === 0 && data.dasResumo === 0 && (data.atividade === 'Sem Movimento' || data.atividade === 'N/D')) {
        // If data is all zero, it might be valid "Sem Movimento" even if text didn't catch it explicitly
        if (data.receitaDetalheTotal === 0 && data.dasDetalheTotal === 0) {
             data.statusAudit = 'OK';
             if (data.atividade === 'N/D') data.atividade = 'Sem Movimento (Provavel)';
        }
    }

  } catch (e) {
    console.error("Error parsing PDF", e);
    data.statusAudit = 'ERRO';
    data.razaoSocial = `ERRO DE LEITURA: ${fileName}`;
  }

  return data;
};

// Handle potential ESM default export mismatch for pdfjs-dist
const pdfjs = (pdfjsLib as any).default || pdfjsLib;

export const parsePdfData = async (data: ArrayBuffer | Uint8Array, fileName: string): Promise<TaxData> => {
  const pdfData = data instanceof Uint8Array ? data : new Uint8Array(data);
  const loadingTask = pdfjs.getDocument({
    data: pdfData,
    standardFontDataUrl: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/standard_fonts/`,
    disableWorker: typeof window === 'undefined'
  });

  const pdf = await loadingTask.promise;
  let fullText = '';

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: any) => item.str + (item.hasEOL ? '\n' : ' '))
      .join('');
    fullText += pageText + '\n';
  }

  return extractFromText(fullText, fileName);
};

export const parsePdfFile = async (file: File): Promise<TaxData> => {
  const arrayBuffer = await file.arrayBuffer();
  return parsePdfData(arrayBuffer, file.name);
};
