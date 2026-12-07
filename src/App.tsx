import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Header } from './components/Header';
import { CascadeFilterBar } from './components/CascadeFilterBar';
import { FichaSetupCard } from './components/FichaSetupCard';
import { ImportModal } from './components/ImportModal';
import { UserManagementModal } from './components/UserManagementModal';
import { ImportHistoryView } from './components/ImportHistoryView';
import { ProdutoresView } from './components/ProdutoresView';
import { TecnicosView } from './components/TecnicosView';
import { TutorialModal } from './components/TutorialModal';
import { SetupStatusModal } from './components/SetupStatusModal';
import { CompanySelectorView } from './components/CompanySelectorView';
import { CompanyProvider, useCompany } from './context/CompanyContext';
import { CompanyLogo } from './components/CompanyLogo';
import { CompanyThemeConfig, DEFAULT_COMPANY, INITIAL_COMPANIES_LIST, findCompany, getUnitById } from './config/companies';
import { fetchProdutores, fetchAviarios, fetchTecnicos, calculateProdutoresSetupStats } from './services/dataService';
import { loadImportacoesHistory } from './services/importService';
import { fetchMyProfile, resolveEffectiveUserProfile, UserProfile, ACCESS_LEVELS, KNOWN_SUPER_ADMIN_EMAILS } from './services/profileService';
import { Session } from '@supabase/supabase-js';
import { supabase } from './services/supabase';
import { LoginView } from './components/LoginView';
import { Produtor, Aviario, Tecnico, ImportacaoLog, CompanyUnitConfig } from './types/database';
import { RefreshCw, ShieldCheck, Home, AlertCircle, BookOpen } from 'lucide-react';

/**
 * Conteúdo Principal da Aplicação consumindo o CompanyContext (Pós-Autenticação)
 */
