import React, { useState } from 'react';
import { 
  X, History, RotateCcw, Clock, User, 
  ChevronDown, ChevronUp, AlertTriangle, Sparkles, ShieldCheck,
  Trash2, ShieldAlert
} from 'lucide-react';
import { SetupHistorico, Aviario } from '../types/database';
import { SETUP_FIELD_LABELS } from '../services/dataService';

interface FichaHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  aviario: Aviario;
  historico: SetupHistorico[];
  isLoading: boolean;
  onRestoreVersion: (versao: SetupHistorico) => Promise<void>;
  onDeleteVersion?: (historyId: string) => Promise<void>;
  onClearAllHistory?: () => Promise<void>;
  isSuperOrAdmin: boolean;
}

export const FichaHistoryModal: React.FC<FichaHistoryModalProps> = ({
  isOpen,
  onClose,
  aviario,
  historico,
  isLoading,
  onRestoreVersion,
  onDeleteVersion,
  onClearAllHistory,
  isSuperOrAdmin
}) => {
  const [expandedVersionId, setExpandedVersionId] = useState<string | null>(null);
  const [versionToRestore, setVersionToRestore] = useState<SetupHistorico | null>(null);
  const [versionToDelete, setVersionToDelete] = useState<SetupHistorico | null>(null);
  const [isConfirmingClearAll, setIsConfirmingClearAll] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  const formatValue = (val: any) => {
    if (val === null || val === undefined || val === '') return <span className="text-ink-3 italic">Vazio</span>;
    if (val === true) return <span className="text-emerald-800 font-semibold">SIM</span>;
    if (val === false) return <span className="text-rose-800 font-semibold">NÃO</span>;
    return <span className="tabular-nums text-ink">{String(val)}</span>;
  };

  const handleConfirmRestore = async () => {
    if (!versionToRestore) return;
    setIsProcessing(true);
    try {
      await onRestoreVersion(versionToRestore);
      setVersionToRestore(null);
      onClose();
    } catch (err: any) {
      alert(`Falha ao restaurar versão: ${err?.message || 'Erro desconhecido'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmDeleteVersion = async () => {
    if (!versionToDelete || !onDeleteVersion) return;
    setIsProcessing(true);
    try {
      await onDeleteVersion(versionToDelete.id);
      setVersionToDelete(null);
    } catch (err: any) {
      alert(`Falha ao excluir registro do histórico: ${err?.message || 'Erro desconhecido'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmClearAll = async () => {
    if (!onClearAllHistory) return;
    setIsProcessing(true);
    try {
      await onClearAllHistory();
      setIsConfirmingClearAll(false);
    } catch (err: any) {
      alert(`Falha ao limpar histórico: ${err?.message || 'Erro desconhecido'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-ink/50 overflow-y-auto animate-fade-in">
      <div className="relative w-full max-w-4xl bg-surface border border-line rounded-xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Header do Modal */}
        <div className="p-5 sm:p-6 border-b border-line flex items-center justify-between bg-sunken shrink-0 gap-3">
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex w-10 h-10 shrink-0 rounded-xl bg-accent-soft border border-accent/30 items-center justify-center text-accent">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 className="text-lg font-semibold text-ink">Histórico & Auditoria da Ficha</h2>
                <span className="text-sm px-2.5 py-0.5 rounded-full bg-accent-soft text-accent tabular-nums font-semibold border border-accent/30">
                  {historico.length} {historico.length === 1 ? 'registro' : 'versões'}
                </span>
              </div>
              <p className="text-sm text-ink-2 mt-0.5">
                Produtor: <strong className="text-ink uppercase">{aviario.produtor?.nome}</strong> • Aviário: <strong className="text-accent tabular-nums">{aviario.numero_instalacao}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Botão de Excluir Todo o Histórico (Somente Super Admin / Admin) */}
            {isSuperOrAdmin && historico.length > 0 && onClearAllHistory && (
              <button
                type="button"
                onClick={() => setIsConfirmingClearAll(true)}
                className="px-3 py-1.5 rounded-lg text-sm font-semibold text-rose-800 hover:text-white bg-rose-50 hover:bg-rose-800 border border-rose-300 transition-all flex items-center gap-1.5"
                title="Excluir todo o histórico deste produtor/aviário"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Limpar Histórico</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-ink-2 hover:text-ink rounded-lg bg-sunken hover:bg-line transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Corpo com Linha do Tempo de Versões */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          
          {/* Informação explicativa com aviso de permissão */}
          <div className={`border rounded-xl p-3.5 flex items-start gap-3 text-sm ${
            isSuperOrAdmin 
              ? 'bg-accent-soft border-accent/30 text-accent' 
              : 'bg-amber-50 border-amber-300 text-amber-800'
          }`}>
            {isSuperOrAdmin ? (
              <ShieldCheck className="w-5 h-5 text-accent shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-semibold text-ink flex items-center gap-2">
                {isSuperOrAdmin ? 'Controle Total de Auditoria (Super Admin / Admin)' : 'Modo de Consulta de Auditoria'}
              </p>
              <p className="text-xs mt-0.5 opacity-90">
                {isSuperOrAdmin
                  ? 'Como Administrador, você pode restaurar qualquer versão anterior da Ficha Técnica e excluir registros de histórico individualmente ou em lote.'
                  : 'Você pode visualizar todas as alterações e detalhes do histórico. Apenas Super Admin e Administrador têm permissão para restaurar setups ou excluir o histórico.'}
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-ink-2 space-y-3">
              <Clock className="w-8 h-8 animate-spin mx-auto text-accent" />
              <p className="text-sm font-semibold">Carregando linha do tempo de auditoria...</p>
            </div>
          ) : historico.length === 0 ? (
            <div className="py-16 text-center text-ink-2 space-y-3 bg-sunken rounded-xl border border-line">
              <History className="w-10 h-10 text-ink-3 mx-auto" />
              <h3 className="text-sm font-semibold text-ink">Nenhum histórico registrado ainda</h3>
              <p className="text-sm text-ink-3 max-w-md mx-auto">
                Assim que a ficha for salva ou qualquer alteração for realizada neste aviário, o histórico completo com usuário e data/hora aparecerá aqui.
              </p>
            </div>
          ) : (
            <div className="relative pl-6 sm:pl-8 space-y-6 before:absolute before:left-3 sm:before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-sunken">
              {historico.map((item, index) => {
                const isFirstEver = item.versao === 1 || item.tipo_acao === 'CRIACAO';
                const isLatest = index === 0;
                const isExpanded = expandedVersionId === item.id;
                
                return (
                  <div key={item.id} className="relative group">
                    
                    {/* Marcador na Linha do Tempo */}
                    <div className={`absolute -left-6 sm:-left-8 top-3 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                      isLatest 
                        ? 'bg-accent border-white ring-4 ring-accent/40 text-white' 
                        : isFirstEver 
                        ? 'bg-emerald-600 border-white ring-4 ring-emerald-600/40 text-white' 
                        : 'bg-sunken border-line-strong text-ink-2'
                    }`}>
                      {isFirstEver ? (
                        <Sparkles className="w-3 h-3" />
                      ) : (
                        <span className="text-xs tabular-nums font-semibold">{item.versao}</span>
                      )}
                    </div>

                    {/* Card da Versão */}
                    <div className={`rounded-xl border transition-all p-4 sm:p-5 ${
                      isLatest 
                        ? 'bg-surface border-accent/30' 
                        : 'bg-sunken border-line hover:border-line-strong'
                    }`}>
                      
                      {/* Topo do Card */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-line">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm tabular-nums font-semibold text-ink px-2.5 py-1 rounded-lg bg-sunken border border-line">
                            Versão {item.versao}
                          </span>

                          {/* Tipo de Ação */}
                          {item.tipo_acao === 'CRIACAO' ? (
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                              <Sparkles className="w-3 h-3" /> Cadastro Inicial
                            </span>
                          ) : item.tipo_acao === 'RESTAURACAO' ? (
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-300 flex items-center gap-1">
                              <RotateCcw className="w-3 h-3" /> Restauração
                            </span>
                          ) : (
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-accent-soft text-accent border border-accent/30">
                              Ajuste Técnico
                            </span>
                          )}

                          {isLatest && (
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-accent text-white">
                              Atual
                            </span>
                          )}

                          {isFirstEver && !isLatest && (
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300">
                              ⭐ Primeiro Cadastro
                            </span>
                          )}
                        </div>

                        {/* Botões de Ação (Apenas Super Admin e Admin) */}
                        <div className="flex items-center gap-2 self-start sm:self-center">
                          {isSuperOrAdmin && !isLatest && (
                            <button
                              type="button"
                              onClick={() => setVersionToRestore(item)}
                              className="text-sm font-semibold px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 hover:text-amber-800 border border-amber-300 transition-all flex items-center gap-1.5"
                              title="Restaurar valores desta versão para a Ficha Técnica"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Restaurar esta Versão
                            </button>
                          )}

                          {isSuperOrAdmin && onDeleteVersion && (
                            <button
                              type="button"
                              onClick={() => setVersionToDelete(item)}
                              className="text-sm font-semibold p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 hover:text-rose-800 border border-rose-300 transition-all flex items-center gap-1"
                              title="Excluir este registro de histórico"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Metadados de Autoria (Quem e Quando) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 my-3 text-sm">
                        <div className="flex items-center gap-2 text-ink-2">
                          <User className="w-3.5 h-3.5 text-accent" />
                          <span className="text-ink-2">Gravado por:</span>
                          <strong className="text-ink">{item.usuario_nome}</strong>
                        </div>
                        <div className="flex items-center gap-2 text-ink-2">
                          <Clock className="w-3.5 h-3.5 text-accent" />
                          <span className="text-ink-2">Data e Hora:</span>
                          <strong className="text-ink tabular-nums">{formatDate(item.created_at)}</strong>
                        </div>
                      </div>

                      {/* Resumo Textual */}
                      {item.resumo_alteracoes && (
                        <p className="text-sm text-ink-2 bg-surface border border-line rounded-lg p-2.5">
                          {item.resumo_alteracoes}
                        </p>
                      )}

                      {/* Botão de Expandir Alterações Detalhadas */}
                      {item.alteracoes && item.alteracoes.length > 0 && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => setExpandedVersionId(isExpanded ? null : item.id)}
                            className="text-sm text-accent hover:text-accent-strong font-semibold flex items-center gap-1 transition-colors"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="w-3.5 h-3.5" /> Ocultar detalhamento de campos ({item.alteracoes.length})
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" /> Ver campos gravados/ajustados ({item.alteracoes.length})
                              </>
                            )}
                          </button>

                          {/* Detalhamento Expandido */}
                          {isExpanded && (
                            <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-sunken p-3">
                              <table className="w-full text-left text-sm">
                                <thead>
                                  <tr className="border-b border-line text-xs text-ink-2 uppercase">
                                    <th className="py-1.5 px-2">Parâmetro / Campo</th>
                                    {item.tipo_acao !== 'CRIACAO' && (
                                      <th className="py-1.5 px-2">Valor Anterior</th>
                                    )}
                                    <th className="py-1.5 px-2">
                                      {item.tipo_acao === 'CRIACAO' ? 'Valor Cadastrado' : 'Novo Valor Ajustado'}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                  {item.alteracoes.map((alt, altIdx) => (
                                    <tr key={altIdx} className="hover:bg-sunken">
                                      <td className="py-2 px-2 font-medium text-ink-2">
                                        {alt.label || SETUP_FIELD_LABELS[alt.campo] || alt.campo}
                                      </td>
                                      {item.tipo_acao !== 'CRIACAO' && (
                                        <td className="py-2 px-2 text-ink-2">
                                          {formatValue(alt.valor_anterior)}
                                        </td>
                                      )}
                                      <td className="py-2 px-2 text-accent font-semibold">
                                        {formatValue(alt.valor_novo)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>

        {/* Footer do Modal */}
        <div className="p-4 sm:p-5 border-t border-line bg-sunken flex items-center justify-between shrink-0">
          <p className="text-xs text-ink-3">
            Total de revisões auditadas: <strong className="text-ink-2">{historico.length}</strong>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold text-ink-2 hover:text-ink bg-sunken hover:bg-line transition-all"
          >
            Fechar
          </button>
        </div>

      </div>

      {/* MODAL DE CONFIRMAÇÃO DE RESTAURAÇÃO */}
      {versionToRestore && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/50 animate-fade-in">
          <div className="w-full max-w-md bg-surface border-2 border-amber-300 rounded-xl p-6 space-y-4 shadow-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center gap-3 text-amber-800">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-semibold text-ink">Confirmar Restauração</h3>
            </div>

            <p className="text-sm text-ink-2 leading-relaxed">
              Você está prestes a restaurar a Ficha Técnica para a <strong className="text-amber-800">Versão {versionToRestore.versao}</strong>, gravada originalmente por <strong className="text-ink">{versionToRestore.usuario_nome}</strong> em <strong className="text-ink tabular-nums">{formatDate(versionToRestore.created_at)}</strong>.
            </p>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-sm text-amber-800">
              Os dados atuais da Ficha Técnica serão redefinidos com os valores desta versão anterior e uma nova revisão de auditoria será gerada registrando essa restauração.
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setVersionToRestore(null)}
                disabled={isProcessing}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-ink-2 hover:text-ink bg-sunken hover:bg-line transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                disabled={isProcessing}
                className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-amber-700 hover:bg-amber-800 transition-all flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                {isProcessing ? 'Restaurando...' : 'Sim, Restaurar Dados'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE VERSÃO INDIVIDUAL */}
      {versionToDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/50 animate-fade-in">
          <div className="w-full max-w-md bg-surface border-2 border-rose-300 rounded-xl p-6 space-y-4 shadow-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center gap-3 text-rose-800">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-semibold text-ink">Excluir Registro de Histórico</h3>
            </div>

            <p className="text-sm text-ink-2 leading-relaxed">
              Deseja realmente excluir permanentemente a <strong className="text-rose-800">Versão {versionToDelete.versao}</strong> gravada por <strong className="text-ink">{versionToDelete.usuario_nome}</strong> em <strong className="text-ink tabular-nums">{formatDate(versionToDelete.created_at)}</strong>?
            </p>

            <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-sm text-rose-800">
              Esta ação removerá este ponto da linha do tempo e não poderá ser desfeita. (Permitido apenas para Super Admin e Administrador).
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setVersionToDelete(null)}
                disabled={isProcessing}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-ink-2 hover:text-ink bg-sunken hover:bg-line transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteVersion}
                disabled={isProcessing}
                className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-rose-700 hover:bg-rose-800 transition-all flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                {isProcessing ? 'Excluindo...' : 'Sim, Excluir Registro'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE LIMPEZA TOTAL DE HISTÓRICO */}
      {isConfirmingClearAll && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/50 animate-fade-in">
          <div className="w-full max-w-md bg-surface border-2 border-rose-300 rounded-xl p-6 space-y-4 shadow-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center gap-3 text-rose-800">
              <ShieldAlert className="w-7 h-7 shrink-0" />
              <h3 className="text-base font-semibold text-ink">Limpar Todo o Histórico?</h3>
            </div>

            <p className="text-sm text-ink-2 leading-relaxed">
              Você está prestes a apagar <strong>todas as {historico.length} versões</strong> do histórico de auditoria do aviário <strong className="text-accent tabular-nums">{aviario.numero_instalacao}</strong> do produtor <strong className="text-ink uppercase">{aviario.produtor?.nome}</strong>.
            </p>

            <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-sm text-rose-800">
              ⚠️ <strong>Atenção:</strong> Todo o registro histórico deste aviário será permanentemente apagado. Esta ação é estritamente restrita a Administradores.
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmingClearAll(false)}
                disabled={isProcessing}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-ink-2 hover:text-ink bg-sunken hover:bg-line transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmClearAll}
                disabled={isProcessing}
                className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-rose-700 hover:bg-rose-800 transition-all flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                {isProcessing ? 'Limpando...' : 'Sim, Apagar Todo Histórico'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
