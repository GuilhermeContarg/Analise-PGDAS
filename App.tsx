import React, { useState, useRef, useMemo } from 'react';
import { TaxData, ParseStatus, ProcessingStats } from './types';
import { parsePdfFile } from './services/parserService';
import { exportToExcel } from './services/excelService';
import { analyzeDiscrepancy } from './services/geminiService';
import { StatsCard } from './components/StatsCard';
import { GeminiModal } from './components/GeminiModal';

type FilterStatus = 'ALL' | 'OK' | 'DIVERGENCIA' | 'ERRO';

const App: React.FC = () => {
  const [records, setRecords] = useState<TaxData[]>([]);
  const [status, setStatus] = useState<ParseStatus>(ParseStatus.IDLE);
  const [progress, setProgress] = useState(0);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('ALL');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Gemini State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);

  const stats: ProcessingStats = useMemo(() => {
    return {
      total: records.length,
      processed: records.length, // All in memory are processed
      ok: records.filter(r => r.statusAudit === 'OK').length,
      divergences: records.filter(r => r.statusAudit !== 'OK' && r.statusAudit !== 'PENDING').length
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    if (filterStatus === 'ALL') return records;
    if (filterStatus === 'ERRO') return records.filter(r => r.statusAudit === 'ERRO');
    if (filterStatus === 'OK') return records.filter(r => r.statusAudit === 'OK');
    return records.filter(r => r.statusAudit === 'DIVERGENCIA');
  }, [records, filterStatus]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || event.target.files.length === 0) return;

    const files: File[] = Array.from(event.target.files);
    setStatus(ParseStatus.PROCESSING);
    setRecords([]); // Clear previous
    setProgress(0);

    const newRecords: TaxData[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      // Only process PDFs
      if (file.type === 'application/pdf') {
        const record = await parsePdfFile(file);
        newRecords.push(record);
        // Update incrementally for visual feedback
        setRecords(prev => [...prev, record]);
      }
      setProgress(Math.round(((i + 1) / files.length) * 100));
    }

    setRecords(newRecords); // Final consistent state
    setStatus(ParseStatus.COMPLETED);
  };

  const handleAIAnalysis = async (record: TaxData) => {
    setIsModalOpen(true);
    setIsAnalyzing(true);
    setAiResult(null);
    
    const resultJson = await analyzeDiscrepancy(record);
    try {
      const parsed = JSON.parse(resultJson);
      setAiResult(parsed);
    } catch {
      setAiResult({ analise: "Erro ao interpretar resposta da IA.", raw: resultJson });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const formatCurrency = (val: number) => {
    return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-indigo-900 text-white shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
             <div className="bg-white p-2 rounded-lg">
                <svg className="w-6 h-6 text-indigo-900" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
             </div>
             <div>
               <h1 className="text-xl font-bold tracking-tight">PGDAS Auditor Pro</h1>
               <p className="text-xs text-indigo-300">Automação Inteligente para Contabilidade</p>
             </div>
          </div>
          <div>
            <button 
              onClick={() => exportToExcel(records)}
              disabled={records.length === 0}
              className={`flex items-center gap-2 px-4 py-2 rounded font-medium transition-colors ${records.length > 0 ? 'bg-green-500 hover:bg-green-600 text-white' : 'bg-indigo-800 text-indigo-400 cursor-not-allowed'}`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              Exportar Excel
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          
          {/* Controls & Upload */}
          <div className="bg-white rounded-lg shadow p-6 border border-gray-100">
             <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex-1 w-full">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Selecione os arquivos PDF (PGDAS)</label>
                  <div className="flex gap-4">
                    <input 
                      type="file" 
                      multiple 
                      accept=".pdf"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                    />
                  </div>
                </div>
                
                {status === ParseStatus.PROCESSING && (
                  <div className="flex-1 w-full">
                    <div className="flex justify-between text-sm font-medium text-gray-700 mb-1">
                      <span>Processando...</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                      <div className="bg-indigo-600 h-2.5 rounded-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
                    </div>
                  </div>
                )}
             </div>
          </div>

          {/* Stats Dashboard */}
          {records.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <StatsCard 
                title="Arquivos" 
                value={stats.total} 
                icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}
                colorClass="bg-blue-500"
              />
              <StatsCard 
                title="Processados" 
                value={stats.processed} 
                icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>}
                colorClass="bg-indigo-500"
              />
              <StatsCard 
                title="Auditados OK" 
                value={stats.ok} 
                icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
                colorClass="bg-green-500"
              />
              <StatsCard 
                title="Divergências" 
                value={stats.divergences} 
                icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
                colorClass={stats.divergences > 0 ? "bg-red-500 animate-pulse" : "bg-gray-400"}
              />
            </div>
          )}

          {/* Results Table */}
          {records.length > 0 && (
            <div className="bg-white rounded-lg shadow border border-gray-200">
              
              {/* Table Controls / Filter */}
              <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-lg">
                <h2 className="text-lg font-semibold text-gray-800">Resultados da Análise</h2>
                <div className="flex items-center gap-2">
                  <label htmlFor="statusFilter" className="text-sm font-medium text-gray-600">Filtrar por Status:</label>
                  <div className="relative">
                    <select
                      id="statusFilter"
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
                      className="block w-40 pl-3 pr-8 py-2 text-sm border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 rounded-md shadow-sm"
                    >
                      <option value="ALL">Todos</option>
                      <option value="OK">OK</option>
                      <option value="DIVERGENCIA">Divergência</option>
                      <option value="ERRO">Erro</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider sticky left-0 bg-gray-50 z-10">Status</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Empresa</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Período</th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Receita (Resumo)</th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Receita (Detalhe)</th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">DAS (Resumo)</th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">DAS (Detalhe)</th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200 text-sm">
                    {filteredRecords.map((row, idx) => {
                       const isDivergent = row.statusAudit === 'DIVERGENCIA';
                       const isError = row.statusAudit === 'ERRO';
                       
                       return (
                        <tr key={idx} className={`hover:bg-gray-50 ${isError ? 'bg-red-50' : ''}`}>
                          <td className="px-6 py-4 whitespace-nowrap sticky left-0 bg-white z-10 group-hover:bg-gray-50">
                            {row.statusAudit === 'OK' && (
                              <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                                OK
                              </span>
                            )}
                            {isDivergent && (
                              <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-orange-100 text-orange-800">
                                Divergência
                              </span>
                            )}
                            {isError && (
                              <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">
                                Erro Leitura
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex flex-col">
                              <span className="font-medium text-gray-900">{row.razaoSocial.substring(0, 30)}...</span>
                              <span className="text-gray-500 text-xs">{row.cnpj}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                            {row.periodo}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right font-mono text-gray-700">
                            {formatCurrency(row.receitaResumo)}
                          </td>
                          <td className={`px-6 py-4 whitespace-nowrap text-right font-mono ${row.receitaResumo !== row.receitaDetalheTotal && row.statusAudit !== 'OK' ? 'text-red-600 font-bold' : 'text-gray-700'}`}>
                            {formatCurrency(row.receitaDetalheTotal)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right font-mono text-gray-700">
                            {formatCurrency(row.dasResumo)}
                          </td>
                          <td className={`px-6 py-4 whitespace-nowrap text-right font-mono ${row.dasResumo !== row.dasDetalheTotal && row.statusAudit !== 'OK' ? 'text-red-600 font-bold' : 'text-gray-700'}`}>
                            {formatCurrency(row.dasDetalheTotal)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            {(isDivergent || isError) && (
                              <button 
                                onClick={() => handleAIAnalysis(row)}
                                className="text-indigo-600 hover:text-indigo-900 flex items-center gap-1 ml-auto"
                                title="Analisar com IA"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                Analisar
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredRecords.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-6 py-12 text-center text-gray-500">
                          Nenhum registro encontrado com o filtro selecionado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          
          {records.length === 0 && status !== ParseStatus.PROCESSING && (
            <div className="text-center py-20 bg-white rounded-lg border-2 border-dashed border-gray-300">
               <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
               </svg>
               <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhum relatório importado</h3>
               <p className="mt-1 text-sm text-gray-500">Comece selecionando seus arquivos PGDAS em PDF acima.</p>
            </div>
          )}
        </div>
      </main>

      {/* AI Modal */}
      <GeminiModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        isLoading={isAnalyzing}
        analysisResult={aiResult}
      />
    </div>
  );
};

export default App;