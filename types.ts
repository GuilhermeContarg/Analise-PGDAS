export interface TaxData {
  fileName: string;
  cnpj: string;
  razaoSocial: string;
  periodo: string;
  receitaResumo: number;
  dasResumo: number;
  receitaDetalheTotal: number;
  receitaDetalheInt: number;
  receitaDetalheExt: number;
  rbt12: number;
  dasDetalheTotal: number;
  cpp: number;
  icms: number;
  iss: number;
  atividade: string;
  statusAudit: 'OK' | 'DIVERGENCIA' | 'ERRO' | 'PENDING';
  rawText?: string; // Stored for AI analysis if needed
}

export enum ParseStatus {
  IDLE = 'IDLE',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface ProcessingStats {
  total: number;
  processed: number;
  ok: number;
  divergences: number;
}