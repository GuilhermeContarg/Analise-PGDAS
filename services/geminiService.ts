import { GoogleGenAI } from "@google/genai";
import { TaxData } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeDiscrepancy = async (record: TaxData): Promise<string> => {
  try {
    const model = 'gemini-3-flash-preview';
    
    const prompt = `
      Você é um auditor fiscal experiente especializado em Simples Nacional.
      Analise o texto extraído de um relatório PGDAS-D e explique por que houve divergência entre os valores do Resumo e do Detalhamento, ou encontre os valores corretos que o sistema automático falhou em ler.

      Dados Lidos Automaticamente:
      - CNPJ: ${record.cnpj}
      - Período: ${record.periodo}
      - Receita Resumo (Seção 2.6): ${record.receitaResumo}
      - Receita Detalhada (Seção 2.1): ${record.receitaDetalheTotal}
      - DAS Resumo (Seção 2.6): ${record.dasResumo}
      - DAS Detalhado (Seção 2.8): ${record.dasDetalheTotal}

      Texto Completo do PDF (OCR/Extração):
      """
      ${record.rawText}
      """

      Tarefa:
      1. Verifique o valor real da Receita Bruta Total no texto.
      2. Verifique o valor real do DAS a Pagar no texto.
      3. Explique sucintamente a causa da divergência (ex: Juros/Multa incluídos no resumo mas não no detalhe principal, erro de leitura de OCR, ou valores zerados).
      4. Retorne sua resposta em formato JSON estrito: { "receitaCorreta": number, "dasCorreto": number, "analise": "string curta" }
    `;

    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    return response.text;

  } catch (error) {
    console.error("Gemini Analysis Failed", error);
    return JSON.stringify({ error: "Falha na análise de IA. Verifique sua chave de API." });
  }
};