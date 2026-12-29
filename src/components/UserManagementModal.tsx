import React, { useState, useEffect } from 'react';
import { 
  Users, 
  X, 
  UserPlus, 
  Shield, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  Pencil, 
  Save, 
  Building2, 
  Copy, 
  CheckSquare, 
  Square, 
  Info,
  KeyRound,
  Eye,
  EyeOff,
  UserMinus,
  AlertTriangle,
  ShieldAlert
} from 'lucide-react';
import { 
  UserProfile, 
  ACCESS_LEVELS, 
  updateUserCompanyRole,
  fetchCompanyProfiles,
  fetchAllProfiles, 
  createUserForCompany, 
  duplicateUserAccess, 
  fetchUserCompaniesMemberships,
  adminResetUserPassword,
  adminRemoveUserFromCompany,
  adminDeleteUserGlobally
} from '../services/profileService';
import { supabase } from '../services/supabase';
import { useCompany } from '../context/CompanyContext';
import { CompanyLogo } from './CompanyLogo';

interface UserManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserLevel: number;
  currentUserProfile?: UserProfile | null;
}

const ROLE_OPTIONS = [
  { value: 'viewer', label: 'Visualizador (Apenas Leitura)', level: ACCESS_LEVELS.VIEWER },
  { value: 'extensionista', label: 'Extensionista (Edição de Fichas)', level: ACCESS_LEVELS.EXTENSIONISTA },
  { value: 'admin', label: 'Gestor Operacional / Admin', level: ACCESS_LEVELS.ADMIN },
  { value: 'super_admin', label: 'Super Admin (Acesso Total)', level: ACCESS_LEVELS.SUPER_ADMIN },
];

