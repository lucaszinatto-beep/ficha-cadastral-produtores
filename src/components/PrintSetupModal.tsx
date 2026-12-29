import React, { useState } from 'react';
import { Printer, X, FileText, Layers } from 'lucide-react';
import { Aviario } from '../types/database';
import { FichaPrintDocument } from './FichaPrintDocument';
import { executeIsolatedPrint } from '../services/printService';
import { useCompany } from '../context/CompanyContext';

interface PrintSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAviario: Aviario;
  allAviariosOfProdutor: Aviario[];
}

export const PrintSetupModal: React.FC<PrintSetupModalProps> = ({
  isOpen,
  onClose,
  currentAviario,
  allAviariosOfProdutor
}) => {
  const { currentCompany } = useCompany();
  const [printMode, setPrintMode] = useState<'single' | 'all'>('all');

  if (!isOpen) return null;

  const totalAviarios = allAviariosOfProdutor.length > 0 ? allAviariosOfProdutor.length : 1;

  // Determina a lista final de aviários que serão impressos
  const aviariosToPrint = printMode === 'single'
    ? [currentAviario]
    : (allAviariosOfProdutor.length > 0 ? allAviariosOfProdutor : [currentAviario]);

  const handleExecutePrint = () => {
    executeIsolatedPrint(aviariosToPrint, currentCompany);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 animate-fade-in no-print">
      <div className="bg-surface border border-line rounded-xl w-full max-w-4xl max-h-[94vh] shadow-2xl flex flex-col overflow-hidden animate-scale-up">
        
        {/* Header Modal */}
        <div className="px-6 py-4 bg-surface border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-accent-soft text-accent border border-accent/30">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-ink">
                Impressão Oficial & Exportação PDF (A4 Retrato)
              </h3>
              <p className="text-sm text-ink-2">
                Padrão oficial {currentCompany.nome} • 1 Aviário por Folha A4
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-ink-2 hover:text-ink shrink-0 w-11 h-11 flex items-center justify-center rounded-lg hover:bg-sunken transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Seleção de Modo (2 Cards Iguais à Imagem) */}
        <div className="p-5 border-b border-line bg-sunken">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Card 1: Imprimir Aviário Selecionado */}
            <div
              onClick={() => setPrintMode('single')}
              className={`cursor-pointer rounded-xl p-4 border transition-all flex flex-col justify-between ${
                printMode === 'single'
                  ? 'bg-accent-soft border-accent text-ink ring-1 ring-accent/40'
                  : 'bg-surface border-line text-ink-2 hover:border-line-strong hover:text-ink'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-lg border ${printMode === 'single' ? 'bg-accent text-white border-transparent' : 'bg-sunken border-line text-ink-2'}`}>
                  <FileText className="w-4 h-4" />
                </div>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-accent-soft text-accent tabular-nums font-semibold">
                  1 Página A4
                </span>
              </div>
              <div>
                <h4 className="font-semibold text-sm text-ink">Imprimir Aviário Selecionado</h4>
                <p className="text-xs text-ink-2 mt-1">
                  Gera a ficha técnica do <strong>Aviário {currentAviario.numero_instalacao}</strong> ({currentAviario.produtor?.nome || 'Produtor'}).
                </p>
              </div>
            </div>

            {/* Card 2: Todos os Aviários do Produtor */}
            <div
              onClick={() => setPrintMode('all')}
              className={`cursor-pointer rounded-xl p-4 border transition-all flex flex-col justify-between ${
                printMode === 'all'
                  ? 'bg-accent-soft border-accent text-ink ring-1 ring-accent/40'
                  : 'bg-surface border-line text-ink-2 hover:border-line-strong hover:text-ink'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-lg border ${printMode === 'all' ? 'bg-accent text-white border-transparent' : 'bg-sunken border-line text-ink-2'}`}>
                  <Layers className="w-4 h-4" />
                </div>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-accent-soft text-accent tabular-nums font-semibold">
                  {totalAviarios} {totalAviarios === 1 ? 'Página A4' : 'Páginas A4'}
                </span>
              </div>
              <div>
                <h4 className="font-semibold text-sm text-ink">Todos os Aviários do Produtor</h4>
                <p className="text-xs text-ink-2 mt-1">
                  Gera todas as fichas deste produtor (1 aviário por folha A4 com quebra de página automática).
                </p>
              </div>
            </div>

          </div>
        </div>

        {/* Pré-visualização A4 no Modal */}
        <div className="flex-1 overflow-y-auto p-5 bg-sunken flex flex-col items-center">
          <div className="text-sm text-ink-2 mb-3 flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
            <span>Pré-visualização do Documento A4 Retrato ({aviariosToPrint.length} {aviariosToPrint.length === 1 ? 'folha' : 'folhas'}):</span>
          </div>

          {/* Folha A4 em Fundo Branco Limpo */}
          <div className="w-full max-w-[620px] bg-white text-ink-3 rounded-lg shadow-2xl p-4 border border-line-strong overflow-hidden scale-[0.98] origin-top transition-transform">
            <FichaPrintDocument aviariosToPrint={aviariosToPrint.slice(0, 1)} company={currentCompany} />
            {aviariosToPrint.length > 1 && (
              <div className="mt-4 pt-3 border-t-2 border-dashed border-line-strong text-center text-sm font-semibold text-ink-3">
                + Mais {aviariosToPrint.length - 1} aviários serão gerados nas páginas seguintes (1 por folha A4).
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-surface border-t border-line flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-ink-2 flex items-center gap-1.5">
            <span>💡 Dica: No diálogo de impressão, selecione destino <strong>"Salvar como PDF"</strong> ou sua impressora.</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-ink-2 hover:text-ink rounded-lg hover:bg-sunken transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleExecutePrint}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm border border-transparent transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Gerar PDF / Imprimir ({aviariosToPrint.length} {aviariosToPrint.length === 1 ? 'Página' : 'Páginas'})</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
