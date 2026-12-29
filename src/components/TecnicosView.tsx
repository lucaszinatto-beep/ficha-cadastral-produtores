import React, { useState, useMemo } from 'react';
import {
  UserCheck,
  Search,
  Home,
  Plus,
  Pencil,
  Trash2,
  Phone,
  Mail,
  Building,
  X,
  Check,
  AlertTriangle,
  Loader2,
  Users,
  ArrowRightLeft,
  ArrowRight
} from 'lucide-react';
import { Tecnico, Aviario, Produtor } from '../types/database';
import { createTecnico, updateTecnico, deleteTecnico, updateProdutorTecnico, checkAviarioSetupStatus } from '../services/dataService';
import { useCompany } from '../context/CompanyContext';

interface TecnicosViewProps {
  tecnicos: Tecnico[];
  aviarios: Aviario[];
  produtores: Produtor[];
  onSelectProdutorAndAviario: (produtorId: string, aviarioId?: string) => void;
  onRefresh?: () => Promise<void> | void;
  userLevel?: number;
}

export const TecnicosView: React.FC<TecnicosViewProps> = ({
  tecnicos,
  aviarios,
  produtores,
  onSelectProdutorAndAviario,
  onRefresh,
  userLevel = 10
}) => {
  const { currentCompany, currentUnit } = useCompany();
  const [filter, setFilter] = useState('');
  
  const defaultUnidade = currentCompany.slug === 'levo' && currentUnit ? currentUnit.id : currentCompany.nome;

  // Modal de Detalhamento de Produtores do Extensionista
  const [selectedTecnicoForDetail, setSelectedTecnicoForDetail] = useState<Tecnico | null>(null);
  const [searchProdutorTerm, setSearchProdutorTerm] = useState('');

  // Modal de Transferência de Produtor
  const [transferringProdutor, setTransferringProdutor] = useState<Produtor | null>(null);
  const [transferringAviarios, setTransferringAviarios] = useState<Aviario[]>([]);
  const [targetTecnicoId, setTargetTecnicoId] = useState<string>('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);

  // Modal de Cadastro / Edição
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingTecnico, setEditingTecnico] = useState<Tecnico | null>(null);
  const [formData, setFormData] = useState({
    nome: '',
    unidade: defaultUnidade,
    telefone: '',
    email: '',
    status: 'Ativo'
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Modal de Exclusão
  const [deletingTecnico, setDeletingTecnico] = useState<Tecnico | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Mensagem temporária de sucesso
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOpenDetailModal = (tecnico: Tecnico) => {
    setSelectedTecnicoForDetail(tecnico);
    setSearchProdutorTerm('');
  };

  const handleOpenTransferModal = (produtor: Produtor, produtorAviarios: Aviario[], e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTransferringProdutor(produtor);
    setTransferringAviarios(produtorAviarios);
    setTargetTecnicoId('');
    setTransferError(null);
  };

  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferringProdutor || !targetTecnicoId || !selectedTecnicoForDetail) {
      setTransferError('Selecione o novo extensionista responsável.');
      return;
    }

    setIsTransferring(true);
    setTransferError(null);

    try {
      const res = await updateProdutorTecnico(
        transferringProdutor.id,
        targetTecnicoId,
        currentCompany.id,
        'Usuário Painel'
      );

      const novoTec = tecnicos.find(t => t.id === targetTecnicoId);
      showToast(`Produtor "${transferringProdutor.nome}" transferido com sucesso para ${novoTec?.nome || 'o novo técnico'} (${res.aviariosAfetados} aviários)!`);
      
      setTransferringProdutor(null);
      setTransferringAviarios([]);
      setTargetTecnicoId('');

      if (onRefresh) {
        await onRefresh();
      }
    } catch (err: any) {
      console.error('Erro ao transferir produtor:', err);
      setTransferError(err?.message || 'Erro ao processar transferência no Supabase.');
    } finally {
      setIsTransferring(false);
    }
  };

  // Agrupamento de produtores atendidos pelo técnico selecionado no modal
  const detailProdutores = useMemo(() => {
    if (!selectedTecnicoForDetail) return [];
    
    const map = new Map<string, { produtor: Produtor; produtorAviarios: Aviario[]; setupsConcluidos: number }>();

    aviarios
      .filter(a => a.tecnico_id === selectedTecnicoForDetail.id)
      .forEach(a => {
        if (!a.produtor_id) return;
        if (!map.has(a.produtor_id)) {
          const prodObj = produtores.find(p => p.id === a.produtor_id) || a.produtor || ({ id: a.produtor_id, nome: 'Produtor Sem Nome' } as Produtor);
          map.set(a.produtor_id, {
            produtor: prodObj,
            produtorAviarios: [],
            setupsConcluidos: 0
          });
        }
        const item = map.get(a.produtor_id)!;
        item.produtorAviarios.push(a);
        const st = checkAviarioSetupStatus(a);
        if (st.isConcluido) {
          item.setupsConcluidos++;
        }
      });

    return Array.from(map.values()).sort((a, b) => a.produtor.nome.localeCompare(b.produtor.nome));
  }, [selectedTecnicoForDetail, aviarios, produtores]);

  const detailTotalAviarios = useMemo(() => {
    return detailProdutores.reduce((acc, curr) => acc + curr.produtorAviarios.length, 0);
  }, [detailProdutores]);

  const filteredDetailProdutores = useMemo(() => {
    if (!searchProdutorTerm.trim()) return detailProdutores;
    const q = searchProdutorTerm.toLowerCase().trim();
    return detailProdutores.filter(({ produtor, produtorAviarios }) => {
      const matchNome = produtor.nome.toLowerCase().includes(q);
      const matchMun = (produtor.municipio || '').toLowerCase().includes(q);
      const matchAv = produtorAviarios.some(av => av.numero_instalacao.toLowerCase().includes(q));
      return matchNome || matchMun || matchAv;
    });
  }, [detailProdutores, searchProdutorTerm]);

  const handleOpenCreateModal = () => {
    setEditingTecnico(null);
    setFormData({
      nome: '',
      unidade: defaultUnidade,
      telefone: '',
      email: '',
      status: 'Ativo'
    });
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (tecnico: Tecnico) => {
    setEditingTecnico(tecnico);
    setFormData({
      nome: tecnico.nome || '',
      unidade: tecnico.unidade || defaultUnidade,
      telefone: tecnico.telefone || '',
      email: tecnico.email || '',
      status: tecnico.status || 'Ativo'
    });
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nome.trim()) {
      setFormError('Por favor, informe o nome do extensionista.');
      return;
    }

    setIsSaving(true);
    setFormError(null);

    try {
      if (editingTecnico) {
        await updateTecnico(editingTecnico.id, {
          nome: formData.nome.trim(),
          unidade: formData.unidade.trim(),
          telefone: formData.telefone.trim() || null,
          email: formData.email.trim() || null,
          status: formData.status
        });
        showToast(`Extensionista "${formData.nome.trim()}" atualizado com sucesso!`);
      } else {
        await createTecnico({
          nome: formData.nome.trim(),
          unidade: formData.unidade.trim(),
          telefone: formData.telefone.trim() || null,
          email: formData.email.trim() || null,
          empresa_id: currentCompany.id
        });
        showToast(`Extensionista "${formData.nome.trim()}" cadastrado com sucesso!`);
      }

      setIsFormModalOpen(false);
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      console.error('Erro ao salvar extensionista:', err);
      setFormError(err?.message || 'Erro ao processar dados no banco Supabase.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingTecnico) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deleteTecnico(deletingTecnico.id);
      showToast(`Extensionista "${deletingTecnico.nome}" excluído com sucesso.`);
      setDeletingTecnico(null);
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      console.error('Erro ao excluir extensionista:', err);
      setDeleteError(err?.message || 'Erro ao excluir o registro.');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredTecnicos = tecnicos.filter(t =>
    t.nome.toLowerCase().includes(filter.toLowerCase()) ||
    (t.unidade && t.unidade.toLowerCase().includes(filter.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-24 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-emerald-700 text-white text-sm font-semibold px-4 py-3 rounded-lg shadow-2xl flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Ações */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-accent-soft text-accent border border-accent/30">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-ink">
              Extensionistas & Técnicos ({tecnicos.length})
            </h2>
            <p className="text-sm text-ink-2">
              Equipe técnica responsável pelo acompanhamento dos lotes e granjas {currentCompany.nome}.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 xl:shrink-0">
          {/* Campo de Busca */}
          <div className="w-full sm:w-64 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Buscar por nome ou unidade..."
              className="w-full min-h-11 pl-9 pr-3 py-2 text-sm rounded-lg bg-surface border border-line-strong text-ink placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40"
            />
          </div>

          {/* Botão Cadastrar Novo Extensionista (Level >= 50) */}
          {userLevel >= 50 && (
            <button
              onClick={handleOpenCreateModal}
              className="w-full sm:w-auto min-h-11 whitespace-nowrap flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm border border-transparent transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Extensionista</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid de Técnicos */}
      {filteredTecnicos.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-12 text-center text-ink-2">
          <UserCheck className="w-12 h-12 mx-auto text-ink-3 mb-3" />
          <p className="text-base font-semibold text-ink-2">Nenhum extensionista encontrado</p>
          <p className="text-sm text-ink-3 mt-1">
            {filter ? 'Tente ajustar sua busca ou cadastre um novo.' : 'Cadastre o primeiro extensionista usando o botão acima.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTecnicos.map((tecnico) => {
            const aviariosDoTecnico = aviarios.filter(a => a.tecnico_id === tecnico.id);
            const produtoresAtendidos = new Set(aviariosDoTecnico.map(a => a.produtor_id));

            return (
              <div
                key={tecnico.id}
                onClick={() => handleOpenDetailModal(tecnico)}
                className="bg-surface border border-line hover:border-accent/30 hover:bg-sunken rounded-xl p-5 transition-all group flex flex-col justify-between cursor-pointer"
                title={`Clique para ver os produtores vinculados a ${tecnico.nome}`}
              >
                <div>
                  {/* Top do Card: Nome, Unidade e Ações */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-ink group-hover:text-accent-strong transition-colors">
                        {tecnico.nome}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-0.5 text-xs text-ink-2">
                        <Building className="w-3 h-3 text-ink-3" />
                        <span>{tecnico.unidade || currentCompany.nome}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {/* Botão Editar (Level >= 50) */}
                      {userLevel >= 50 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEditModal(tecnico);
                          }}
                          title="Editar Extensionista"
                          className="shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg bg-sunken hover:bg-accent-soft text-ink-2 hover:text-accent-strong border border-line hover:border-accent/30 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Botão Excluir (Level >= 80) */}
                      {userLevel >= 80 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingTecnico(tecnico);
                          }}
                          title="Excluir Extensionista"
                          className="shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg bg-sunken hover:bg-rose-100 text-ink-2 hover:text-rose-800 border border-line hover:border-rose-300 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Contatos (se houver) */}
                  {(tecnico.telefone || tecnico.email) && (
                    <div className="flex flex-wrap gap-2 mb-3 pt-1 text-xs text-ink-2">
                      {tecnico.telefone && (
                        <div className="flex items-center gap-1 bg-sunken px-2 py-0.5 rounded-md border border-line">
                          <Phone className="w-2.5 h-2.5 text-accent" />
                          <span>{tecnico.telefone}</span>
                        </div>
                      )}
                      {tecnico.email && (
                        <div className="flex items-center gap-1 bg-sunken px-2 py-0.5 rounded-md border border-line">
                          <Mail className="w-2.5 h-2.5 text-accent" />
                          <span className="truncate max-w-[140px]" title={tecnico.email}>{tecnico.email}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Métricas e Aviários */}
                <div className="space-y-2 pt-3 border-t border-line text-sm text-ink-2">
                  <div className="flex justify-between items-center">
                    <span className="text-ink-3">Aviários Vinculados:</span>
                    <span className="px-2 py-0.5 rounded-full bg-accent-soft border border-accent/30 text-xs font-semibold text-accent">
                      {aviariosDoTecnico.length} {aviariosDoTecnico.length === 1 ? 'aviário' : 'aviários'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-ink-3">Produtores Atendidos:</span>
                    <span className="font-semibold text-ink">{produtoresAtendidos.size}</span>
                  </div>

                  {aviariosDoTecnico.length > 0 && (
                    <div className="pt-2">
                      <span className="text-xs font-semibold text-ink-3 block mb-1">
                        Alguns Aviários Vinculados:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {aviariosDoTecnico.slice(0, 6).map(a => (
                          <button
                            key={a.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectProdutorAndAviario(a.produtor_id, a.id);
                            }}
                            className="px-2 py-0.5 rounded bg-sunken hover:bg-accent-strong hover:text-white border border-line text-ink-2 hover:text-white text-xs tabular-nums transition-all flex items-center gap-1"
                          >
                            <Home className="w-2.5 h-2.5" />
                            <span>{a.produtor?.nome?.split(' ')[0]} - {a.numero_instalacao}</span>
                          </button>
                        ))}
                        {aviariosDoTecnico.length > 6 && (
                          <span className="text-xs text-ink-3 self-center">
                            +{aviariosDoTecnico.length - 6} outros
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Botão de Ação do Card para Detalhes */}
                  <div className="pt-3 mt-1 border-t border-line flex items-center justify-between text-sm text-accent group-hover:text-accent-strong font-semibold transition-colors">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      <span>Ver {produtoresAtendidos.size} {produtoresAtendidos.size === 1 ? 'produtor' : 'produtores'} vinculados</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE CADASTRO / EDIÇÃO DE EXTENSIONISTA                               */}
      {/* ========================================================================= */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 animate-fade-in">
          <div className="bg-surface border border-line rounded-xl w-full max-w-md shadow-2xl animate-scale-up max-h-[calc(100dvh-2rem)] overflow-y-auto">
            
            {/* Header Modal */}
            <div className="px-6 py-4 bg-sunken border-b border-line flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-accent-soft text-accent border border-accent/30">
                  {editingTecnico ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </div>
                <h3 className="text-base font-semibold text-ink">
                  {editingTecnico ? 'Editar Extensionista' : 'Cadastrar Extensionista'}
                </h3>
              </div>
              <button
                onClick={() => setIsFormModalOpen(false)}
                className="text-ink-2 hover:text-ink shrink-0 w-11 h-11 flex items-center justify-center rounded-lg hover:bg-line transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Formulário */}
            <form onSubmit={handleSaveForm} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-800" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Nome */}
              <div>
                <label className="block text-sm font-semibold text-ink-2 mb-1">
                  Nome Completo <span className="text-rose-800">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: BRUNO FAGANELLO"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40 uppercase"
                />
              </div>

              {/* Unidade */}
              <div>
                <label className="block text-sm font-semibold text-ink-2 mb-1">
                  Unidade / Polo
                </label>
                <input
                  type="text"
                  placeholder={`Ex: ${currentCompany.nome}`}
                  value={formData.unidade}
                  onChange={(e) => setFormData({ ...formData, unidade: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40"
                />
              </div>

              {/* Telefone & E-mail */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">
                    Telefone / WhatsApp
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: (67) 99999-0000"
                    value={formData.telefone}
                    onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">
                    E-mail
                  </label>
                  <input
                    type="email"
                    placeholder="Ex: tecnico@bello.com.br"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
              </div>

              {/* Ações do Modal */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-semibold text-ink-2 hover:text-ink rounded-lg hover:bg-sunken transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm border border-transparent transition-all disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{editingTecnico ? 'Atualizar' : 'Salvar Extensionista'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO                                          */}
      {/* ========================================================================= */}
      {deletingTecnico && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 animate-fade-in">
          <div className="bg-surface border border-line rounded-xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-scale-up max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center gap-3 text-rose-800">
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-300">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-ink">Excluir Extensionista</h3>
                <p className="text-sm text-ink-2">Ação irreversível no banco de dados.</p>
              </div>
            </div>

            <p className="text-sm text-ink-2">
              Deseja realmente remover o extensionista <strong className="text-ink uppercase">{deletingTecnico.nome}</strong>?
            </p>

            {aviarios.filter(a => a.tecnico_id === deletingTecnico.id).length > 0 && (
              <div className="p-3 rounded-lg bg-accent-soft border border-accent/30 text-accent text-sm">
                ⚠️ Este técnico possui <strong>{aviarios.filter(a => a.tecnico_id === deletingTecnico.id).length} aviários</strong> vinculados. Ao excluir, esses aviários continuarão cadastrados mas ficarão sem técnico atribuído.
              </div>
            )}

            {deleteError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-sm">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingTecnico(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-semibold text-ink-2 hover:text-ink rounded-lg hover:bg-sunken transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold text-sm border border-transparent transition-all disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Excluindo...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirmar Exclusão</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: RELAÇÃO COMPLETA DE PRODUTORES VINCULADOS AO EXTENSIONISTA          */}
      {/* ========================================================================= */}
      {selectedTecnicoForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-ink/50 animate-fade-in no-print">
          <div className="bg-surface border border-line rounded-xl w-full max-w-4xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden animate-scale-up">
            
            {/* Header do Modal */}
            <div className="px-6 py-5 bg-accent-soft border-b border-line flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-accent-soft text-accent border border-accent/30">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold text-ink">
                      {selectedTecnicoForDetail.nome}
                    </h3>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sunken border border-line text-ink-2">
                      {selectedTecnicoForDetail.unidade || currentCompany.nome}
                    </span>
                  </div>
                  <p className="text-sm text-ink-2 mt-0.5">
                    Relação completa de produtores e aviários atendidos por este extensionista
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTecnicoForDetail(null)}
                className="p-2 rounded-lg text-ink-2 hover:text-ink hover:bg-sunken border border-transparent hover:border-line-strong transition-colors"
                title="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Barra de Busca e Métricas */}
            <div className="p-5 border-b border-line bg-sunken flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
                <input
                  type="text"
                  value={searchProdutorTerm}
                  onChange={(e) => setSearchProdutorTerm(e.target.value)}
                  placeholder="Pesquisar produtor por nome ou município..."
                  className="w-full min-h-11 pl-9 pr-3 py-2 text-sm rounded-lg bg-surface border border-line-strong text-ink placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40"
                />
              </div>

              <div className="flex items-center gap-2 text-sm">
                <span className="px-3 py-1.5 rounded-lg bg-sunken border border-line text-ink-2 tabular-nums">
                  Produtores: <strong className="text-ink">{detailProdutores.length}</strong>
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-sunken border border-line text-ink-2 tabular-nums">
                  Aviários: <strong className="text-accent">{detailTotalAviarios}</strong>
                </span>
              </div>
            </div>

            {/* Lista de Produtores */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {filteredDetailProdutores.length === 0 ? (
                <div className="text-center py-12 text-ink-3 text-sm">
                  <Users className="w-10 h-10 mx-auto mb-2 text-ink-3 opacity-60" />
                  <p className="font-semibold text-ink-2">Nenhum produtor encontrado com os critérios de busca.</p>
                </div>
              ) : (
                filteredDetailProdutores.map(({ produtor, produtorAviarios, setupsConcluidos }) => (
                  <div
                    key={produtor.id}
                    className="p-4 rounded-xl bg-sunken border border-line hover:border-line-strong flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-ink">
                          {produtor.nome}
                        </span>
                        {produtor.municipio && (
                          <span className="text-xs text-ink-2 px-2 py-0.5 rounded bg-surface border border-line">
                            {produtor.municipio}
                          </span>
                        )}
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-accent-soft border border-accent/30 text-accent tabular-nums">
                          {produtorAviarios.length} {produtorAviarios.length === 1 ? 'aviário' : 'aviários'}
                        </span>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border tabular-nums ${
                          setupsConcluidos === produtorAviarios.length && produtorAviarios.length > 0
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : setupsConcluidos > 0
                            ? 'bg-accent-soft border-accent/30 text-accent'
                            : 'bg-sunken border-line text-ink-2'
                        }`}>
                          {setupsConcluidos}/{produtorAviarios.length} setups
                        </span>
                      </div>

                      {/* Lista de aviários */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-xs font-semibold text-ink-3">Aviários:</span>
                        {produtorAviarios.map(av => (
                          <button
                            key={av.id}
                            type="button"
                            onClick={() => {
                              onSelectProdutorAndAviario(produtor.id, av.id);
                              setSelectedTecnicoForDetail(null);
                            }}
                            title="Abrir Ficha deste Aviário"
                            className="px-2 py-0.5 rounded-md bg-surface hover:bg-accent-strong hover:text-white border border-line text-xs tabular-nums text-ink-2 transition-colors flex items-center gap-1"
                          >
                            <Home className="w-2.5 h-2.5 text-ink-3" />
                            <span>Inst. {av.numero_instalacao}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Botão Transferir Extensionista (Level >= 50) */}
                    {userLevel >= 50 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleOpenTransferModal(produtor, produtorAviarios, e)}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-soft hover:bg-accent-soft text-accent border border-accent/30 hover:border-accent/30 text-sm font-semibold transition-all whitespace-nowrap cursor-pointer"
                          title="Alterar extensionista responsável por todos os aviários deste produtor"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          <span>Alterar Extensionista</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Footer do Modal */}
            <div className="px-6 py-4 bg-sunken border-t border-line flex items-center justify-between text-sm text-ink-2">
              <span className="text-xs">
                ℹ️ A alteração do extensionista atualiza automaticamente todos os aviários do produtor sem perder fichas ou fotos.
              </span>
              <button
                type="button"
                onClick={() => setSelectedTecnicoForDetail(null)}
                className="px-4 py-2 rounded-lg bg-sunken hover:bg-line text-ink font-medium text-sm transition-colors"
              >
                Fechar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: TRANSFERÊNCIA DE EXTENSIONISTA DE UM PRODUTOR                       */}
      {/* ========================================================================= */}
      {transferringProdutor && selectedTecnicoForDetail && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/50 animate-fade-in no-print">
          <div className="bg-surface border border-line rounded-xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-scale-up max-h-[calc(100dvh-2rem)] overflow-y-auto">
            
            <div className="flex items-center gap-3 text-accent">
              <div className="p-3 rounded-xl bg-accent-soft border border-accent/30">
                <ArrowRightLeft className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-ink">Transferir Produtor</h3>
                <p className="text-sm text-ink-2">Alterar extensionista responsável</p>
              </div>
            </div>

            <div className="space-y-3 py-2 text-sm">
              <div className="p-3.5 rounded-lg bg-sunken border border-line space-y-1">
                <div className="text-ink-2 text-xs">Produtor:</div>
                <div className="text-sm font-semibold text-ink">{transferringProdutor.nome}</div>
                <div className="text-xs text-ink-2">
                  Total de aviários a transferir: <strong className="text-accent tabular-nums">{transferringAviarios.length}</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-sunken border border-line space-y-1">
                <div className="text-ink-2 text-xs">Extensionista Atual:</div>
                <div className="text-sm font-semibold text-rose-800">{selectedTecnicoForDetail.nome}</div>
              </div>

              <form onSubmit={handleConfirmTransfer} className="space-y-4 pt-1">
                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1.5">
                    Novo Extensionista Responsável *
                  </label>
                  <select
                    value={targetTecnicoId}
                    onChange={(e) => setTargetTecnicoId(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg bg-surface border border-line-strong text-ink focus:outline-none focus:ring-2 focus:ring-accent/40"
                    required
                  >
                    <option value="">Selecione o novo extensionista...</option>
                    {tecnicos
                      .filter(t => t.id !== selectedTecnicoForDetail.id && t.status !== 'Inativo')
                      .map(t => (
                        <option key={t.id} value={t.id}>
                          {t.nome} ({t.unidade || currentCompany.nome})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="p-3 rounded-lg bg-accent-soft border border-accent/30 text-accent text-xs leading-relaxed">
                  🛡️ <strong>Segurança e Preservação:</strong> Todos os <strong>{transferringAviarios.length} aviários</strong> deste produtor serão transferidos para o novo extensionista. Fichas técnicas, fotos anexadas, medições e históricos serão integralmente preservados.
                </div>

                {transferError && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-sm">
                    {transferError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTransferringProdutor(null);
                      setTransferringAviarios([]);
                      setTargetTecnicoId('');
                    }}
                    disabled={isTransferring}
                    className="px-4 py-2 text-sm font-semibold text-ink-2 hover:text-ink rounded-lg hover:bg-sunken transition-colors"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={isTransferring || !targetTecnicoId}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold text-sm border border-transparent transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {isTransferring ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Transferindo...</span>
                      </>
                    ) : (
                      <>
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>Confirmar Transferência</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
