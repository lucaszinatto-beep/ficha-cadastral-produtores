import React, { useState, useMemo } from 'react';
import { 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  Search, 
  Home, 
  User, 
  Wrench, 
  ChevronDown, 
  ChevronUp, 
  ArrowRight, 
  Sliders,
  Camera,
  Layers
} from 'lucide-react';
import { Produtor, Aviario, Tecnico } from '../types/database';
import { calculateProdutoresSetupStats } from '../services/dataService';
import { useCompany } from '../context/CompanyContext';

interface SetupStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'concluidos' | 'pendentes';
  produtores: Produtor[];
  aviarios: Aviario[];
  tecnicos?: Tecnico[];
  onSelectProdutorAndAviario: (produtorId: string, aviarioId?: string) => void;
}

export const SetupStatusModal: React.FC<SetupStatusModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'concluidos',
  produtores,
  aviarios,
  onSelectProdutorAndAviario
}) => {
  const { currentCompany, currentUnit } = useCompany();
  const [activeTab, setActiveTab] = useState<'concluidos' | 'pendentes'>(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Set de produtores expandidos na aba de pendentes
  const [expandedProdutorIds, setExpandedProdutorIds] = useState<Set<string>>(new Set());

  // Atualiza a aba inicial sempre que o modal abrir
  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setSearchTerm('');
    }
  }, [isOpen, initialTab]);

  // Cálculo centralizado das métricas e listas
  const stats = useMemo(() => {
    return calculateProdutoresSetupStats(produtores, aviarios);
  }, [produtores, aviarios]);

  // Filtro de busca na lista ativa
  const filteredList = useMemo(() => {
    let list: typeof stats.concluidosList = [];
    if (activeTab === 'concluidos') {
      list = stats.concluidosList;
    } else {
      // Na aba de pendentes, incluir os que não têm nenhum setup e também produtores com aviários pendentes residuais
      const parciais = stats.concluidosList.filter(c => c.aviariosPendentes > 0);
      list = [...stats.pendentesList, ...parciais];
    }
    
    if (!searchTerm.trim()) return list;

    const q = searchTerm.toLowerCase().trim();
    return list.filter(item => {
      const matchNome = item.produtor.nome.toLowerCase().includes(q);
      const matchMunicipio = (item.produtor.municipio || '').toLowerCase().includes(q);
      const matchTecnico = (item.tecnicoNome || '').toLowerCase().includes(q);
      const matchAviario = item.aviariosStatus.some(av => 
        av.aviario.numero_instalacao.toLowerCase().includes(q)
      );
      return matchNome || matchMunicipio || matchTecnico || matchAviario;
    });
  }, [activeTab, stats, searchTerm]);

  if (!isOpen) return null;

  const toggleExpandProdutor = (produtorId: string) => {
    setExpandedProdutorIds(prev => {
      const next = new Set(prev);
      if (next.has(produtorId)) {
        next.delete(produtorId);
      } else {
        next.add(produtorId);
      }
      return next;
    });
  };

  const handleOpenFicha = (produtorId: string, aviarioId?: string) => {
    onSelectProdutorAndAviario(produtorId, aviarioId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-ink/50 animate-fade-in no-print">
      <div className="bg-surface border border-line rounded-xl w-full max-w-5xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden animate-scale-up">
        
        {/* ========================================================================= */}
        {/* HEADER DO MODAL COM RESUMO GERAL                                          */}
        {/* ========================================================================= */}
        <div className="px-5 sm:px-6 py-4 bg-surface border-b border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="hidden sm:block p-2.5 rounded-xl bg-accent-soft text-accent border border-accent/30">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-ink">
                  Status de Cadastro de Setups dos Produtores
                </h3>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full uppercase border bg-accent-soft text-accent border-accent/30">
                  {currentCompany.nome}{currentUnit ? ` • ${currentUnit.nome}` : ''}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-ink-2 mt-0.5">
                Acompanhamento dinâmico de produtores com setup concluído vs. pendente
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-ink-2 hover:text-ink shrink-0 w-11 h-11 flex items-center justify-center rounded-lg hover:bg-sunken transition-colors cursor-pointer"
            title="Fechar Janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ========================================================================= */}
        {/* CARDS INDICADORES RESUMO (Exatamente conforme regra de cálculo)           */}
        {/* ========================================================================= */}
        <div className="p-4 sm:p-5 border-b border-line bg-sunken">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            
            {/* CARD 1: TOTAL DE PRODUTORES */}
            <div className="p-3.5 rounded-xl bg-surface border border-line flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-ink-2 block">
                  Total de Produtores
                </span>
                <span className="text-xl font-semibold text-ink tabular-nums mt-0.5 block">
                  {stats.totalProdutores}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-sunken text-ink-2">
                <User className="w-4 h-4" />
              </div>
            </div>

            {/* CARD 2: PRODUTORES COM SETUP */}
            <div 
              onClick={() => setActiveTab('concluidos')}
              className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                activeTab === 'concluidos'
                  ? 'bg-emerald-50 border-emerald-300 ring-1 ring-emerald-600/40'
                  : 'bg-surface border-line hover:border-line-strong'
              }`}
            >
              <div>
                <span className="text-xs font-semibold text-emerald-800 block">
                  Produtores com Setup
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-xl font-semibold text-ink tabular-nums">
                    {stats.produtoresComSetup} <span className="text-sm text-ink-2 font-normal">/ {stats.totalProdutores}</span>
                  </span>
                  <span className="text-sm font-semibold text-emerald-800 tabular-nums bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-300">
                    {stats.percentualComSetup.toFixed(2)}%
                  </span>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>

            {/* CARD 3: PRODUTORES PENDENTES */}
            <div 
              onClick={() => setActiveTab('pendentes')}
              className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                activeTab === 'pendentes'
                  ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-600/40'
                  : 'bg-surface border-line hover:border-line-strong'
              }`}
            >
              <div>
                <span className="text-xs font-semibold text-amber-800 block">
                  Faltam Cadastrar (Pendentes)
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-xl font-semibold text-ink tabular-nums">
                    {stats.produtoresPendentes}
                  </span>
                  <span className="text-sm font-semibold text-amber-800 tabular-nums bg-amber-50 px-1.5 py-0.5 rounded border border-amber-300">
                    {stats.percentualPendente.toFixed(2)}%
                  </span>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-300">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>

          </div>
        </div>

        {/* ========================================================================= */}
        {/* BARRA DE CONTROLE: ABAS & BUSCA                                           */}
        {/* ========================================================================= */}
        <div className="p-4 bg-surface border-b border-line flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          
          {/* Navegação entre as duas abas solicitadas */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 bg-sunken p-1 rounded-xl border border-line">
            <button
              type="button"
              onClick={() => setActiveTab('concluidos')}
              className={`flex items-center justify-center gap-2 px-2 sm:px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                activeTab === 'concluidos'
                  ? 'bg-emerald-700 text-white'
                  : 'text-ink-2 hover:text-ink hover:bg-sunken'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span><span className="hidden sm:inline">Setups </span>Cadastrados</span>
              <span className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums ${
                activeTab === 'concluidos' ? 'bg-emerald-700 text-white' : 'bg-sunken text-ink-2'
              }`}>
                {stats.concluidosList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pendentes')}
              className={`flex items-center justify-center gap-2 px-2 sm:px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                activeTab === 'pendentes'
                  ? 'bg-amber-700 text-white'
                  : 'text-ink-2 hover:text-ink hover:bg-sunken'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span><span className="hidden sm:inline">Setups </span>Pendentes</span>
              <span className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums ${
                activeTab === 'pendentes' ? 'bg-amber-700 text-white' : 'bg-sunken text-ink-2'
              }`}>
                {stats.pendentesList.length}
              </span>
            </button>
          </div>

          {/* Campo de Busca Rápida */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrar por produtor, aviário..."
              className="w-full pl-8 pr-7 py-2 rounded-lg bg-surface border border-line-strong text-sm text-ink placeholder-ink-3 focus:outline-none focus:ring-1 focus:ring-accent/40"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-0 top-1/2 -translate-y-1/2 px-3 text-ink-2 hover:text-ink text-sm"
              >
                ✕
              </button>
            )}
          </div>

        </div>

        {/* ========================================================================= */}
        {/* CORPO DA LISTAGEM (Scrollável)                                            */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 custom-scrollbar">
          
          {filteredList.length === 0 ? (
            <div className="py-16 text-center text-ink-2 space-y-2">
              <Home className="w-10 h-10 text-ink-3 mx-auto" />
              <p className="text-sm font-semibold">Nenhum produtor encontrado nesta categoria.</p>
              {searchTerm && (
                <p className="text-sm text-ink-3">Tente ajustar o termo de pesquisa digitado.</p>
              )}
            </div>
          ) : activeTab === 'concluidos' ? (
            
            /* ===================================================================== */
            /* ABA 1: SETUPS CADASTRADOS                                             */
            /* ===================================================================== */
            <div className="space-y-2.5">
              {filteredList.map((item) => {
                const firstAviarioId = item.aviariosStatus[0]?.aviario.id;

                return (
                  <div
                    key={item.produtor.id}
                    className="p-4 rounded-xl bg-sunken border border-line hover:border-line-strong transition-all flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-ink uppercase">
                          {item.produtor.nome}
                        </span>
                        {item.produtor.municipio && (
                          <span className="text-xs text-ink-2">
                            • {item.produtor.municipio}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
                        <div className="flex items-center gap-1.5">
                          <Wrench className="w-3.5 h-3.5 text-amber-800" />
                          <span>Técnico: <strong className="text-ink">{item.tecnicoNome}</strong></span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Home className="w-3.5 h-3.5 text-accent" />
                          <span>Aviários: <strong className="text-ink">{item.totalAviarios}</strong></span>
                        </div>
                      </div>

                      {/* Lista de aviários cadastrados com badges de fotos */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {item.aviariosStatus.map(avStatus => (
                          <span
                            key={avStatus.aviario.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-surface border border-line text-ink"
                          >
                            <span>Aviário {avStatus.aviario.numero_instalacao}</span>
                            <span className="text-emerald-800 tabular-nums">✓</span>
                            {avStatus.fotosCount > 0 && (
                              <span className="text-xs text-accent flex items-center gap-0.5 ml-0.5">
                                <Camera className="w-2.5 h-2.5" /> {avStatus.fotosCount}
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end md:self-center shrink-0">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Concluído</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => handleOpenFicha(item.produtor.id, firstAviarioId)}
                        className="px-3.5 py-1.5 rounded-lg bg-accent-soft hover:bg-accent-soft text-accent hover:text-ink border border-accent/30 text-sm font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Abrir Ficha</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

          ) : (
            
            /* ===================================================================== */
            /* ABA 2: SETUPS PENDENTES (Com Detalhamento Específico ao Clicar)        */
            /* ===================================================================== */
            <div className="space-y-3">
              {filteredList.map((item) => {
                const isExpanded = expandedProdutorIds.has(item.produtor.id);

                return (
                  <div
                    key={item.produtor.id}
                    className="rounded-xl bg-sunken border border-amber-300 hover:border-amber-300 transition-all overflow-hidden"
                  >
                    {/* Linha Principal Clicável (Abre/Fecha Detalhamento dos Pendentes) */}
                    <div
                      onClick={() => toggleExpandProdutor(item.produtor.id)}
                      className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer hover:bg-sunken transition-colors"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-ink uppercase">
                            {item.produtor.nome}
                          </span>
                          {item.produtor.municipio && (
                            <span className="text-xs text-ink-2">
                              • {item.produtor.municipio}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
                          <div className="flex items-center gap-1.5">
                            <Wrench className="w-3.5 h-3.5 text-amber-800" />
                            <span>Técnico: <strong className="text-ink">{item.tecnicoNome}</strong></span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Home className="w-3.5 h-3.5 text-accent" />
                            <span>Total de Aviários: <strong className="text-ink tabular-nums">{item.totalAviarios}</strong></span>
                            {item.aviariosPendentes > 0 && (
                              <span className="text-amber-800 font-semibold ml-1">
                                ({item.aviariosPendentes} pendente{item.aviariosPendentes > 1 ? 's' : ''})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end md:self-center shrink-0">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-amber-50 text-amber-800 border border-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Pendente de Setup</span>
                        </span>

                        <div className="flex items-center gap-1 text-sm text-ink-2 hover:text-ink font-semibold">
                          <span>{isExpanded ? 'Recolher' : 'Ver Detalhes'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-amber-800" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-ink-2" />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ============================================================= */}
                    {/* DETALHAMENTO DO PRODUTOR PENDENTE (Conforme Item 4 do Escopo) */}
                    {/* ============================================================= */}
                    {isExpanded && (
                      <div className="p-4 bg-surface border-t border-line space-y-3 animate-in fade-in duration-150">
                        <div className="text-sm font-semibold text-ink-2 flex items-center justify-between border-b border-line pb-2">
                          <span className="flex items-center gap-1.5 text-amber-800">
                            <Sliders className="w-3.5 h-3.5" /> Detalhamento dos Aviários do Produtor
                          </span>
                          <span className="text-xs text-ink-2 font-normal">
                            Clique em "Cadastrar Setup" para abrir e preencher a ficha
                          </span>
                        </div>

                        {item.aviariosStatus.length === 0 ? (
                          <div className="text-sm text-ink-3 italic py-2">
                            Nenhum aviário cadastrado para este produtor.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {item.aviariosStatus.map((avStatus) => {
                              const isAvConcluido = avStatus.isConcluido;

                              return (
                                <div
                                  key={avStatus.aviario.id}
                                  className={`p-3 rounded-lg border flex items-center justify-between gap-2.5 transition-all ${
                                    isAvConcluido
                                      ? 'bg-sunken border-line text-ink-2'
                                      : 'bg-amber-50 border-amber-300 text-amber-800'
                                  }`}
                                >
                                  <div className="space-y-0.5 truncate flex-1">
                                    <div className="flex items-center gap-1.5 font-semibold text-sm text-ink">
                                      <Home className="w-3.5 h-3.5 text-accent shrink-0" />
                                      <span className="truncate">Aviário {avStatus.aviario.numero_instalacao}</span>
                                    </div>
                                    
                                    <div className="text-xs">
                                      {isAvConcluido ? (
                                        <span className="text-emerald-800 font-semibold flex items-center gap-1">
                                          <CheckCircle2 className="w-3 h-3" /> Setup Concluído
                                          {avStatus.fotosCount > 0 && ` (${avStatus.fotosCount} fotos)`}
                                        </span>
                                      ) : (
                                        <span className="text-amber-800 font-semibold flex items-center gap-1">
                                          <AlertTriangle className="w-3 h-3 text-amber-800 shrink-0" />
                                          <span className="truncate">{avStatus.motivoPendente || 'Pendente de Setup'}</span>
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleOpenFicha(item.produtor.id, avStatus.aviario.id)}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                                      isAvConcluido
                                        ? 'bg-sunken hover:bg-line text-ink-2'
                                        : 'bg-amber-700 hover:bg-amber-800 text-white'
                                    }`}
                                  >
                                    <span>{isAvConcluido ? 'Ver Setup' : 'Cadastrar Setup'}</span>
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                  </div>
                );
              })}
            </div>

          )}

        </div>

        {/* ========================================================================= */}
        {/* FOOTER DO MODAL                                                           */}
        {/* ========================================================================= */}
        <div className="px-6 py-3.5 bg-surface border-t border-line flex items-center justify-between text-sm text-ink-3">
          <span>
            {stats.totalProdutores} produtores cadastrados em {currentCompany.nome}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-sunken hover:bg-line text-ink text-sm font-semibold transition-all cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};
