import React, { useState, useRef } from 'react';
import { 
  UploadCloud, FileSpreadsheet, CheckCircle2, AlertTriangle, XCircle, 
  ArrowRight, Download, RefreshCw, X, ShieldCheck, Database, FileText
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { parseExcelFile, executeImport } from '../services/importService';
import { ImportPreviewSummary, ImportacaoLog } from '../types/database';
import { useCompany } from '../context/CompanyContext';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: () => void;
  onViewHistory: () => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
  onViewHistory
}) => {
  const [step, setStep] = useState<'upload' | 'preview' | 'importing' | 'completed'>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [sheets, setSheets] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [previewSummary, setPreviewSummary] = useState<ImportPreviewSummary | null>(null);
  const [filterPreviewStatus, setFilterPreviewStatus] = useState<'all' | 'valid' | 'errors'>('all');
  const [isParsing, setIsParsing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Import Execution State
  const [importProgress, setImportProgress] = useState<{
    stage: string;
    percent: number;
    message: string;
    stats: any;
  }>({
    stage: 'preparando',
    percent: 0,
    message: 'Iniciando importação...',
    stats: null
  });
  const [importResult, setImportResult] = useState<ImportacaoLog | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (selectedFile: File) => {
    if (!selectedFile.name.match(/\.(xlsx|xls)$/i)) {
      setErrorMessage('Por favor, selecione um arquivo válido no formato Excel (.xlsx ou .xls).');
      return;
    }

    setErrorMessage(null);
    setFile(selectedFile);
    setIsParsing(true);

    try {
      const { sheets: detectedSheets, activeSheet, previewSummary: summary } = await parseExcelFile(selectedFile);
      setSheets(detectedSheets);
      setSelectedSheet(activeSheet);
      setPreviewSummary(summary);
      setStep('preview');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao ler a planilha Excel.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleSheetChange = async (newSheet: string) => {
    if (!file) return;
    setSelectedSheet(newSheet);
    setIsParsing(true);
    try {
      const { previewSummary: summary } = await parseExcelFile(file, newSheet);
      setPreviewSummary(summary);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao carregar a aba selecionada.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const { currentCompany, currentUnit } = useCompany();

  const handleStartImport = async () => {
    if (!previewSummary || !file) return;

    const targetUnitId = currentCompany.slug === 'levo' ? currentUnit?.id : null;
    const unitLabel = currentCompany.slug === 'levo' && currentUnit ? ` - Unidade: ${currentUnit.nome}` : '';

    setStep('importing');
    setImportProgress({
      stage: 'produtores',
      percent: 5,
      message: `Iniciando processamento seguro para ${currentCompany.nome}${unitLabel}...`,
      stats: null
    });

    try {
      const result = await executeImport(
        previewSummary.allRows,
        file.name,
        selectedSheet,
        'Administrador',
        (progress) => {
          setImportProgress(progress);
        },
        currentCompany.id,
        targetUnitId
      );

      setImportResult(result);
      setStep('completed');
      
      // Trigger festive confetti
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });

      onImportSuccess();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Erro durante o processo de importação.');
      setStep('preview');
    }
  };

  const handleDownloadErrorReport = () => {
    if (!previewSummary && !importResult) return;
    
    let errorsList: any[] = [];
    if (importResult?.erros_json) {
      errorsList = importResult.erros_json;
    } else if (previewSummary) {
      errorsList = previewSummary.allRows
        .filter(r => !r.isValid)
        .map(r => ({
          linha: r.linha,
          produtor: r.avicultorRaw,
          instalacao: r.instalacaoRaw,
          erro: r.erros.join('; ')
        }));
    }

    if (errorsList.length === 0) {
      alert('Não há erros registrados nesta importação.');
      return;
    }

    const csvRows = [
      ['Linha', 'Produtor', 'Instalacao', 'Erro'].join(';')
    ];

    errorsList.forEach(e => {
      csvRows.push([e.linha, `"${e.produtor || ''}"`, `"${e.instalacao || ''}"`, `"${e.erro || ''}"`].join(';'));
    });

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `relatorio_erros_importacao_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleReset = () => {
    setFile(null);
    setSheets([]);
    setSelectedSheet('');
    setPreviewSummary(null);
    setStep('upload');
    setErrorMessage(null);
    setImportResult(null);
  };

  const filteredPreviewRows = (previewSummary?.allRows || []).filter(row => {
    if (filterPreviewStatus === 'valid') return row.isValid;
    if (filterPreviewStatus === 'errors') return !row.isValid;
    return true;
  }).slice(0, 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 overflow-y-auto animate-fade-in">
      <div className="relative w-full max-w-4xl bg-surface border border-line rounded-xl shadow-2xl overflow-hidden my-8">
        
        {/* Header Modal */}
        <div className="flex items-start sm:items-center justify-between gap-2 p-4 sm:px-6 sm:py-5 border-b border-line bg-surface">
          <div className="flex items-center gap-3">
            <div className="hidden sm:block p-2.5 rounded-lg bg-accent-soft border border-accent/30 text-accent">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-semibold text-ink flex flex-wrap items-center gap-x-2 gap-y-1">
                Importar Base de Dados
                <span className="text-sm px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 font-normal">
                  Upsert Inteligente
                </span>
                <span className={`text-sm px-2.5 py-0.5 rounded-full font-semibold border ${currentCompany.badgeBg} ${currentCompany.badgeText} ${currentCompany.badgeBorder}`}>
                  {currentCompany.nome}
                </span>
              </h2>
              <p className="text-sm text-ink-2">
                Importe uma planilha Excel para cadastrar ou atualizar dados exclusivamente para <strong className="text-ink">{currentCompany.nome}</strong>.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={step === 'importing'}
            className="shrink-0 w-11 h-11 flex items-center justify-center rounded-lg text-ink-2 hover:text-ink hover:bg-sunken transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6">
          
          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-sm flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-800 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold text-rose-800">Atenção na Importação</p>
                <p>{errorMessage}</p>
              </div>
              <button onClick={() => setErrorMessage(null)} className="text-rose-800 hover:text-rose-800">
                ✕
              </button>
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 1: UPLOAD                                                            */}
          {/* ========================================================================= */}
          {step === 'upload' && (
            <div>
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-xl transition-all ${
                  isDragging
                    ? 'border-accent bg-accent-soft scale-[0.99]'
                    : 'border-line hover:border-line-strong bg-sunken hover:bg-sunken'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => e.target.files?.[0] && handleFileChange(e.target.files[0])}
                  accept=".xlsx, .xls"
                  className="hidden"
                />

                <div className="w-20 h-20 rounded-xl bg-accent flex items-center justify-center text-white mb-5">
                  <UploadCloud className="w-10 h-10 animate-pulse" />
                </div>

                <h3 className="text-lg font-semibold text-ink mb-1">
                  Arraste a planilha Excel aqui
                </h3>
                <p className="text-sm text-ink-2 mb-6 text-center max-w-sm">
                  ou selecione o arquivo local do seu computador para iniciar a leitura automática.
                </p>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isParsing}
                  className="px-6 py-3 rounded-xl text-sm font-semibold text-white bg-accent hover:bg-accent-strong transition-all flex items-center gap-2"
                >
                  {isParsing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Analisando arquivo...</span>
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>Selecionar arquivo</span>
                    </>
                  )}
                </button>

                <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line w-full text-xs text-ink-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-800" />
                    <span>Arquivos: <strong>.xlsx</strong> e <strong>.xls</strong> • Aba principal: <strong>IMPORTAR</strong></span>
                  </div>
                  <a
                    id="btn-modal-baixar-planilha-padrao"
                    href="/MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
                    download="MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sunken hover:bg-line border border-line text-sm font-semibold text-accent hover:text-accent-strong transition-all"
                  >
                    <Download className="w-4 h-4 text-accent" />
                    <span>Baixar planilha padrão</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 2: PREVIEW & VALIDATION                                              */}
          {/* ========================================================================= */}
          {step === 'preview' && previewSummary && (
            <div className="space-y-6">
              
              {/* File & Sheet Metadata Bar */}
              <div className="p-4 rounded-xl bg-sunken border border-line flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-ink-2">ARQUIVO:</span>
                      <span className="text-sm font-semibold text-ink">{file?.name}</span>
                      <span className="text-xs text-ink-3">
                        ({file ? (file.size / 1024 / 1024).toFixed(2) : 0} MB)
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-xs text-ink-2">
                      <span>DATA: <strong>{new Date().toLocaleDateString('pt-BR')}</strong></span>
                      <span>TOTAL DE LINHAS: <strong className="text-accent">{previewSummary.totalLinhas}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Sheet Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-sm text-ink-2 font-semibold">ABA DE DADOS:</span>
                  <select
                    value={selectedSheet}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-surface border border-line-strong text-sm font-semibold text-accent focus:outline-none focus:ring-2 focus:ring-accent/40 cursor-pointer"
                  >
                    {sheets.map(s => (
                      <option key={s} value={s}>
                        {s} {s.toLowerCase() === 'tbl_txt' ? '★ (Recomendada)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dynamic Resumo Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                
                {/* 👨‍🌾 PRODUTORES */}
                <div className="p-4 rounded-xl bg-accent-soft border border-accent/30 text-center relative overflow-hidden">
                  <div className="text-2xl mb-1">👨‍🌾</div>
                  <div className="text-2xl font-semibold text-ink">
                    {previewSummary.produtoresUnicos}
                  </div>
                  <div className="text-xs font-semibold text-accent mt-0.5">
                    PRODUTORES
                  </div>
                  <div className="text-xs text-ink-2">Identificados</div>
                </div>

                {/* 🏠 AVIÁRIOS */}
                <div className="p-4 rounded-xl bg-accent-soft border border-accent/30 text-center relative overflow-hidden">
                  <div className="text-2xl mb-1">🏠</div>
                  <div className="text-2xl font-semibold text-ink">
                    {previewSummary.aviariosUnicos}
                  </div>
                  <div className="text-xs font-semibold text-accent mt-0.5">
                    AVIÁRIOS
                  </div>
                  <div className="text-xs text-ink-2">Identificados</div>
                </div>

                {/* 👷 TÉCNICOS */}
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-center relative overflow-hidden">
                  <div className="text-2xl mb-1">👷</div>
                  <div className="text-2xl font-semibold text-ink">
                    {previewSummary.tecnicosUnicos}
                  </div>
                  <div className="text-xs font-semibold text-amber-800 mt-0.5">
                    TÉCNICOS
                  </div>
                  <div className="text-xs text-ink-2">Identificados</div>
                </div>

                {/* ⚠️ PENDÊNCIAS / ERROS */}
                <div className={`p-4 rounded-xl border text-center relative overflow-hidden ${
                  previewSummary.linhasComErro > 0
                    ? 'bg-rose-50 border-rose-300'
                    : 'bg-emerald-50 border-emerald-300'
                }`}>
                  <div className="text-2xl mb-1">{previewSummary.linhasComErro > 0 ? '⚠️' : '✓'}</div>
                  <div className={`text-2xl font-semibold ${
                    previewSummary.linhasComErro > 0 ? 'text-rose-800' : 'text-emerald-800'
                  }`}>
                    {previewSummary.linhasComErro}
                  </div>
                  <div className={`text-xs font-semibold mt-0.5 ${
                    previewSummary.linhasComErro > 0 ? 'text-rose-800' : 'text-emerald-800'
                  }`}>
                    {previewSummary.linhasComErro > 0 ? 'PENDÊNCIAS' : 'TUDO PRONTO'}
                  </div>
                  <div className="text-xs text-ink-2">
                    {previewSummary.linhasComErro > 0 ? 'Registros c/ Erro' : '100% Válido'}
                  </div>
                </div>

              </div>

              {/* Preview Table Controls */}
              <div className="flex items-center justify-between text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-ink-2 font-semibold">Filtrar Prévia:</span>
                  <div className="flex rounded-lg bg-sunken p-1 border border-line">
                    <button
                      onClick={() => setFilterPreviewStatus('all')}
                      className={`px-3 py-1 rounded-lg text-sm font-semibold transition-all ${
                        filterPreviewStatus === 'all' ? 'bg-accent text-white' : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      Todos ({previewSummary.totalLinhas})
                    </button>
                    <button
                      onClick={() => setFilterPreviewStatus('valid')}
                      className={`px-3 py-1 rounded-lg text-sm font-semibold transition-all ${
                        filterPreviewStatus === 'valid' ? 'bg-emerald-700 text-white' : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      Válidos ({previewSummary.linhasValidas})
                    </button>
                    {previewSummary.linhasComErro > 0 && (
                      <button
                        onClick={() => setFilterPreviewStatus('errors')}
                        className={`px-3 py-1 rounded-lg text-sm font-semibold transition-all ${
                          filterPreviewStatus === 'errors' ? 'bg-rose-700 text-white' : 'text-ink-2 hover:text-ink'
                        }`}
                      >
                        Erros ({previewSummary.linhasComErro})
                      </button>
                    )}
                  </div>
                </div>

                <span className="text-ink-3 text-xs">
                  Mostrando primeiras {filteredPreviewRows.length} linhas
                </span>
              </div>

              {/* Data Grid Preview */}
              <div className="rounded-xl border border-line bg-sunken overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full min-w-[640px] text-left text-sm border-collapse">
                  <thead className="sticky top-0 bg-surface text-ink-2 border-b border-line text-xs font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">Linha</th>
                      <th className="py-2.5 px-3">Produtor (Avicultor)</th>
                      <th className="py-2.5 px-3">Instalação</th>
                      <th className="py-2.5 px-3">Técnico (Extensionista)</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-ink-2">
                    {filteredPreviewRows.map((row) => (
                      <tr key={row.linha} className="hover:bg-sunken transition-colors">
                        <td className="py-2 px-3 text-ink-3 tabular-nums text-xs">#{row.linha}</td>
                        <td className="py-2 px-3 font-medium text-ink">
                          {row.avicultorClean || <span className="text-rose-800 italic">Vazio</span>}
                        </td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-md bg-sunken border border-line text-accent font-semibold tabular-nums">
                            {row.instalacaoClean || '--'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-ink-2">
                          {row.extensionistaClean || <span className="text-ink-3 italic">Não inf.</span>}
                        </td>
                        <td className="py-2 px-3">
                          {row.isValid ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold">
                              <CheckCircle2 className="w-3 h-3" /> Pronto
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-300 text-xs font-semibold" title={row.erros.join(', ')}>
                              <XCircle className="w-3 h-3" /> {row.erros[0]}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Action Buttons: Cancelar / Confirmar */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2.5 rounded-lg text-sm font-semibold text-ink-2 hover:text-ink bg-sunken hover:bg-line transition-all"
                >
                  Cancelar / trocar arquivo
                </button>

                <button
                  type="button"
                  onClick={handleStartImport}
                  disabled={previewSummary.linhasValidas === 0}
                  className="px-6 py-2.5 rounded-lg text-sm font-semibold text-white bg-accent hover:bg-accent-strong disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  <Database className="w-4 h-4" />
                  <span>Confirmar importação</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 3: REAL-TIME IMPORT PROGRESS                                         */}
          {/* ========================================================================= */}
          {step === 'importing' && (
            <div className="py-12 px-6 text-center space-y-6">
              
              <div className="w-16 h-16 rounded-xl bg-accent-soft border border-accent/30 text-accent flex items-center justify-center mx-auto animate-pulse">
                <RefreshCw className="w-8 h-8 animate-spin" />
              </div>

              <div>
                <h3 className="text-xl font-semibold text-ink">
                  Importando dados com Upsert Seguro...
                </h3>
                <p className="text-sm text-ink-2 mt-1">
                  {importProgress.message}
                </p>
              </div>

              {/* Animated Progress Bar */}
              <div className="max-w-md mx-auto space-y-2">
                <div className="w-full bg-sunken rounded-full h-3.5 p-0.5 border border-line overflow-hidden">
                  <div
                    className="bg-accent h-full rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${importProgress.percent}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs tabular-nums text-ink-2">
                  <span>PROGRESSO</span>
                  <span className="font-semibold text-accent">{importProgress.percent}%</span>
                </div>
              </div>

              {/* Progress Checklist Indicators */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-xl mx-auto pt-4 text-sm">
                <div className={`p-2.5 rounded-lg border flex items-center gap-2 justify-center ${
                  importProgress.percent >= 25 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-sunken border-line text-ink-3'
                }`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Técnicos</span>
                </div>
                <div className={`p-2.5 rounded-lg border flex items-center gap-2 justify-center ${
                  importProgress.percent >= 50 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-sunken border-line text-ink-3'
                }`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Produtores</span>
                </div>
                <div className={`p-2.5 rounded-lg border flex items-center gap-2 justify-center ${
                  importProgress.percent >= 75 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-sunken border-line text-ink-3'
                }`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Aviários</span>
                </div>
                <div className={`p-2.5 rounded-lg border flex items-center gap-2 justify-center ${
                  importProgress.percent >= 95 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-sunken border-line text-ink-3'
                }`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Setups</span>
                </div>
              </div>

            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 4: COMPLETED SUMMARY                                                 */}
          {/* ========================================================================= */}
          {step === 'completed' && importResult && (
            <div className="space-y-6">
              
              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h3 className="text-2xl font-semibold text-ink">
                  IMPORTAÇÃO CONCLUÍDA COM SUCESSO!
                </h3>
                <p className="text-sm text-ink-2">
                  Todos os dados foram processados e integrados sem duplicidade no Supabase.
                </p>
              </div>

              {/* Detailed Breakdown Card */}
              <div className="p-5 rounded-xl bg-sunken border border-line divide-y divide-line text-sm">
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 text-center">
                  <div>
                    <div className="text-lg font-semibold text-accent">
                      {importResult.produtores_criados} <span className="text-sm text-ink-2 font-normal">/ {importResult.produtores_atualizados}</span>
                    </div>
                    <div className="text-xs text-ink-2">Produtores (Criados / Atualizados)</div>
                  </div>

                  <div>
                    <div className="text-lg font-semibold text-accent">
                      {importResult.aviarios_criados} <span className="text-sm text-ink-2 font-normal">/ {importResult.aviarios_atualizados}</span>
                    </div>
                    <div className="text-xs text-ink-2">Aviários (Criados / Atualizados)</div>
                  </div>

                  <div>
                    <div className="text-lg font-semibold text-amber-800">
                      {importResult.tecnicos_criados} <span className="text-sm text-ink-2 font-normal">/ {importResult.tecnicos_atualizados}</span>
                    </div>
                    <div className="text-xs text-ink-2">Técnicos (Criados / Atualizados)</div>
                  </div>

                  <div>
                    <div className="text-lg font-semibold text-emerald-800">
                      {importResult.setups_criados} <span className="text-sm text-ink-2 font-normal">/ {importResult.setups_atualizados}</span>
                    </div>
                    <div className="text-xs text-ink-2">Setups (Criados / Atualizados)</div>
                  </div>
                </div>

                <div className="pt-3 flex flex-wrap items-center justify-between text-xs text-ink-2">
                  <span>Total de Registros Analisados: <strong className="text-ink">{importResult.total_registros}</strong></span>
                  <span>Registros com Erro: <strong className={importResult.registros_com_erro > 0 ? 'text-rose-800' : 'text-emerald-800'}>{importResult.registros_com_erro}</strong></span>
                  <span>Arquivo: <strong className="text-accent">{importResult.nome_arquivo}</strong> ({importResult.aba_origem})</span>
                </div>

              </div>

              {/* Completion Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                
                <div className="flex items-center gap-2">
                  {importResult.registros_com_erro > 0 && (
                    <button
                      type="button"
                      onClick={handleDownloadErrorReport}
                      className="px-4 py-2.5 rounded-lg text-sm font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-300 transition-all flex items-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      <span>Baixar relatório de erros</span>
                    </button>
                  )}
                  
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onViewHistory();
                    }}
                    className="px-4 py-2.5 rounded-lg text-sm font-semibold text-ink-2 bg-sunken hover:bg-line border border-line transition-all flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4 text-accent" />
                    <span>Ver relatório / histórico</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-lg text-sm font-semibold text-white bg-accent hover:bg-accent-strong transition-all"
                >
                  Concluir e visualizar dados
                </button>

              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
};
