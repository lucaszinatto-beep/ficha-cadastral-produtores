import React, { useState } from 'react';
import {
  Users,
  Search,
  Home,
  ArrowUpRight,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Phone,
  Mail,
  X,
  Check,
  AlertTriangle,
  Loader2,
  PlusCircle,
  Hash,
  FileSpreadsheet
} from 'lucide-react';
import { Produtor, Aviario, Tecnico } from '../types/database';
import {
  createProdutor,
  updateProdutor,
  deleteProdutor,
  createAviario
} from '../services/dataService';
import { exportRelatorioSetups } from '../services/relatorioService';
import { useCompany } from '../context/CompanyContext';

interface ProdutoresViewProps {
  produtores: Produtor[];
  aviarios: Aviario[];
  tecnicos?: Tecnico[];
  onSelectProdutorAndAviario: (produtorId: string, aviarioId?: string) => void;
  onRefresh?: () => Promise<void> | void;
  userLevel?: number;
}

export const ProdutoresView: React.FC<ProdutoresViewProps> = ({
  produtores,
  aviarios,
  tecnicos = [],
  onSelectProdutorAndAviario,
  onRefresh,
  userLevel = 10
}) => {
  const { currentCompany, currentUnit } = useCompany();
  const [filter, setFilter] = useState('');

  // Modal de Produtor (Cadastro / Edição)
  const [isProdutorModalOpen, setIsProdutorModalOpen] = useState(false);
  const [editingProdutor, setEditingProdutor] = useState<Produtor | null>(null);
  const [produtorForm, setProdutorForm] = useState({
    nome: '',
    municipio: '',
    codigo_avicultor: '',
    telefone: '',
    email: '',
    aviariosInput: '' // Ex: "1, 2, 3" para criar múltiplos de uma vez
  });
  const [produtorError, setProdutorError] = useState<string | null>(null);
  const [isSavingProdutor, setIsSavingProdutor] = useState(false);

  // Modal de Adicionar Aviário a Produtor Existente
  const [isAddAviarioModalOpen, setIsAddAviarioModalOpen] = useState(false);
  const [targetProdutorForAviario, setTargetProdutorForAviario] = useState<Produtor | null>(null);
  const [newAviarioNumero, setNewAviarioNumero] = useState('');
  const [newAviarioTecnicoId, setNewAviarioTecnicoId] = useState('');
  const [aviarioError, setAviarioError] = useState<string | null>(null);
  const [isSavingAviario, setIsSavingAviario] = useState(false);

  // Modal de Exclusão de Produtor
  const [deletingProdutor, setDeletingProdutor] = useState<Produtor | null>(null);
  const [isDeletingProdutor, setIsDeletingProdutor] = useState(false);
  const [deleteProdutorError, setDeleteProdutorError] = useState<string | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Abrir modal de criação de produtor
  const handleOpenCreateProdutor = () => {
    setEditingProdutor(null);
    setProdutorForm({
      nome: '',
      municipio: '',
      codigo_avicultor: '',
      telefone: '',
      email: '',
      aviariosInput: '1'
    });
    setProdutorError(null);
    setIsProdutorModalOpen(true);
  };

  // Abrir modal de edição de produtor
  const handleOpenEditProdutor = (produtor: Produtor) => {
    setEditingProdutor(produtor);
    setProdutorForm({
      nome: produtor.nome || '',
      municipio: produtor.municipio || '',
      codigo_avicultor: produtor.codigo_avicultor || '',
      telefone: produtor.telefone || '',
      email: produtor.email || '',
      aviariosInput: ''
    });
    setProdutorError(null);
    setIsProdutorModalOpen(true);
  };

  // Salvar Produtor (Criar ou Atualizar)
  const handleSaveProdutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!produtorForm.nome.trim()) {
      setProdutorError('O nome do produtor é obrigatório.');
      return;
    }

    setIsSavingProdutor(true);
    setProdutorError(null);

    try {
      if (editingProdutor) {
        await updateProdutor(editingProdutor.id, {
          nome: produtorForm.nome.trim(),
          municipio: produtorForm.municipio.trim() || null,
          codigo_avicultor: produtorForm.codigo_avicultor.trim() || null,
          telefone: produtorForm.telefone.trim() || null,
          email: produtorForm.email.trim() || null
        });
        showToast(`Produtor "${produtorForm.nome.trim()}" atualizado com sucesso!`);
      } else {
        // Parse dos aviários iniciais digitados (ex: "1, 2, 3")
        const initialAviarios = produtorForm.aviariosInput
          ? produtorForm.aviariosInput
              .split(',')
              .map(s => s.trim())
              .filter(Boolean)
              .map(numero => ({ numero }))
          : [{ numero: '1' }];

        await createProdutor({
          nome: produtorForm.nome.trim(),
          municipio: produtorForm.municipio.trim() || null,
          codigo_avicultor: produtorForm.codigo_avicultor.trim() || null,
          telefone: produtorForm.telefone.trim() || null,
          email: produtorForm.email.trim() || null,
          aviariosIniciais: initialAviarios,
          empresa_id: currentCompany.id,
          unidade: currentCompany.slug === 'levo' ? currentUnit?.id : null
        });
        showToast(`Produtor "${produtorForm.nome.trim()}" cadastrado com sucesso!`);
      }

      setIsProdutorModalOpen(false);
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      console.error('Erro ao salvar produtor:', err);
      setProdutorError(err?.message || 'Erro ao processar dados no banco Supabase.');
    } finally {
      setIsSavingProdutor(false);
    }
  };

  // Salvar Novo Aviário para Produtor
  const handleSaveNewAviario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetProdutorForAviario) return;
    if (!newAviarioNumero.trim()) {
      setAviarioError('Informe o número ou identificação da instalação/aviário.');
      return;
    }

    setIsSavingAviario(true);
    setAviarioError(null);

    try {
      await createAviario(
        targetProdutorForAviario.id,
        newAviarioNumero.trim(),
        newAviarioTecnicoId || null,
        currentCompany.id,
        currentCompany.slug === 'levo' ? currentUnit?.id : null
      );
      showToast(`Aviário ${newAviarioNumero.trim()} cadastrado para ${targetProdutorForAviario.nome}!`);
      setIsAddAviarioModalOpen(false);
      setNewAviarioNumero('');
      setNewAviarioTecnicoId('');
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      console.error('Erro ao criar aviário:', err);
      setAviarioError(err?.message || 'Erro ao salvar aviário no banco.');
    } finally {
      setIsSavingAviario(false);
    }
  };

  // Excluir Produtor
  const handleDeleteProdutor = async () => {
    if (!deletingProdutor) return;

    setIsDeletingProdutor(true);
    setDeleteProdutorError(null);

    try {
      await deleteProdutor(deletingProdutor.id);
      showToast(`Produtor "${deletingProdutor.nome}" removido com sucesso.`);
      setDeletingProdutor(null);
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      console.error('Erro ao excluir produtor:', err);
      setDeleteProdutorError(err?.message || 'Erro ao excluir produtor.');
    } finally {
      setIsDeletingProdutor(false);
    }
  };

  const filteredProdutores = produtores.filter(p => 
    p.nome.toLowerCase().includes(filter.toLowerCase()) ||
    (p.municipio && p.municipio.toLowerCase().includes(filter.toLowerCase())) ||
    (p.codigo_avicultor && p.codigo_avicultor.toLowerCase().includes(filter.toLowerCase()))
  );

  // Relatório Excel: uma linha por aviário dos produtores exibidos (respeita a busca)
  const totalAviariosRelatorio = aviarios.filter(a => filteredProdutores.some(p => p.id === a.produtor_id)).length;

  const handleExportRelatorio = () => {
    const nome = currentUnit ? `${currentCompany.nome} ${currentUnit.nome}` : currentCompany.nome;
    const total = exportRelatorioSetups(filteredProdutores, aviarios, nome);
    showToast(`Relatório gerado com ${total} ${total === 1 ? 'aviário' : 'aviários'}.`);
  };

  return (
    <div className="space-y-6">
      
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-24 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-emerald-700 text-white text-sm font-semibold px-4 py-3 rounded-lg shadow-2xl flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Ações Globais */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4 bg-surface border border-line rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-accent-soft text-accent border border-accent/30">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-ink flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Produtores Cadastrados</span>
              <span className="text-sm font-normal text-ink-2 tabular-nums">({produtores.length})</span>
              <span className="hidden sm:inline text-sm px-2.5 py-0.5 rounded-full bg-sunken text-accent border border-line font-medium">
                {currentCompany.nome}
              </span>
            </h2>
            <p className="text-sm text-ink-2">
              Listagem consolidada de produtores vinculados à empresa <strong className="text-ink-2">{currentCompany.nome}</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 2xl:shrink-0">
          {/* Campo de Busca */}
          <div className="w-full sm:w-64 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Buscar por nome ou município..."
              className="w-full min-h-11 pl-9 pr-3 py-2 text-sm rounded-lg bg-surface border border-line-strong text-ink placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40"
            />
          </div>

          {/* Relatório de setups em Excel */}
          <button
            type="button"
            onClick={handleExportRelatorio}
            disabled={totalAviariosRelatorio === 0}
            title="Baixar Excel com uma linha por aviário e o setup em colunas"
            className="w-full sm:w-auto min-h-11 whitespace-nowrap flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-surface hover:bg-sunken text-ink font-semibold text-sm border border-line-strong transition-colors disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Relatório de setups</span>
          </button>

          {/* Botão Cadastrar Novo Produtor (Level >= 50) */}
          {userLevel >= 50 && (
            <button
              onClick={handleOpenCreateProdutor}
              className="w-full sm:w-auto min-h-11 whitespace-nowrap flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm border border-transparent transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Produtor ({currentCompany.nome})</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid de Produtores */}
      {filteredProdutores.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-12 text-center text-ink-2">
          <Users className="w-12 h-12 mx-auto text-ink-3 mb-3" />
          <p className="text-base font-semibold text-ink">
            Nenhum produtor cadastrado para {currentCompany.nome}
          </p>
          <p className="text-sm text-ink-2 mt-1 max-w-md mx-auto">
            {filter 
              ? 'Nenhum produtor encontrado com os termos pesquisados. Tente ajustar o filtro.' 
              : `Esta empresa ainda não possui produtores integrados. Utilize o botão "Novo Produtor" ou realize uma importação de planilha para começar.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProdutores.map((produtor) => {
            const aviariosDoProdutor = aviarios.filter(a => a.produtor_id === produtor.id);
            
            return (
              <div
                key={produtor.id}
                className="bg-surface border border-line hover:border-accent/30 rounded-xl p-5 transition-all group flex flex-col justify-between"
              >
                <div>
                  {/* Top do Card: Nome, Município e Ações */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex-1 truncate">
                      <h3 className="text-sm font-semibold text-ink group-hover:text-accent-strong transition-colors truncate" title={produtor.nome}>
                        {produtor.nome}
                      </h3>
                      
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-ink-2">
                        {produtor.municipio ? (
                          <span className="flex items-center gap-1 text-accent font-medium">
                            <MapPin className="w-3 h-3 shrink-0" /> {produtor.municipio}
                          </span>
                        ) : (
                          <span className="text-ink-3 italic">Local não informado</span>
                        )}

                        {produtor.codigo_avicultor && (
                          <span className="bg-sunken px-1.5 py-0.2 rounded border border-line tabular-nums text-xs text-ink-2">
                            Cód: {produtor.codigo_avicultor}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {/* Botão Editar Produtor (Level >= 50) */}
                      {userLevel >= 50 && (
                        <button
                          onClick={() => handleOpenEditProdutor(produtor)}
                          title="Editar Produtor"
                          className="shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg bg-sunken hover:bg-accent-soft text-ink-2 hover:text-accent-strong border border-line transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Botão Excluir Produtor (Level >= 80) */}
                      {userLevel >= 80 && (
                        <button
                          onClick={() => setDeletingProdutor(produtor)}
                          title="Excluir Produtor"
                          className="shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg bg-sunken hover:bg-rose-100 text-ink-2 hover:text-rose-800 border border-line transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Contatos se houver */}
                  {(produtor.telefone || produtor.email) && (
                    <div className="flex flex-wrap gap-2 mb-3 text-xs text-ink-2">
                      {produtor.telefone && (
                        <span className="flex items-center gap-1 bg-sunken px-2 py-0.5 rounded border border-line">
                          <Phone className="w-2.5 h-2.5 text-accent" /> {produtor.telefone}
                        </span>
                      )}
                      {produtor.email && (
                        <span className="flex items-center gap-1 bg-sunken px-2 py-0.5 rounded border border-line truncate max-w-[150px]">
                          <Mail className="w-2.5 h-2.5 text-amber-800" /> {produtor.email}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Badges de Aviários & Botão + Aviário */}
                  <div className="space-y-2 pt-2 border-t border-line">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink-3 block">
                        Instalações ({aviariosDoProdutor.length}):
                      </span>
                      
                      {/* Botão Adicionar Aviário (Level >= 50) */}
                      {userLevel >= 50 && (
                        <button
                          onClick={() => {
                            setTargetProdutorForAviario(produtor);
                            setNewAviarioNumero('');
                            setNewAviarioTecnicoId('');
                            setAviarioError(null);
                            setIsAddAviarioModalOpen(true);
                          }}
                          className="text-xs text-accent hover:text-accent-strong font-semibold flex items-center gap-1 hover:underline"
                        >
                          <PlusCircle className="w-3 h-3" />
                          <span>+ Novo Aviário</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto">
                      {aviariosDoProdutor.length === 0 ? (
                        <span className="text-sm text-ink-3 italic">Nenhum aviário vinculado.</span>
                      ) : (
                        aviariosDoProdutor.map(aviario => (
                          <button
                            key={aviario.id}
                            onClick={() => onSelectProdutorAndAviario(produtor.id, aviario.id)}
                            className="px-3 min-h-11 lg:min-h-9 rounded-lg bg-sunken hover:bg-accent-strong hover:text-white border border-line text-ink-2 text-sm tabular-nums font-semibold transition-all flex items-center gap-1"
                            title={aviario.tecnico?.nome ? `Extensionista: ${aviario.tecnico.nome}` : undefined}
                          >
                            <Home className="w-3 h-3 text-accent" />
                            <span>{aviario.numero_instalacao}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer do Card com Atalho */}
                <div className="mt-4 pt-3 border-t border-line flex justify-between items-center text-sm">
                  <span className="text-ink-3 text-xs">
                    {aviariosDoProdutor.length} {aviariosDoProdutor.length === 1 ? 'aviário ativo' : 'aviários ativos'}
                  </span>
                  <button
                    onClick={() => onSelectProdutorAndAviario(produtor.id, aviariosDoProdutor[0]?.id)}
                    className="font-semibold text-accent hover:text-accent-strong flex items-center gap-1 group-hover:underline"
                  >
                    <span>Abrir Ficha de Setup</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE CADASTRO / EDIÇÃO DE PRODUTOR                                    */}
      {/* ========================================================================= */}
      {isProdutorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 animate-fade-in">
          <div className="bg-surface border border-line rounded-xl w-full max-w-lg shadow-2xl animate-scale-up max-h-[calc(100dvh-2rem)] overflow-y-auto">
            
            {/* Header Modal */}
            <div className="px-6 py-4 bg-sunken border-b border-line flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-accent-soft text-accent border border-accent/30">
                  {editingProdutor ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </div>
                <h3 className="text-base font-semibold text-ink">
                  {editingProdutor ? 'Editar Produtor' : 'Cadastrar Novo Produtor'}
                </h3>
              </div>
              <button
                onClick={() => setIsProdutorModalOpen(false)}
                className="text-ink-2 hover:text-ink shrink-0 w-11 h-11 flex items-center justify-center rounded-lg hover:bg-line transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Formulário */}
            <form onSubmit={handleSaveProdutor} className="p-6 space-y-4">
              {produtorError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-800" />
                  <span>{produtorError}</span>
                </div>
              )}

              {/* Nome do Produtor */}
              <div>
                <label className="block text-sm font-semibold text-ink-2 mb-1">
                  Nome Completo do Produtor / Avicultor <span className="text-rose-800">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: ROBERTO CARLOS MIOTTO FERREIRA"
                  value={produtorForm.nome}
                  onChange={(e) => setProdutorForm({ ...produtorForm, nome: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40 uppercase"
                />
              </div>

              {/* Município / Localidade & Código */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">
                    Município / Local
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Itaquiraí - MS"
                    value={produtorForm.municipio}
                    onChange={(e) => setProdutorForm({ ...produtorForm, municipio: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">
                    Código do Avicultor
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 10450"
                    value={produtorForm.codigo_avicultor}
                    onChange={(e) => setProdutorForm({ ...produtorForm, codigo_avicultor: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40 tabular-nums"
                  />
                </div>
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
                    value={produtorForm.telefone}
                    onChange={(e) => setProdutorForm({ ...produtorForm, telefone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">
                    E-mail
                  </label>
                  <input
                    type="email"
                    placeholder="Ex: produtor@email.com"
                    value={produtorForm.email}
                    onChange={(e) => setProdutorForm({ ...produtorForm, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
              </div>

              {/* Aviários Iniciais (Apenas na Criação) */}
              {!editingProdutor && (
                <div className="pt-2 border-t border-line">
                  <label className="block text-sm font-semibold text-ink-2 mb-1">
                    Aviários / Instalações Iniciais (separados por vírgula)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 1, 2, 3, 4"
                    value={produtorForm.aviariosInput}
                    onChange={(e) => setProdutorForm({ ...produtorForm, aviariosInput: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40 tabular-nums"
                  />
                  <span className="text-xs text-ink-3 mt-1 block">
                    Cria automaticamente as instalações iniciais para o produtor. Você também pode adicionar mais a qualquer momento.
                  </span>
                </div>
              )}

              {/* Ações do Modal */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsProdutorModalOpen(false)}
                  disabled={isSavingProdutor}
                  className="px-4 py-2 text-sm font-semibold text-ink-2 hover:text-ink rounded-lg hover:bg-sunken transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingProdutor}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm border border-transparent transition-all disabled:opacity-50"
                >
                  {isSavingProdutor ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{editingProdutor ? 'Atualizar Produtor' : 'Cadastrar Produtor'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE ADICIONAR NOVO AVIÁRIO A UM PRODUTOR                             */}
      {/* ========================================================================= */}
      {isAddAviarioModalOpen && targetProdutorForAviario && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 animate-fade-in">
          <div className="bg-surface border border-line rounded-xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-scale-up max-h-[calc(100dvh-2rem)] overflow-y-auto">
            
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-accent-soft text-accent border border-accent/30">
                  <Home className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-ink">Cadastrar Novo Aviário</h3>
                  <p className="text-sm text-ink-2">Produtor: {targetProdutorForAviario.nome}</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddAviarioModalOpen(false)}
                className="text-ink-2 hover:text-ink shrink-0 w-11 h-11 flex items-center justify-center rounded-lg hover:bg-line"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewAviario} className="space-y-4">
              {aviarioError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-800" />
                  <span>{aviarioError}</span>
                </div>
              )}

              {/* Número / Identificação da Instalação */}
              <div>
                <label className="block text-sm font-semibold text-ink-2 mb-1">
                  Número / Identificação da Instalação <span className="text-rose-800">*</span>
                </label>
                <div className="relative">
                  <Hash className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                  <input
                    type="text"
                    required
                    placeholder="Ex: 5 ou Galpão 05"
                    value={newAviarioNumero}
                    onChange={(e) => setNewAviarioNumero(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm focus:outline-none focus:ring-2 focus:ring-accent/40 tabular-nums font-semibold"
                  />
                </div>
              </div>

              {/* Extensionista / Técnico Responsável */}
              <div>
                <label className="block text-sm font-semibold text-ink-2 mb-1">
                  Extensionista / Técnico Responsável
                </label>
                <select
                  value={newAviarioTecnicoId}
                  onChange={(e) => setNewAviarioTecnicoId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong text-ink text-sm focus:outline-none focus:ring-2 focus:ring-accent/40"
                >
                  <option value="">-- Selecionar Extensionista (Opcional) --</option>
                  {tecnicos.map(t => (
                    <option key={t.id} value={t.id}>{t.nome}</option>
                  ))}
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsAddAviarioModalOpen(false)}
                  disabled={isSavingAviario}
                  className="px-4 py-2 text-sm font-semibold text-ink-2 hover:text-ink rounded-lg hover:bg-sunken"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingAviario}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm border border-transparent transition-all disabled:opacity-50"
                >
                  {isSavingAviario ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Salvar Aviário</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE PRODUTOR                              */}
      {/* ========================================================================= */}
      {deletingProdutor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 animate-fade-in">
          <div className="bg-surface border border-line rounded-xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-scale-up max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center gap-3 text-rose-800">
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-300">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-ink">Excluir Produtor</h3>
                <p className="text-sm text-ink-2">Ação irreversível no banco de dados.</p>
              </div>
            </div>

            <p className="text-sm text-ink-2">
              Deseja realmente remover o produtor <strong className="text-ink uppercase">{deletingProdutor.nome}</strong>?
            </p>

            {aviarios.filter(a => a.produtor_id === deletingProdutor.id).length > 0 && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-sm">
                ⚠️ Este produtor possui <strong>{aviarios.filter(a => a.produtor_id === deletingProdutor.id).length} aviários</strong> cadastrados. Todos os aviários e fichas de setup associadas a ele também serão excluídos.
              </div>
            )}

            {deleteProdutorError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-sm">
                {deleteProdutorError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingProdutor(null)}
                disabled={isDeletingProdutor}
                className="px-4 py-2 text-sm font-semibold text-ink-2 hover:text-ink rounded-lg hover:bg-sunken transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteProdutor}
                disabled={isDeletingProdutor}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold text-sm border border-transparent transition-all disabled:opacity-50"
              >
                {isDeletingProdutor ? (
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

    </div>
  );
};