export const UserManagementModal: React.FC<UserManagementModalProps> = ({
  isOpen,
  onClose,
  currentUserLevel,
  currentUserProfile
}) => {
  const { currentCompany, currentUnit, refreshUserCompanies, allCompanies } = useCompany();
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [membershipsMap, setMembershipsMap] = useState<Record<string, string[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Usuário autenticado ativo para validação de auto-exclusão
  const [currentUserId, setCurrentUserId] = useState<string | null>(currentUserProfile?.id || null);

  useEffect(() => {
    if (currentUserProfile?.id) {
      setCurrentUserId(currentUserProfile.id);
    } else {
      supabase.auth.getUser().then(({ data }: { data: any }) => {
        if (data?.user) setCurrentUserId(data.user.id);
      });
    }
  }, [currentUserProfile]);

  // Modo de visualização para Super Admin: 'company' (padrão) ou 'all'
  const isSuperAdmin = currentUserLevel >= ACCESS_LEVELS.SUPER_ADMIN;
  const [viewScope, setViewScope] = useState<'company' | 'all'>('company');

  // Formulário de novo usuário
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState('viewer');
  
  // Edição inline de role
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingRole, setEditingRole] = useState('viewer');

  // Modal: Gerenciar Empresas / Duplicar Acesso
  const [duplicatingUser, setDuplicatingUser] = useState<UserProfile | null>(null);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);
  const [duplicateRole, setDuplicateRole] = useState('viewer');
  const [isSavingDuplication, setIsSavingDuplication] = useState(false);

  // Modal: Alterar Senha do Usuário
  const [passwordModalUser, setPasswordModalUser] = useState<UserProfile | null>(null);
  const [modalNewPassword, setModalNewPassword] = useState('');
  const [modalConfirmPassword, setModalConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordModalError, setPasswordModalError] = useState<string | null>(null);

  // Modal: Remover Acesso da Empresa
  const [removeAccessUser, setRemoveAccessUser] = useState<UserProfile | null>(null);
  const [isRemovingAccess, setIsRemovingAccess] = useState(false);
  const [removeAccessError, setRemoveAccessError] = useState<string | null>(null);

  // Modal: Excluir Conta Global (Exclusivo Super Admin)
  const [globalDeleteUser, setGlobalDeleteUser] = useState<UserProfile | null>(null);
  const [isDeletingGlobal, setIsDeletingGlobal] = useState(false);
  const [globalDeleteConfirmText, setGlobalDeleteConfirmText] = useState('');
  const [globalDeleteError, setGlobalDeleteError] = useState<string | null>(null);

  // Regras de Segurança e Hierarquia
  const canManageUser = (targetProfile: UserProfile): boolean => {
    if (isSuperAdmin) return true;
    if (currentUserId && targetProfile.id === currentUserId) return true;
    return targetProfile.level < currentUserLevel;
  };

  const canRemoveAccess = (targetProfile: UserProfile): boolean => {
    if (currentUserId && targetProfile.id === currentUserId) return false;
    if (isSuperAdmin) return true;
    return targetProfile.level < currentUserLevel;
  };

  // Carregar dados de usuários
  const loadProfiles = async () => {
    setIsLoading(true);
    setError(null);
    try {
      let data: UserProfile[] = [];

      if (isSuperAdmin && viewScope === 'all') {
        data = await fetchAllProfiles();
      } else {
        data = await fetchCompanyProfiles(currentCompany.id);
      }

      if (isSuperAdmin && currentUserProfile && !data.some(p => p.id === currentUserProfile.id)) {
        data = [currentUserProfile, ...data];
      }

      setProfiles(data);

      // Carregar os vínculos de empresas de cada perfil
      const map: Record<string, string[]> = {};
      await Promise.all(
        data.map(async (p) => {
          const mems = await fetchUserCompaniesMemberships(p.id);
          map[p.id] = mems.map(m => m.empresa_id);
        })
      );
      setMembershipsMap(map);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar usuários');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && currentUserLevel >= 80) {
      loadProfiles();
      setIsCreating(false);
      setDuplicatingUser(null);
      setPasswordModalUser(null);
      setRemoveAccessUser(null);
      setGlobalDeleteUser(null);
      setSuccessMsg(null);
    }
  }, [isOpen, currentUserLevel, currentCompany.id, viewScope]);

  if (!isOpen) return null;

  if (currentUserLevel < 80) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/50 p-4">
        <div className="bg-surface border border-line rounded-xl w-full max-w-md shadow-2xl p-6 text-center max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <AlertCircle className="w-12 h-12 text-rose-800 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-ink mb-2">Acesso Negado</h2>
          <p className="text-ink-2 mb-6 text-sm">Apenas administradores podem acessar a gestão de usuários.</p>
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-lg bg-sunken hover:bg-line text-ink font-semibold"
          >
            Fechar
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // HANDLERS DE AÇÕES
  // =========================================================================

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const selectedRole = ROLE_OPTIONS.find(r => r.value === newRole);
      if (!selectedRole) throw new Error("Cargo inválido selecionado.");
      
      const targetUnitId = currentCompany.slug === 'levo' ? currentUnit?.id : null;
      const res = await createUserForCompany(
        newEmail,
        newPassword,
        newFullName,
        selectedRole.value,
        selectedRole.level,
        currentCompany.id,
        undefined,
        targetUnitId
      );

      if (!res.success) {
        throw new Error(res.error || 'Erro ao criar usuário.');
      }
      
      setIsCreating(false);
      setNewEmail('');
      setNewPassword('');
      setNewFullName('');
      setNewRole('viewer');
      setSuccessMsg(res.message || `Usuário vinculado com sucesso à empresa ${currentCompany.nome}!`);
      await loadProfiles();
      await refreshUserCompanies();
    } catch (err: any) {
      setError(err.message || 'Erro ao cadastrar usuário.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveEdit = async (profileId: string) => {
    setIsLoading(true);
    try {
      const selectedRole = ROLE_OPTIONS.find(r => r.value === editingRole);
      if (selectedRole) {
        const res = await updateUserCompanyRole(profileId, currentCompany.id, selectedRole.value, selectedRole.level);
        if (!res.success) throw new Error(res.error || 'Erro ao atualizar papel do usuário.');
        setSuccessMsg(`Cargo do usuário atualizado na empresa ${currentCompany.nome}.`);
        await loadProfiles();
      }
      setEditingId(null);
    } catch (err: any) {
      setError(err.message || 'Erro ao atualizar perfil.');
    } finally {
      setIsLoading(false);
    }
  };

  // Alterar Senha
  const handleOpenPasswordModal = (profile: UserProfile) => {
    setPasswordModalUser(profile);
    setModalNewPassword('');
    setModalConfirmPassword('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setPasswordModalError(null);
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalUser) return;

    if (!modalNewPassword || modalNewPassword.length < 6) {
      setPasswordModalError('A senha deve conter no mínimo 6 caracteres.');
      return;
    }
    if (modalNewPassword !== modalConfirmPassword) {
      setPasswordModalError('As duas senhas não coincidem.');
      return;
    }

    setIsSavingPassword(true);
    setPasswordModalError(null);
    try {
      const res = await adminResetUserPassword(
        passwordModalUser.id,
        modalNewPassword,
        currentUserProfile || (currentUserId ? { id: currentUserId, level: currentUserLevel } as any : null)
      );

      if (!res.success) {
        throw new Error(res.error || 'Erro ao alterar senha.');
      }

      setSuccessMsg(`Senha de ${passwordModalUser.full_name} atualizada com sucesso.`);
      setPasswordModalUser(null);
    } catch (err: any) {
      setPasswordModalError(err.message || 'Erro ao alterar senha.');
    } finally {
      setIsSavingPassword(false);
    }
  };

  // Remover Acesso da Empresa
  const handleOpenRemoveAccess = (profile: UserProfile) => {
    setRemoveAccessUser(profile);
    setRemoveAccessError(null);
  };

  const handleConfirmRemoveAccess = async () => {
    if (!removeAccessUser) return;
    setIsRemovingAccess(true);
    setRemoveAccessError(null);
    try {
      const res = await adminRemoveUserFromCompany(
        removeAccessUser.id,
        currentCompany.id,
        currentUserProfile || (currentUserId ? { id: currentUserId, level: currentUserLevel } as any : null)
      );

      if (!res.success) {
        throw new Error(res.error || 'Erro ao remover acesso da empresa.');
      }

      setSuccessMsg(`Acesso de ${removeAccessUser.full_name} removido da empresa ${currentCompany.nome} com sucesso.`);
      setRemoveAccessUser(null);
      await loadProfiles();
      await refreshUserCompanies();
    } catch (err: any) {
      setRemoveAccessError(err.message || 'Erro ao remover acesso.');
    } finally {
      setIsRemovingAccess(false);
    }
  };

  // Remover Acesso do Ficha Cadastral (Super Admin)
  const handleOpenGlobalDelete = (profile: UserProfile) => {
    setGlobalDeleteUser(profile);
    setGlobalDeleteConfirmText('');
    setGlobalDeleteError(null);
  };

  const handleConfirmGlobalDelete = async () => {
    if (!globalDeleteUser) return;
    if (globalDeleteConfirmText !== 'REMOVER') {
      setGlobalDeleteError('Digite REMOVER para confirmar a remoção de acesso.');
      return;
    }

    setIsDeletingGlobal(true);
    setGlobalDeleteError(null);
    try {
      const res = await adminDeleteUserGlobally(
        globalDeleteUser.id,
        currentUserProfile || (currentUserId ? { id: currentUserId, level: currentUserLevel } as any : null)
      );

      if (!res.success) {
        throw new Error(res.error || 'Erro ao remover acesso do painel.');
      }

      setSuccessMsg(`Acesso de ${globalDeleteUser.full_name} ao painel Ficha Cadastral removido com sucesso. A conta global no Auth foi preservada.`);
      setGlobalDeleteUser(null);
      await loadProfiles();
      await refreshUserCompanies();
    } catch (err: any) {
      setGlobalDeleteError(err.message || 'Erro ao remover acesso.');
    } finally {
      setIsDeletingGlobal(false);
    }
  };

  // Gerenciar / Duplicar Empresas
  const handleOpenDuplicate = (profile: UserProfile) => {
    setDuplicatingUser(profile);
    const existing = membershipsMap[profile.id] || [currentCompany.id];
    setSelectedCompanyIds(existing);
    setDuplicateRole(profile.role || 'viewer');
    setError(null);
    setSuccessMsg(null);
  };

  const handleToggleCompany = (companyId: string) => {
    setSelectedCompanyIds(prev => 
      prev.includes(companyId) ? prev.filter(id => id !== companyId) : [...prev, companyId]
    );
  };

  const handleConfirmDuplication = async () => {
    if (!duplicatingUser) return;
    setIsSavingDuplication(true);
    setError(null);
    try {
      const selectedRole = ROLE_OPTIONS.find(r => r.value === duplicateRole) || ROLE_OPTIONS[0];
      const res = await duplicateUserAccess(
        duplicatingUser.id,
        selectedCompanyIds,
        selectedRole.value as any,
        selectedRole.level
      );

      if (!res.success) {
        throw new Error(res.error || 'Erro ao atualizar empresas.');
      }

      setSuccessMsg(`Acessos por empresa atualizados para ${duplicatingUser.full_name}!`);
      setDuplicatingUser(null);
      await loadProfiles();
      await refreshUserCompanies();
    } catch (err: any) {
      setError(err.message || 'Falha ao atualizar empresas autorizadas.');
    } finally {
      setIsSavingDuplication(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/50 p-4 animate-in fade-in duration-200">
      <div className="bg-surface border border-line rounded-xl w-full max-w-5xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* HEADER */}
        <div className="flex items-start sm:items-center justify-between gap-2 p-4 sm:p-6 border-b border-line bg-sunken">
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-accent-soft border border-accent/30 items-center justify-center">
              <Users className="w-5 h-5 text-accent" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 className="text-lg sm:text-xl font-semibold text-ink">Gestão de Usuários & Acessos</h2>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300">
                  Isolamento por Painel & Empresa
                </span>
              </div>
              
              {/* Badge Contextual do Painel e da Empresa Atual */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                <span className="text-sm text-ink-2">Escopo Atual:</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-sm font-semibold bg-accent-soft border border-accent/30 text-accent">
                  Painel Ficha Cadastral
                </span>
                <span className="text-ink-3">•</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-sm font-semibold bg-accent-soft border border-accent/30 text-accent">
                  <Building2 className="w-3.5 h-3.5 text-accent" />
                  {currentCompany.nome}
                </span>
              </div>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="shrink-0 w-11 h-11 flex items-center justify-center rounded-lg text-ink-2 hover:text-ink hover:bg-line transition-colors"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* FEEDBACK MENSAGENS */}
        {error && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-300 flex items-center justify-between text-rose-800 text-sm">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError(null)} className="p-1 hover:text-ink"><X className="w-4 h-4" /></button>
          </div>
        )}

        {successMsg && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 flex items-center justify-between text-emerald-800 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="p-1 hover:text-ink"><X className="w-4 h-4" /></button>
          </div>
        )}

        {/* CONTEÚDO PRINCIPAL */}
        <div className="p-6 overflow-y-auto flex-1">
          {isCreating ? (
            /* SUB-TELA: CADASTRO DE NOVO USUÁRIO */
            <div className="max-w-xl mx-auto space-y-4 animate-in fade-in duration-150">
              <div className="p-4 rounded-xl bg-accent-soft border border-accent/30 flex items-start gap-3">
                <Info className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                <div className="text-sm text-accent space-y-1">
                  <p className="font-semibold">Cadastro com Isolamento Multiempresa</p>
                  <p>
                    O usuário será vinculado <strong>exclusivamente</strong> à empresa ativa (<span className="text-ink underline">{currentCompany.nome}</span>).
                  </p>
                  <p className="text-ink-2">
                    Se o e-mail já existir no sistema, ele <strong>não será duplicado</strong>: apenas o acesso a esta empresa será criado.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateUser} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">Nome Completo</label>
                  <input
                    type="text"
                    required
                    value={newFullName}
                    onChange={e => setNewFullName(e.target.value)}
                    placeholder="Ex: Maria da Silva"
                    className="w-full px-4 py-2.5 rounded-lg bg-surface border border-line-strong text-ink placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">E-mail Institucional</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={e => setNewEmail(e.target.value)}
                    placeholder="usuario@empresa.com.br"
                    className="w-full px-4 py-2.5 rounded-lg bg-surface border border-line-strong text-ink placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">Senha Provisória</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full px-4 py-2.5 rounded-lg bg-surface border border-line-strong text-ink placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40 text-sm"
                  />
                  <p className="text-xs text-ink-3 mt-1">
                    * Caso o e-mail já exista no sistema, a senha atual do usuário será preservada.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">Cargo nesta Empresa</label>
                  <select
                    value={newRole}
                    onChange={e => setNewRole(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-surface border border-line-strong text-ink focus:outline-none focus:ring-2 focus:ring-accent/40 text-sm"
                  >
                    {ROLE_OPTIONS
                      .filter(r => isSuperAdmin || r.level < currentUserLevel)
                      .map(r => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                  </select>
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="flex-1 py-2.5 rounded-lg bg-sunken hover:bg-line text-ink font-semibold text-sm transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 py-2.5 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm transition-all disabled:opacity-50 flex justify-center items-center gap-2"
                  >
                    {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                    Vincular à {currentCompany.nome}
                  </button>
                </div>
              </form>
            </div>
          ) : duplicatingUser ? (
            /* SUB-TELA: GERENCIAR EMPRESAS / DUPLICAR ACESSO */
            <div className="max-w-xl mx-auto space-y-6 animate-in fade-in duration-150">
              <div className="p-4 rounded-xl bg-accent-soft border border-accent/30 flex items-start gap-3">
                <Info className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                <div className="text-sm text-accent space-y-1">
                  <p className="font-semibold">Gerenciamento de Empresas / Duplicação de Vínculo</p>
                  <p>
                    Marque ou desmarque as empresas autorizadas para este usuário.
                    <strong className="text-ink block mt-1">Cada empresa possui seu próprio vínculo e permissão independente.</strong>
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-base font-semibold text-ink">
                  Empresas de: <span className="text-accent">{duplicatingUser.full_name}</span>
                </h3>
                {duplicatingUser.email && (
                  <p className="text-sm text-ink-2 mt-0.5">{duplicatingUser.email}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {allCompanies.map((comp: any) => {
                  const isChecked = selectedCompanyIds.includes(comp.id);
                  return (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => handleToggleCompany(comp.id)}
                      className={`p-4 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                        isChecked 
                          ? 'bg-sunken border-accent/30 text-ink' 
                          : 'bg-sunken border-line text-ink-2 hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <CompanyLogo
                          company={comp}
                          variant="card"
                          className="h-5 w-auto"
                          containerClassName="w-8 h-8 rounded-xl p-1 shrink-0"
                        />
                        <div>
                          <p className="text-sm font-semibold text-ink">{comp.nome}</p>
                          <p className="text-xs text-ink-2">{comp.slug.toUpperCase()}</p>
                        </div>
                      </div>

                      {isChecked ? (
                        <CheckSquare className="w-5 h-5 text-accent shrink-0" />
                      ) : (
                        <Square className="w-5 h-5 text-ink-3 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink-2 mb-1">Cargo a Atribuir nas Empresas Selecionadas</label>
                <select
                  value={duplicateRole}
                  onChange={e => setDuplicateRole(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg bg-surface border border-line-strong text-ink focus:outline-none focus:ring-2 focus:ring-accent/40 text-sm"
                >
                  {ROLE_OPTIONS.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDuplicatingUser(null)}
                  className="flex-1 py-2.5 rounded-lg bg-sunken hover:bg-line text-ink font-semibold text-sm transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDuplication}
                  disabled={isSavingDuplication}
                  className="flex-1 py-2.5 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm transition-all disabled:opacity-50 flex justify-center items-center gap-2"
                >
                  {isSavingDuplication && <Loader2 className="w-4 h-4 animate-spin" />}
                  Salvar Vínculos de Empresa
                </button>
              </div>
            </div>
          ) : (
            /* LISTAGEM DE USUÁRIOS */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h3 className="text-base font-semibold text-ink flex items-center gap-2">
                    Usuários da Empresa:
                    <span className="text-accent">{currentCompany.nome}</span>
                  </h3>
                  <p className="text-sm text-ink-2">
                    Apenas os usuários autorizados a operar nesta empresa estão listados abaixo.
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {/* Alternador de Escopo para Super Admin */}
                  {isSuperAdmin && (
                    <div className="flex rounded-lg bg-sunken p-1 border border-line text-sm">
                      <button
                        onClick={() => setViewScope('company')}
                        className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                          viewScope === 'company' ? 'bg-accent text-white' : 'text-ink-2 hover:text-ink'
                        }`}
                      >
                        Apenas {currentCompany.slug.toUpperCase()}
                      </button>
                      <button
                        onClick={() => setViewScope('all')}
                        className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                          viewScope === 'all' ? 'bg-purple-700 text-white' : 'text-ink-2 hover:text-ink'
                        }`}
                      >
                        Todas as Empresas
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => setIsCreating(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm transition-all cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-4 h-4" />
                    Novo Usuário
                  </button>
                </div>
              </div>

              {isLoading && profiles.length === 0 ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-8 h-8 text-accent animate-spin" />
                </div>
              ) : profiles.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-line rounded-xl bg-sunken">
                  <Building2 className="w-10 h-10 text-ink-3 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-ink-2">Nenhum usuário vinculado a esta empresa.</p>
                  <p className="text-sm text-ink-3 mt-1">Clique em "Novo Usuário" para autorizar alguém nesta empresa.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                  <table className="stack-table w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-sunken border-b border-line text-sm text-ink-2 font-semibold">
                        <th className="p-4">Usuário</th>
                        <th className="p-4">Cargo na Empresa</th>
                        <th className="p-4">Empresas Autorizadas</th>
                        <th className="p-4 text-center min-w-[280px]">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {profiles.map(profile => {
                        const userCompIds = membershipsMap[profile.id] || [];
                        const userComps = allCompanies.filter((c: any) => 
                          profile.role === 'super_admin' || profile.level >= 100 || userCompIds.includes(c.id)
                        );

                        return (
                          <tr key={profile.id} className="hover:bg-sunken transition-colors">
                            <td data-label="Usuário" className="p-4">
                              <div className="font-semibold text-ink text-sm">{profile.full_name}</div>
                              {profile.email && (
                                <div className="text-sm text-accent font-medium mt-0.5">{profile.email}</div>
                              )}
                              <div className="text-xs text-ink-3 tabular-nums mt-0.5">{profile.id.substring(0, 8)}...</div>
                            </td>

                            <td data-label="Cargo na empresa" className="p-4">
                              {editingId === profile.id ? (
                                <select
                                  value={editingRole}
                                  onChange={e => setEditingRole(e.target.value)}
                                  className="px-3 py-1.5 rounded-lg bg-surface border border-accent text-ink text-sm focus:outline-none"
                                >
                                  {ROLE_OPTIONS
                                    .filter(r => isSuperAdmin || r.level < currentUserLevel)
                                    .map(r => (
                                      <option key={r.value} value={r.value}>{r.label}</option>
                                    ))}
                                </select>
                              ) : (
                                <div>
                                  <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold border border-line bg-sunken text-ink-2">
                                    {ROLE_OPTIONS.find(r => r.value === profile.role)?.label || profile.role}
                                  </span>
                                  <div className="text-xs text-ink-3 mt-1 pl-1">Level: {profile.level}</div>
                                </div>
                              )}
                            </td>

                            <td data-label="Empresas autorizadas" className="p-4">
                              <div className="flex flex-wrap gap-1.5 max-w-xs">
                                {profile.role === 'super_admin' || profile.level >= 100 ? (
                                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-300">
                                    Todas as Empresas (Super Admin)
                                  </span>
                                ) : userComps.length > 0 ? (
                                  userComps.map((c: any) => (
                                    <span 
                                      key={c.id} 
                                      className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${c.badgeBg} ${c.badgeText} ${c.badgeBorder}`}
                                    >
                                      {c.nome}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
                                    Sem empresas vinculadas
                                  </span>
                                )}
                              </div>
                            </td>

                            <td data-label="Ações" className="p-4">
                              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                {/* 1. Botão Gerenciar Empresas */}
                                <button
                                  onClick={() => handleOpenDuplicate(profile)}
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold text-accent bg-accent-soft hover:bg-accent-soft border border-accent/30 transition-all cursor-pointer"
                                  title="Gerenciar e duplicar empresas autorizadas"
                                >
                                  <Copy className="w-3.5 h-3.5 shrink-0" />
                                  <span>Empresas</span>
                                </button>

                                {/* 2. Botão Alterar Senha */}
                                <button
                                  onClick={() => handleOpenPasswordModal(profile)}
                                  disabled={!canManageUser(profile)}
                                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold border transition-all ${
                                    canManageUser(profile)
                                      ? 'text-accent bg-accent-soft hover:bg-accent-soft border-accent/30 hover:border-accent/30 cursor-pointer'
                                      : 'text-ink-3 bg-surface border-line opacity-40 cursor-not-allowed'
                                  }`}
                                  title={canManageUser(profile) ? 'Alterar senha (global da conta)' : 'Permissão insuficiente'}
                                >
                                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                                  <span>Senha</span>
                                </button>

                                {/* 3. Botão Editar Cargo */}
                                {editingId === profile.id ? (
                                  <>
                                    <button
                                      onClick={() => handleSaveEdit(profile.id)}
                                      className="shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors cursor-pointer"
                                      title="Salvar alteração de cargo"
                                    >
                                      <Save className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => setEditingId(null)}
                                      className="shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg text-ink-2 bg-sunken hover:bg-line border border-line transition-colors cursor-pointer"
                                      title="Cancelar"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    onClick={() => {
                                      if (!canManageUser(profile)) return;
                                      setEditingId(profile.id);
                                      setEditingRole(profile.role);
                                    }}
                                    disabled={!canManageUser(profile)}
                                    className={`shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg border transition-colors ${
                                      canManageUser(profile)
                                        ? 'text-ink-2 hover:text-ink bg-sunken hover:bg-line border-line cursor-pointer'
                                        : 'text-ink-3 bg-surface border-line opacity-40 cursor-not-allowed'
                                    }`}
                                    title={canManageUser(profile) ? 'Editar cargo nesta empresa' : 'Permissão insuficiente'}
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                )}

                                {/* 4. Botão REMOVER ACESSO DA EMPRESA (Isolamento Estrito) */}
                                <button
                                  onClick={() => handleOpenRemoveAccess(profile)}
                                  disabled={!canRemoveAccess(profile)}
                                  className={`flex items-center gap-1 px-2 py-1.5 rounded-lg border text-sm font-semibold transition-all ${
                                    canRemoveAccess(profile)
                                      ? 'text-amber-800 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 border-amber-300 cursor-pointer'
                                      : 'text-ink-3 bg-surface border-line opacity-30 cursor-not-allowed'
                                  }`}
                                  title={`Remover acesso apenas da empresa ${currentCompany.nome}`}
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">Remover Acesso</span>
                                </button>

                                {/* 5. Botão REMOVER ACESSO DO PAINEL (Exclusivo Super Admin) */}
                                {isSuperAdmin && currentUserId !== profile.id && (
                                  <button
                                    onClick={() => handleOpenGlobalDelete(profile)}
                                    className="shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg text-rose-800 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-300 transition-all cursor-pointer"
                                    title="Remover acesso do Ficha Cadastral (Super Admin)"
                                  >
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                  </button>
                                )}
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
          )}
        </div>

        {/* MODAL SECUNDÁRIO: ALTERAR SENHA */}
        {passwordModalUser && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-ink/50 p-4 animate-in fade-in duration-150">
            <div className="bg-surface border border-line rounded-xl w-full max-w-md shadow-2xl p-6 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-center justify-between pb-4 border-b border-line">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-accent-soft border border-accent/30 flex items-center justify-center">
                    <KeyRound className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-ink">Alterar Senha do Usuário</h3>
                    <p className="text-sm text-ink-2">Credencial Global de Autenticação</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPasswordModalUser(null)}
                  className="shrink-0 w-11 h-11 lg:w-9 lg:h-9 inline-flex items-center justify-center rounded-lg text-ink-2 hover:text-ink hover:bg-sunken transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="my-4 p-3.5 rounded-xl bg-sunken border border-line">
                <div className="text-xs font-medium text-ink-2 mb-1">Usuário</div>
                <div className="text-sm font-semibold text-ink">{passwordModalUser.full_name}</div>
                {passwordModalUser.email && (
                  <div className="text-sm text-accent font-medium mt-0.5">{passwordModalUser.email}</div>
                )}
                <div className="mt-2 text-xs text-ink-2">
                  * A senha é global da conta e não altera empresas, permissões ou acessos.
                </div>
              </div>

              {passwordModalError && (
                <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-300 flex items-center gap-2.5 text-rose-800 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{passwordModalError}</p>
                </div>
              )}

              <form onSubmit={handleSavePassword} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">Nova Senha</label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={modalNewPassword}
                      onChange={e => setModalNewPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full px-4 py-2.5 pr-10 rounded-lg bg-surface border border-line-strong text-ink placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-2 hover:text-ink p-1"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-ink-2 mb-1">Confirmar Nova Senha</label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={modalConfirmPassword}
                      onChange={e => setModalConfirmPassword(e.target.value)}
                      placeholder="Repita a nova senha"
                      className="w-full px-4 py-2.5 pr-10 rounded-lg bg-surface border border-line-strong text-ink placeholder-ink-3 focus:outline-none focus:ring-2 focus:ring-accent/40 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-2 hover:text-ink p-1"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setPasswordModalUser(null)}
                    className="flex-1 py-2.5 rounded-lg bg-sunken hover:bg-line text-ink font-semibold text-sm transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingPassword}
                    className="flex-1 py-2.5 rounded-lg bg-accent hover:bg-accent-strong text-white font-semibold text-sm transition-all disabled:opacity-50 flex justify-center items-center gap-2"
                  >
                    {isSavingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
                    Salvar Nova Senha
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL SECUNDÁRIO: REMOVER ACESSO DA EMPRESA (ISOLAMENTO SEGURO) */}
        {removeAccessUser && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-ink/50 p-4 animate-in fade-in duration-150">
            <div className="bg-surface border border-amber-300 rounded-xl w-full max-w-md shadow-2xl p-6 overflow-hidden">
              <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 flex items-center justify-center mx-auto mb-4">
                <UserMinus className="w-6 h-6" />
              </div>

              <h3 className="text-xl font-semibold text-ink text-center mb-1">
                Remover Acesso da Empresa?
              </h3>
              <p className="text-sm text-ink-2 text-center mb-4">
                Empresa Atual: <span className="text-amber-800 font-semibold">{currentCompany.nome}</span>
              </p>

              <div className="p-4 rounded-xl bg-sunken border border-line space-y-2 mb-4">
                <p className="text-sm text-ink-2">
                  Você está prestes a revogar o acesso de <span className="font-semibold text-ink">{removeAccessUser.full_name}</span>.
                </p>
                {removeAccessUser.email && (
                  <p className="text-sm text-accent font-medium">
                    E-mail: <span className="underline">{removeAccessUser.email}</span>
                  </p>
                )}
                
                <div className="pt-2 border-t border-line text-xs text-emerald-800 flex items-start gap-1.5">
                  <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-800" />
                  <span>
                    <strong>Proteção Ativa:</strong> Esta ação remove <u>somente o acesso à empresa {currentCompany.nome}</u>. 
                    A conta de autenticação e os acessos a outras empresas permanecerão intactos.
                  </span>
                </div>
              </div>

              {removeAccessError && (
                <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-300 flex items-center gap-2.5 text-rose-800 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{removeAccessError}</p>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setRemoveAccessUser(null)}
                  disabled={isRemovingAccess}
                  className="flex-1 py-2.5 rounded-lg bg-sunken hover:bg-line text-ink font-semibold text-sm transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRemoveAccess}
                  disabled={isRemovingAccess}
                  className="flex-1 py-2.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold text-sm transition-all disabled:opacity-50 flex justify-center items-center gap-2"
                >
                  {isRemovingAccess && <Loader2 className="w-4 h-4 animate-spin" />}
                  Remover Acesso
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL SECUNDÁRIO: REMOVER ACESSO DO PAINEL (EXCLUSIVO SUPER ADMIN) */}
        {globalDeleteUser && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-ink/50 p-4 animate-in fade-in duration-150">
            <div className="bg-surface border border-rose-300 rounded-xl w-full max-w-md shadow-2xl p-6 overflow-hidden">
              <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 flex items-center justify-center mx-auto mb-4">
                <ShieldAlert className="w-6 h-6" />
              </div>

              <h3 className="text-xl font-semibold text-ink text-center mb-1">
                Remover Acesso do Ficha Cadastral?
              </h3>
              <p className="text-sm text-rose-800 text-center font-semibold mb-4">
                ISOLAMENTO LÓGICO DE PAINEL
              </p>

              <div className="p-4 rounded-xl bg-sunken border border-rose-300 space-y-2 mb-4">
                <p className="text-sm text-ink-2">
                  Usuário: <span className="font-semibold text-ink">{globalDeleteUser.full_name}</span>
                </p>
                {globalDeleteUser.email && (
                  <p className="text-sm text-accent tabular-nums">{globalDeleteUser.email}</p>
                )}
                <div className="pt-2 border-t border-line text-xs text-ink-2 flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-800 mt-0.5" />
                  <span>
                    Este usuário perderá o acesso ao painel <strong>Ficha Cadastral</strong> em todas as empresas. A conta global no <strong>Supabase Auth</strong> será <strong>PRESERVADA</strong> para manter o funcionamento de outros sistemas vinculados (como Central Frango Forte).
                  </span>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-semibold text-ink-2 mb-1">
                  Digite <span className="text-rose-800 font-semibold">REMOVER</span> para confirmar:
                </label>
                <input
                  type="text"
                  value={globalDeleteConfirmText}
                  onChange={e => setGlobalDeleteConfirmText(e.target.value)}
                  placeholder="REMOVER"
                  className="w-full px-4 py-2 rounded-lg bg-surface border border-line-strong text-ink tabular-nums text-center text-sm focus:outline-none focus:ring-2 focus:ring-rose-600/40"
                />
              </div>

              {globalDeleteError && (
                <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-300 flex items-center gap-2.5 text-rose-800 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{globalDeleteError}</p>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setGlobalDeleteUser(null)}
                  disabled={isDeletingGlobal}
                  className="flex-1 py-2.5 rounded-lg bg-sunken hover:bg-line text-ink font-semibold text-sm transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmGlobalDelete}
                  disabled={isDeletingGlobal || globalDeleteConfirmText !== 'REMOVER'}
                  className="flex-1 py-2.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold text-sm transition-all disabled:opacity-40 flex justify-center items-center gap-2"
                >
                  {isDeletingGlobal && <Loader2 className="w-4 h-4 animate-spin" />}
                  Remover do Painel
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
