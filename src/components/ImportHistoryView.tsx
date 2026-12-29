import React, { useState } from 'react';
import { History, FileSpreadsheet, Download, RefreshCw, Layers } from 'lucide-react';
import { ImportacaoLog } from '../types/database';

interface ImportHistoryViewProps {
  logs: ImportacaoLog[];
  isLoading: boolean;
  onRefresh: () => void;
  onOpenImportModal: () => void;
  canImport?: boolean;
}

export const ImportHistoryView: React.FC<ImportHistoryViewProps> = ({
  logs,
  isLoading,
  onRefresh,
  onOpenImportModal,
  canImport = false
}) => {
  const [selectedLog, setSelectedLog] = useState<ImportacaoLog | null>(null);

  const handleDownloadLogErrors = (log: ImportacaoLog) => {
    if (!log.erros_json || log.erros_json.length === 0) {
      alert('Esta importação não possui registros de erro.');
      return;
    }

    const csvRows = [
      ['Linha', 'Produtor', 'Instalacao', 'Erro'].join(';')
    ];

    log.erros_json.forEach(e => {
      csvRows.push([e.linha, `"${e.produtor || ''}"`, `"${e.instalacao || ''}"`, `"${e.erro || ''}"`].join(';'));
    });

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `erros_${log.nome_arquivo}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      
      {/* View Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-accent-soft text-accent border border-accent/30">
            <History className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-ink">Histórico de Importações</h2>
            <p className="text-sm text-ink-2">
              Auditoria de todos os uploads e atualizações de bases de dados efetuadas no sistema.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
            download="MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
            className="px-3.5 py-2.5 rounded-lg text-sm font-semibold text-accent bg-accent-soft hover:bg-accent-soft border border-accent/30 hover:border-accent/30 transition-all flex items-center gap-1.5"
            title="Baixar Modelo Oficial (.xlsx)"
          >
            <Download className="w-4 h-4 text-accent" />
            <span className="hidden sm:inline">Baixar Planilha Padrão</span>
          </a>

          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="p-2.5 rounded-lg bg-sunken hover:bg-line text-ink-2 hover:text-ink border border-line transition-all"
            title="Recarregar histórico"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          
          {canImport && (
            <button
              onClick={onOpenImportModal}
              className="px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-accent hover:bg-accent-strong transition-all flex items-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Nova Importação</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabela do Histórico */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        {logs.length === 0 ? (
          <div className="py-16 text-center text-ink-2 space-y-3">
            <Layers className="w-12 h-12 text-ink-3 mx-auto" />
            <p className="text-sm font-semibold">Nenhuma importação registrada até o momento.</p>
            {canImport && (
              <p className="text-sm text-ink-3">Clique em "Nova Importação" para importar a primeira planilha Excel.</p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="stack-table w-full text-left text-sm border-collapse">
              <thead className="bg-sunken text-ink-2 text-xs font-semibold border-b border-line">
                <tr>
                  <th className="py-3 px-3">Data e hora</th>
                  <th className="py-3 px-3">Arquivo</th>
                  <th className="py-3 px-3">Aba</th>
                  <th className="py-3 px-3 text-center">Registros</th>
                  <th className="py-3 px-3 text-center">Produtores</th>
                  <th className="py-3 px-3 text-center">Aviários</th>
                  <th className="py-3 px-3 text-center">Técnicos</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-ink-2">
                {logs.map((log) => {
                  const dateStr = new Date(log.created_at).toLocaleString('pt-BR');
                  const hasErrors = log.registros_com_erro > 0;

                  return (
                    <tr key={log.id} className="hover:bg-sunken transition-colors">
                      <td data-label="Data e hora" className="py-3 px-3 tabular-nums text-xs text-ink-2 whitespace-nowrap">
                        {dateStr}
                      </td>
                      <td data-label="Arquivo" className="py-3 px-3 font-semibold text-ink break-all min-w-40">
                        {log.nome_arquivo}
                      </td>
                      <td data-label="Aba" className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded bg-accent-soft text-accent border border-accent/30 tabular-nums font-semibold text-xs">
                          {log.aba_origem}
                        </span>
                      </td>
                      <td data-label="Registros" className="py-3 px-3 text-center font-semibold tabular-nums">
                        {log.total_registros}
                      </td>
                      <td data-label="Produtores" className="py-3 px-3 text-center">
                        <span className="text-emerald-800 font-semibold">+{log.produtores_criados}</span>
                        <span className="text-ink-3"> / </span>
                        <span className="text-accent">{log.produtores_atualizados}</span>
                      </td>
                      <td data-label="Aviários" className="py-3 px-3 text-center">
                        <span className="text-emerald-800 font-semibold">+{log.aviarios_criados}</span>
                        <span className="text-ink-3"> / </span>
                        <span className="text-accent">{log.aviarios_atualizados}</span>
                      </td>
                      <td data-label="Técnicos" className="py-3 px-3 text-center">
                        <span className="text-emerald-800 font-semibold">+{log.tecnicos_criados}</span>
                        <span className="text-ink-3"> / </span>
                        <span className="text-accent">{log.tecnicos_atualizados}</span>
                      </td>
                      <td data-label="Status" className="py-3 px-3 text-center">
                        {hasErrors ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-xs font-semibold">
                            {log.registros_com_erro} erros
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold">
                            ✓ Concluído
                          </span>
                        )}
                      </td>
                      <td data-label="Ações" className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {hasErrors && (
                            <button
                              onClick={() => handleDownloadLogErrors(log)}
                              className="shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 transition-all"
                              title="Baixar CSV de erros"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedLog(log)}
                            className="px-2.5 py-1 rounded-lg bg-sunken hover:bg-line text-accent hover:text-ink border border-line font-semibold text-xs transition-all"
                          >
                            Detalhes
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Detalhes do Log Selecionado */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50">
          <div className="w-full max-w-xl bg-surface border border-line rounded-xl p-6 shadow-2xl space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
              <h3 className="min-w-0 text-base font-semibold text-ink flex items-start gap-2">
                <FileSpreadsheet className="w-5 h-5 shrink-0 mt-0.5 text-accent" />
                <span className="min-w-0 break-words">Relatório de Importação: {selectedLog.nome_arquivo}</span>
              </h3>
              <button
                onClick={() => setSelectedLog(null)}
                className="shrink-0 w-11 h-11 flex items-center justify-center rounded-lg -mt-2 -mr-2 text-ink-2 hover:text-ink hover:bg-sunken"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-sunken border border-line">
                <span className="text-ink-2 block text-xs">Produtores</span>
                <span className="text-emerald-800 font-semibold">Criados: {selectedLog.produtores_criados}</span>
                <span className="text-accent block">Atualizados: {selectedLog.produtores_atualizados}</span>
              </div>
              <div className="p-3 rounded-lg bg-sunken border border-line">
                <span className="text-ink-2 block text-xs">Aviários</span>
                <span className="text-emerald-800 font-semibold">Criados: {selectedLog.aviarios_criados}</span>
                <span className="text-accent block">Atualizados: {selectedLog.aviarios_atualizados}</span>
              </div>
              <div className="p-3 rounded-lg bg-sunken border border-line">
                <span className="text-ink-2 block text-xs">Técnicos</span>
                <span className="text-emerald-800 font-semibold">Criados: {selectedLog.tecnicos_criados}</span>
                <span className="text-accent block">Atualizados: {selectedLog.tecnicos_atualizados}</span>
              </div>
              <div className="p-3 rounded-lg bg-sunken border border-line">
                <span className="text-ink-2 block text-xs">Setups</span>
                <span className="text-emerald-800 font-semibold">Criados: {selectedLog.setups_criados}</span>
                <span className="text-accent block">Atualizados: {selectedLog.setups_atualizados}</span>
              </div>
            </div>

            {selectedLog.erros_json && selectedLog.erros_json.length > 0 && (
              <div className="space-y-2">
                <span className="text-sm font-semibold text-rose-800">Erros Identificados ({selectedLog.erros_json.length}):</span>
                <div className="max-h-40 overflow-y-auto rounded-lg bg-sunken border border-line p-2 text-xs space-y-1 tabular-nums text-ink-2">
                  {selectedLog.erros_json.map((err, idx) => (
                    <div key={idx} className="border-b border-line pb-1">
                      Linha {err.linha}: {err.produtor} ({err.instalacao}) - {err.erro}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-ink bg-sunken hover:bg-line"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