const AppMain: React.FC<{
  session: Session;
  userProfile: UserProfile | null;
  onLogout: () => void;
}> = ({ session, userProfile, onLogout }) => {
  const { 
    currentCompany, 
    currentUnit,
    userCompanies, 
    allCompanies, 
    isSuperAdmin, 
    switchCompany 
  } = useCompany();

  // Controla se o seletor de empresa está aberto dentro do painel autenticado
  const [isSelectorViewActive, setIsSelectorViewActive] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<'fichas' | 'produtores' | 'tecnicos' | 'historico'>('fichas');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isUserManagementOpen, setIsUserManagementOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isSetupStatusModalOpen, setIsSetupStatusModalOpen] = useState(false);
  const [setupStatusInitialTab, setSetupStatusInitialTab] = useState<'concluidos' | 'pendentes'>('concluidos');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Data States escopados por empresa e unidade
  const [produtores, setProdutores] = useState<Produtor[]>([]);
  const [aviarios, setAviarios] = useState<Aviario[]>([]);
  const [tecnicos, setTecnicos] = useState<Tecnico[]>([]);
  const [importLogs, setImportLogs] = useState<ImportacaoLog[]>([]);

  // Selection States for Cascading Filter
  const [selectedProdutorId, setSelectedProdutorId] = useState<string>('');
  const [selectedAviarioId, setSelectedAviarioId] = useState<string>('');

  const loadData = useCallback(async (companyId?: string, unitId?: string | null) => {
    const targetCompanyId = companyId || currentCompany.id;
    const targetUnitId = unitId !== undefined 
      ? (unitId || undefined) 
      : (currentCompany.slug === 'levo' ? (currentUnit?.id || undefined) : undefined);

    setIsLoading(true);
    setLoadError(null);
    try {
      const [prodData, avData, tecData, logsData] = await Promise.all([
        fetchProdutores(targetCompanyId, targetUnitId),
        fetchAviarios(targetCompanyId, targetUnitId),
        fetchTecnicos(targetCompanyId, targetUnitId),
        loadImportacoesHistory(targetCompanyId, targetUnitId)
      ]);

      setProdutores(prodData);
      setAviarios(avData);
      setTecnicos(tecData);
      setImportLogs(logsData);

      // Auto-seleciona o primeiro produtor e aviário da empresa/unidade ativa caso necessário
      if (prodData.length > 0) {
        setSelectedProdutorId(prev => {
          const exists = prodData.some(p => p.id === prev);
          const activeProdId = exists && prev ? prev : prodData[0].id;
          
          const relatedAviarios = avData.filter(a => a.produtor_id === activeProdId);
          if (relatedAviarios.length > 0) {
            setSelectedAviarioId(prevAv => {
              const avExists = relatedAviarios.some(a => a.id === prevAv);
              return avExists && prevAv ? prevAv : relatedAviarios[0].id;
            });
          } else {
            setSelectedAviarioId('');
          }

          return activeProdId;
        });
      } else {
        setSelectedProdutorId('');
        setSelectedAviarioId('');
      }
    } catch (err: any) {
      console.error('Erro ao carregar dados do Supabase:', err);
      setLoadError(err?.message || 'Falha ao conectar com o banco de dados Supabase.');
    } finally {
      setIsLoading(false);
    }
  }, [currentCompany.id, currentCompany.slug, currentUnit?.id]);

  // Recarrega os dados sempre que a empresa ou unidade ativa for alterada ou o seletor for fechado
  useEffect(() => {
    if (!isSelectorViewActive && currentCompany?.id) {
      loadData(currentCompany.id, currentCompany.slug === 'levo' ? currentUnit?.id : null);
    }
  }, [currentCompany?.id, currentCompany?.slug, currentUnit?.id, isSelectorViewActive, loadData]);

  // Perfil efetivo do usuário considerando o vínculo específico na empresa/unidade e painel atual
  const [effectiveProfile, setEffectiveProfile] = useState<UserProfile | null>(userProfile);

  useEffect(() => {
    let active = true;
    setEffectiveProfile(userProfile);
    if (userProfile && currentCompany?.id) {
      resolveEffectiveUserProfile(
        userProfile,
        currentCompany.id,
        currentCompany.slug === 'levo' ? currentUnit?.id : null
      ).then((resolved) => {
        if (active && resolved) {
          setEffectiveProfile(resolved);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [userProfile, currentCompany?.id, currentCompany?.slug, currentUnit?.id]);

  // Nível de acesso do usuário (Super Admin sempre tem acesso total)
  const userEmailNormalized = (session?.user?.email || '').toLowerCase().trim();
  const isKnownSuper = KNOWN_SUPER_ADMIN_EMAILS.includes(userEmailNormalized);
  const effectiveSuperAdmin = isSuperAdmin || isKnownSuper || effectiveProfile?.role === 'super_admin' || (effectiveProfile?.level ?? 0) >= 100;
  const userLevel = effectiveSuperAdmin ? ACCESS_LEVELS.SUPER_ADMIN : (effectiveProfile?.level ?? ACCESS_LEVELS.VIEWER);

  // Manipulador de Seleção de Empresa no CompanySelectorView dentro do painel
  const handleSelectCompany = (company: CompanyThemeConfig, unit?: CompanyUnitConfig | null) => {
    switchCompany(company.id, unit?.id);
    sessionStorage.setItem('company_selected_session', 'true');
    setIsSelectorViewActive(false);
  };

  // Aviários filtrados do produtor selecionado
  const aviariosOfSelectedProdutor = useMemo(() => {
    if (!selectedProdutorId) return [];
    return aviarios.filter(a => a.produtor_id === selectedProdutorId);
  }, [aviarios, selectedProdutorId]);

  // Manipulador de Seleção de Produtor
  const handleSelectProdutor = (produtorId: string) => {
    setSelectedProdutorId(produtorId);
    const avs = aviarios.filter(a => a.produtor_id === produtorId);
    if (avs.length > 0) {
      setSelectedAviarioId(avs[0].id);
    } else {
      setSelectedAviarioId('');
    }
  };

  // Navegar de outras visões para o Setup do Aviário
  const handleSelectProdutorAndAviario = (produtorId: string, aviarioId?: string) => {
    setSelectedProdutorId(produtorId);
    if (aviarioId) {
      setSelectedAviarioId(aviarioId);
    } else {
      const avs = aviarios.filter(a => a.produtor_id === produtorId);
      if (avs.length > 0) setSelectedAviarioId(avs[0].id);
    }
    setActiveTab('fichas');
  };

  // Aviário ativo para a Ficha
  const currentAviario = useMemo(() => {
    if (!selectedAviarioId) return null;
    return aviarios.find(a => a.id === selectedAviarioId) || null;
  }, [aviarios, selectedAviarioId]);

  // Produtores filtrados por busca global
  const filteredProdutores = useMemo(() => {
    if (!searchQuery.trim()) return produtores;
    const q = searchQuery.toLowerCase();
    return produtores.filter(p => p.nome.toLowerCase().includes(q));
  }, [produtores, searchQuery]);

  // Se o usuário solicitou trocar de empresa através do Header, exibe o seletor com as empresas autorizadas
  if (isSelectorViewActive) {
    return (
      <CompanySelectorView
        userCompanies={userCompanies}
        allCompanies={allCompanies}
        isSuperAdmin={isSuperAdmin}
        userEmail={session.user.email}
        onSelectCompany={handleSelectCompany}
        onLogout={onLogout}
        isPreLogin={false}
      />
    );
  }

  // Estatísticas consolidadas de status dos setups dos produtores
  const setupStats = useMemo(() => {
    return calculateProdutoresSetupStats(produtores, aviarios);
  }, [produtores, aviarios]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-sky-500 selection:text-white">
      
      {/* Top Header com Logo Oficial da Empresa Ativa, Switcher, Busca e Perfil */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenImportModal={() => setIsImportModalOpen(true)}
        onOpenTutorial={() => setIsTutorialOpen(true)}
        onOpenCompanySelector={() => setIsSelectorViewActive(true)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        totalProdutores={produtores.length}
        totalAviarios={aviarios.length}
        produtoresComSetup={setupStats.produtoresComSetup}
        produtoresPendentes={setupStats.produtoresPendentes}
        percentualComSetup={setupStats.percentualComSetup}
        percentualPendente={setupStats.percentualPendente}
        onOpenSetupStatusModal={(tab) => {
          setSetupStatusInitialTab(tab || 'concluidos');
          setIsSetupStatusModalOpen(true);
        }}
        userEmail={session.user.email}
        onLogout={onLogout}
        onOpenUserManagement={() => setIsUserManagementOpen(true)}
        userLevel={userLevel}
        userRole={effectiveSuperAdmin ? 'super_admin' : effectiveProfile?.role}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Banner de Erro de Conexão se houver */}
        {loadError && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <div>
                <p className="font-bold text-rose-200">Erro na Conexão com Supabase</p>
                <p>{loadError}</p>
              </div>
            </div>
            <button
              onClick={() => loadData(currentCompany.id, currentCompany.slug === 'levo' ? currentUnit?.id : null)}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Tentar Novamente
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="py-24 text-center space-y-4">
            <RefreshCw className="w-10 h-10 text-sky-400 animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-300">
              Carregando dados da {currentCompany.nome}{currentUnit ? ` (${currentUnit.nome})` : ''}...
            </p>
          </div>
        ) : produtores.length === 0 ? (
          /* Estado Vazio Limpo Escopado à Empresa Ativa */
          <div className="py-16 text-center space-y-3 max-w-xl mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-xl">
            <Home className="w-12 h-12 text-slate-600 mx-auto" />
            <h2 className="text-lg font-bold text-white">
              Nenhum produtor cadastrado em {currentCompany.nome}
              {currentUnit ? ` — Unidade ${currentUnit.nome}` : ''}
            </h2>
            <p className="text-xs text-slate-400">
              Baixe a planilha padrão oficial, preencha os dados e utilize o botão <strong className="text-sky-400">IMPORTAR PLANILHA</strong>.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <a
                href="/MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
                download="MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 hover:text-white border border-sky-500/30 text-xs font-bold transition-all shadow-sm cursor-pointer"
              >
                <span>Baixar Planilha Padrão (.xlsx)</span>
              </a>
              <button
                onClick={() => setIsTutorialOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs font-semibold transition-all shadow-sm cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-sky-400" />
                <span>Ver Tutorial da Plataforma</span>
              </button>
            </div>
          </div>
        ) : (
          /* Visões Principais do Sistema */
          <div>
            
            {/* VIEW 1: FICHAS DE SETUP */}
            {activeTab === 'fichas' && (
              <div className="space-y-6">
                {/* Filtro em Cascata: Produtor -> Extensionista -> Aviários -> Setup */}
                <CascadeFilterBar
                  produtores={filteredProdutores}
                  selectedProdutorId={selectedProdutorId}
                  onSelectProdutor={handleSelectProdutor}
                  aviariosOfProdutor={aviariosOfSelectedProdutor}
                  selectedAviarioId={selectedAviarioId}
                  onSelectAviario={setSelectedAviarioId}
                  searchFilter={searchQuery}
                  setSearchFilter={setSearchQuery}
                />

                {/* Ficha Técnica de Setup baseada no PDF oficial */}
                {currentAviario ? (
                  <FichaSetupCard
                    aviario={currentAviario}
                    allTecnicos={tecnicos}
                    allAviariosOfProdutor={aviariosOfSelectedProdutor}
                    onSetupUpdated={() => loadData(currentCompany.id, currentCompany.slug === 'levo' ? currentUnit?.id : null)}
                    userProfile={effectiveProfile}
                  />
                ) : (
                  <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center text-slate-400 space-y-3">
                    <Home className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm font-semibold">Nenhum aviário selecionado.</p>
                    <p className="text-xs text-slate-500">Selecione um aviário no filtro acima para visualizar a Ficha Técnica.</p>
                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: PRODUTORES */}
            {activeTab === 'produtores' && (
              <ProdutoresView
                produtores={produtores}
                aviarios={aviarios}
                tecnicos={tecnicos}
                onSelectProdutorAndAviario={handleSelectProdutorAndAviario}
                onRefresh={() => loadData(currentCompany.id, currentCompany.slug === 'levo' ? currentUnit?.id : null)}
                userLevel={userLevel}
              />
            )}

            {/* VIEW 3: TÉCNICOS / EXTENSIONISTAS */}
            {activeTab === 'tecnicos' && (
              <TecnicosView
                tecnicos={tecnicos}
                aviarios={aviarios}
                produtores={produtores}
                onSelectProdutorAndAviario={handleSelectProdutorAndAviario}
                onRefresh={() => loadData(currentCompany.id, currentCompany.slug === 'levo' ? currentUnit?.id : null)}
                userLevel={userLevel}
              />
            )}

            {/* VIEW 4: HISTÓRICO DE IMPORTAÇÕES */}
            {activeTab === 'historico' && (
              <ImportHistoryView
                logs={importLogs}
                isLoading={isLoading}
                onRefresh={() => loadData(currentCompany.id, currentCompany.slug === 'levo' ? currentUnit?.id : null)}
                onOpenImportModal={() => setIsImportModalOpen(true)}
                canImport={userLevel >= 80}
              />
            )}

          </div>
        )}

      </main>

      {/* Rodapé Dinâmico com Indicador da Empresa Ativa */}
      <footer className="no-print bg-slate-900/80 border-t border-slate-800 py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
          <span>{currentCompany.nome}{currentUnit ? ` • Unidade ${currentUnit.nome}` : ''} © 2026 • Ficha Cadastral e Setup de Granjas</span>
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Supabase Conectado ({produtores.length} produtores / {aviarios.length} aviários sincronizados)</span>
          </div>
        </div>
      </footer>

      {/* Modal de Importação com Escopo da Empresa Ativa */}
      <ImportModal
        isOpen={isImportModalOpen && userLevel >= 80}
        onClose={() => setIsImportModalOpen(false)}
        onImportSuccess={() => loadData(currentCompany.id, currentCompany.slug === 'levo' ? currentUnit?.id : null)}
        onViewHistory={() => {
          loadData(currentCompany.id, currentCompany.slug === 'levo' ? currentUnit?.id : null);
          setActiveTab('historico');
        }}
      />

      {/* Modal de Gestão de Usuários e Vínculos Multiempresa */}
      <UserManagementModal
        isOpen={isUserManagementOpen && userLevel >= 80}
        onClose={() => setIsUserManagementOpen(false)}
        currentUserLevel={userLevel}
        currentUserProfile={effectiveProfile}
      />

      {/* Modal de Tutorial Interativo & Guia da Plataforma */}
      <TutorialModal
        isOpen={isTutorialOpen}
        onClose={() => setIsTutorialOpen(false)}
        onNavigateTab={(tab) => {
          setActiveTab(tab);
          setIsTutorialOpen(false);
        }}
      />

      {/* Modal de Detalhamento do Status de Setups */}
      <SetupStatusModal
        isOpen={isSetupStatusModalOpen}
        onClose={() => setIsSetupStatusModalOpen(false)}
        initialTab={setupStatusInitialTab}
        produtores={produtores}
        aviarios={aviarios}
        tecnicos={tecnicos}
        onSelectProdutorAndAviario={handleSelectProdutorAndAviario}
      />

    </div>
  );
};

/**
 * Componente Raiz: Gerencia o Fluxo de Entrada Pré-Login, Seleção de Empresa e Autenticação
 */
export const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [showSplash, setShowSplash] = useState(false);
  const [isRecoveringPassword, setIsRecoveringPassword] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // Empresas disponíveis e autorizadas para o fluxo de autenticação e retorno
  const [userCompanies, setUserCompanies] = useState<CompanyThemeConfig[]>(INITIAL_COMPANIES_LIST);
  const [allCompanies, setAllCompanies] = useState<CompanyThemeConfig[]>(INITIAL_COMPANIES_LIST);

  // Empresa e Unidade selecionadas antes do login pelo usuário ou restauradas da sessão persistida
  const [selectedCompanyForLogin, setSelectedCompanyForLogin] = useState<CompanyThemeConfig | null>(() => {
    const savedSlug = typeof window !== 'undefined' ? localStorage.getItem('active_company_slug') : null;
    const savedId = typeof window !== 'undefined' ? localStorage.getItem('active_company_id') : null;
    return findCompany(savedSlug) || findCompany(savedId) || null;
  });
  const [selectedUnitForLogin, setSelectedUnitForLogin] = useState<CompanyUnitConfig | null>(() => {
    const savedUnitId = typeof window !== 'undefined' ? localStorage.getItem('active_unit_id') : null;
    return getUnitById(savedUnitId);
  });

  const loadUserProfile = async () => {
    const profile = await fetchMyProfile();
    setUserProfile(profile);
    return profile;
  };

  const loadUserCompaniesForSession = useCallback(async (currentSession: Session | null, profileOverride?: UserProfile | null) => {
    try {
      const { data: dbEmpresas } = await supabase
        .from('empresas')
        .select('*')
        .eq('ativo', true)
        .order('nome', { ascending: true });

      const available = dbEmpresas && dbEmpresas.length > 0
        ? dbEmpresas.map(d => ({ ...(findCompany(d.slug) || findCompany(d.id) || DEFAULT_COMPANY), ...d }))
        : INITIAL_COMPANIES_LIST;

      setAllCompanies(available);

      if (!currentSession?.user) {
        setUserCompanies(available);
        return;
      }

      const emailNormalized = (currentSession.user.email || '').toLowerCase().trim();
      const KNOWN_SUPER_ADMIN_EMAILS = [
        'lucas_zinatto@hotmail.com',
        'lucas.zinatto@belloalimentos.com.br',
        'joao.moraes@belloalimentos.com.br'
      ];

      const profile = profileOverride !== undefined ? profileOverride : userProfile;
      const isSuper = KNOWN_SUPER_ADMIN_EMAILS.includes(emailNormalized) ||
                      profile?.role === 'super_admin' ||
                      (profile?.level ?? 0) >= 100;

      if (isSuper) {
        setUserCompanies(available);
        return;
      }

      const { data: panelData } = await supabase
        .from('usuario_empresa_painel')
        .select('empresa_id, ativo')
        .eq('user_id', currentSession.user.id)
        .eq('painel_id', 'ficha_cadastral')
        .eq('ativo', true);

      const { data: ueData } = await supabase
        .from('usuarios_empresas')
        .select('empresa_id, ativo')
        .eq('user_id', currentSession.user.id)
        .eq('ativo', true);

      const allowedIds = new Set([
        ...(panelData || []).map(p => p.empresa_id),
        ...(ueData || []).map(u => u.empresa_id)
      ]);

      if (allowedIds.size > 0) {
        const filtered = available.filter(c => allowedIds.has(c.id));
        setUserCompanies(filtered.length > 0 ? filtered : available);
      } else {
        setUserCompanies(available);
      }
    } catch {
      setUserCompanies(INITIAL_COMPANIES_LIST);
    }
  }, [userProfile]);

  useEffect(() => {
    let isMounted = true;

    // 1. Obter sessão atual salva
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!isMounted) return;
      setSession(session);
      if (session) {
        const prof = await loadUserProfile();
        if (isMounted) {
          await loadUserCompaniesForSession(session, prof);
        }
      } else {
        await loadUserCompaniesForSession(null);
      }
      if (isMounted) {
        setIsAuthChecking(false);
      }
    });

    // 2. Escutar mudanças na autenticação
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      if (!isMounted) return;
      setSession(currentSession);
      if (currentSession) {
        if (event === 'PASSWORD_RECOVERY') {
          setIsRecoveringPassword(true);
        }
        if (event === 'SIGNED_IN' && !currentSession.user?.user_metadata?.force_password_change) {
          // Só exibe splash de transição se for um login recém-executado
          const isFreshLogin = sessionStorage.getItem('is_fresh_login') === 'true';
          if (isFreshLogin) {
            sessionStorage.removeItem('is_fresh_login');
            setShowSplash(true);
            setTimeout(() => {
              if (isMounted) setShowSplash(false);
            }, 1200);
          }
        }
        const prof = await loadUserProfile();
        if (isMounted) {
          await loadUserCompaniesForSession(currentSession, prof);
        }
      } else {
        setUserProfile(null);
        setSelectedCompanyForLogin(null);
        setSelectedUnitForLogin(null);
        localStorage.removeItem('active_company_id');
        localStorage.removeItem('active_company_slug');
        localStorage.removeItem('active_unit_id');
        sessionStorage.removeItem('company_selected_session');
        sessionStorage.removeItem('is_fresh_login');
        if (isMounted) {
          await loadUserCompaniesForSession(null);
        }
      }
      if (isMounted) {
        setIsAuthChecking(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    sessionStorage.removeItem('company_selected_session');
    sessionStorage.removeItem('is_fresh_login');
    localStorage.removeItem('active_company_id');
    localStorage.removeItem('active_company_slug');
    localStorage.removeItem('active_unit_id');
    setSelectedCompanyForLogin(null);
    setSelectedUnitForLogin(null);
    setSession(null);
    setUserProfile(null);
  };

  // 1. Tela de Carregamento da Autenticação
  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center space-y-4">
        <RefreshCw className="w-8 h-8 text-sky-400 animate-spin" />
        <p className="text-xs font-semibold text-slate-400">Verificando sessão segura...</p>
      </div>
    );
  }

  // 2. FLUXO PRÉ-LOGIN / PRIMEIRO ACESSO / RECUPERAÇÃO:
  // Se o usuário NÃO está autenticado (ou precisa atualizar senha/recuperar):
  const forcePasswordChange = session?.user?.user_metadata?.force_password_change === true;
  
  if (!session || forcePasswordChange || isRecoveringPassword) {
    // 2.1 Se ainda não selecionou a empresa (ou se clicou em voltar para seleção de empresa),
    // exibe confiavelmente a tela "SELECIONE A EMPRESA":
    if (!selectedCompanyForLogin && !isRecoveringPassword) {
      const emailNormalized = (session?.user?.email || '').toLowerCase().trim();
      const isSuper = Boolean(
        (session?.user?.email && [
          'lucas_zinatto@hotmail.com',
          'lucas.zinatto@belloalimentos.com.br',
          'joao.moraes@belloalimentos.com.br'
        ].includes(emailNormalized)) ||
        userProfile?.role === 'super_admin' ||
        (userProfile?.level ?? 0) >= 100
      );

      return (
        <CompanySelectorView
          isPreLogin={!session}
          userCompanies={userCompanies}
          allCompanies={allCompanies}
          isSuperAdmin={isSuper}
          userEmail={session?.user?.email}
          onSelectCompany={(company, unit) => {
            setSelectedCompanyForLogin(company);
            setSelectedUnitForLogin(unit || null);
            localStorage.setItem('active_company_id', company.id);
            localStorage.setItem('active_company_slug', company.slug);
            if (unit) {
              localStorage.setItem('active_unit_id', unit.id);
            } else {
              localStorage.removeItem('active_unit_id');
            }
          }}
          onLogout={handleLogout}
        />
      );
    }

    // 2.2 Após selecionar a empresa (e unidade, caso Levo), abre a tela de LOGIN / PRIMEIRO ACESSO DA EMPRESA ESCOLHIDA
    return (
      <LoginView 
        company={selectedCompanyForLogin || DEFAULT_COMPANY}
        unit={selectedUnitForLogin}
        onBackToCompanySelect={() => {
          setSelectedCompanyForLogin(null);
          setSelectedUnitForLogin(null);
          localStorage.removeItem('active_company_id');
          localStorage.removeItem('active_company_slug');
          localStorage.removeItem('active_unit_id');
        }}
        onLoginSuccess={(company, unit) => {
          sessionStorage.setItem('is_fresh_login', 'true');
          const comp = company || selectedCompanyForLogin;
          if (comp) {
            setSelectedCompanyForLogin(comp);
            localStorage.setItem('active_company_id', comp.id);
            localStorage.setItem('active_company_slug', comp.slug);
          }
          if (unit) {
            setSelectedUnitForLogin(unit);
            localStorage.setItem('active_unit_id', unit.id);
          } else {
            localStorage.removeItem('active_unit_id');
          }
          setIsRecoveringPassword(false);
          loadUserProfile();
        }} 
        initialSession={session} 
        isRecovering={isRecoveringPassword}
      />
    );
  }

  // 3. Splash de Transição (Pós-login)
  if (showSplash) {
    const splashCompany = selectedCompanyForLogin || 
                          findCompany(localStorage.getItem('active_company_slug')) ||
                          findCompany(localStorage.getItem('active_company_id'));

    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center relative overflow-hidden z-[100]">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950"></div>
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-sky-500/20 rounded-full blur-3xl"></div>
        
        {splashCompany ? (
          <CompanyLogo
            company={splashCompany}
            variant="card"
            className="h-20 w-auto"
            containerClassName="rounded-3xl p-6 shadow-[0_0_80px_rgba(56,189,248,0.8)] border border-sky-400 z-10 animate-logo-transition"
          />
        ) : (
          <div className="w-24 h-24 rounded-3xl bg-slate-900/80 border border-slate-700/80 animate-pulse flex items-center justify-center">
            <RefreshCw className="w-8 h-8 text-sky-400 animate-spin" />
          </div>
        )}
      </div>
    );
  }

  // 4. Usuário Autenticado: Entra no Painel da Empresa Ativa
  return (
    <CompanyProvider userProfile={userProfile}>
      <AppMain
        session={session}
        userProfile={userProfile}
        onLogout={handleLogout}
      />
    </CompanyProvider>
  );
};

export default App;
