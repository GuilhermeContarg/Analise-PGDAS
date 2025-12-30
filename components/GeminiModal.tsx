import React from 'react';

interface GeminiModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLoading: boolean;
  analysisResult: any | null;
}

export const GeminiModal: React.FC<GeminiModalProps> = ({ isOpen, onClose, isLoading, analysisResult }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden animate-fade-in-up">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 flex justify-between items-center">
          <h3 className="text-white font-bold text-lg flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            Análise Inteligente (Gemini)
          </h3>
          <button onClick={onClose} className="text-white hover:text-gray-200">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        
        <div className="p-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mb-4"></div>
              <p className="text-gray-600 text-center animate-pulse">Lendo o PDF e identificando inconsistências...</p>
            </div>
          ) : analysisResult ? (
            <div className="space-y-4">
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                <p className="text-gray-800 font-medium">Parecer da IA:</p>
                <p className="text-gray-600 mt-1">{analysisResult.analise}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 p-3 rounded border">
                  <span className="text-xs text-gray-500 uppercase block">Receita Correta</span>
                  <span className="text-lg font-bold text-gray-900">
                    {typeof analysisResult.receitaCorreta === 'number' 
                      ? analysisResult.receitaCorreta.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) 
                      : 'N/A'}
                  </span>
                </div>
                <div className="bg-gray-50 p-3 rounded border">
                  <span className="text-xs text-gray-500 uppercase block">DAS Correto</span>
                  <span className="text-lg font-bold text-gray-900">
                     {typeof analysisResult.dasCorreto === 'number' 
                      ? analysisResult.dasCorreto.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) 
                      : 'N/A'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-red-500 text-center">Não foi possível obter uma análise.</p>
          )}
        </div>
        
        <div className="bg-gray-50 px-6 py-4 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 transition-colors">
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};