import React, { useState, useRef, useEffect } from 'react';
import {
  UploadCloud,
  Layers,
  Users,
  UserCheck,
  History,
  LogOut,
  Settings,
  BookOpen,
  ChevronDown,
  Check,
  Building2,
  Grid,
  Download,
  Menu,
  X,
  LucideIcon
} from 'lucide-react';
import { CompanyLogo } from './CompanyLogo';
import { useCompany } from '../context/CompanyContext';

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  extensionista: 'Extensionista',
  viewer: 'Visualizador'
};

interface HeaderProps {
  activeTab: 'fichas' | 'produtores' | 'tecnicos' | 'historico';
  setActiveTab: (tab: 'fichas' | 'produtores' | 'tecnicos' | 'historico') => void;
  onOpenImportModal: () => void;
  onOpenTutorial?: () => void;
  onOpenCompanySelector?: () => void;
  totalProdutores: number;
  totalAviarios: number;
  userEmail?: string;
  onLogout?: () => void;
  onOpenUserManagement?: () => void;
  userLevel?: number;
  userRole?: string;
  produtoresComSetup?: number;
  produtoresPendentes?: number;
  percentualComSetup?: number;
  percentualPendente?: number;
  onOpenSetupStatusModal?: (tab?: 'concluidos' | 'pendentes') => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onOpenImportModal,
  onOpenTutorial,
  onOpenCompanySelector,
  totalProdutores,
  totalAviarios,
  userEmail,
  onLogout,
  onOpenUserManagement,
  userLevel = 10,
  userRole = 'viewer',
  produtoresComSetup = 0,
  produtoresPendentes = 0,
  percentualComSetup = 0,
  percentualPendente = 0,
  onOpenSetupStatusModal
}) => {
  const { currentCompany, currentUnit, userCompanies, isSuperAdmin, switchCompany } = useCompany();
  const [isCompanyMenuOpen, setIsCompanyMenuOpen] = useState(false);
  const companyMenuRef = useRef<HTMLDivElement>(null);

  const roleLabel = ROLE_LABELS[userRole] || ROLE_LABELS.viewer;

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (companyMenuRef.current && !companyMenuRef.current.contains(event.target as Node)) {
        setIsCompanyMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const canSwitchCompany = isSuperAdmin || userCompanies.length > 1 || currentCompany.slug === 'levo';

  // Menu "Mais" do celular (estado apenas visual)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navItems: {
    id: HeaderProps['activeTab'];
    label: string;
    shortLabel: string;
    icon: LucideIcon;
    count?: number;
  }[] = [
    { id: 'fichas', label: 'Fichas de Setup', shortLabel: 'Fichas', icon: Layers },
    { id: 'produtores', label: 'Produtores', shortLabel: 'Produtores', icon: Users, count: totalProdutores },
    { id: 'tecnicos', label: 'Extensionistas / Técnicos', shortLabel: 'Técnicos', icon: UserCheck },
    { id: 'historico', label: 'Histórico de Importações', shortLabel: 'Histórico', icon: History }
  ];

  // Indicadores clicáveis de status dos setups (menu lateral no computador, topo da página no celular)
  const setupIndicators = onOpenSetupStatusModal && (
    <>
      <button
        type="button"
        onClick={() => onOpenSetupStatusModal('concluidos')}
        className="w-full text-left rounded-lg border border-line bg-surface p-3 hover:border-line-strong transition-colors"
        title="Clique para ver detalhamento dos Produtores com Setup Concluído"
      >
        <span className="block text-xs text-ink-2">Produtores com setup</span>
        <span className="flex items-baseline justify-between gap-2 mt-0.5">
          <span className="text-lg font-semibold text-ink tabular-nums">
            {produtoresComSetup}
            <span className="text-sm font-normal text-ink-3"> / {totalProdutores}</span>
          </span>
          <span className="text-xs font-semibold text-emerald-800 tabular-nums">{percentualComSetup.toFixed(2)}%</span>
        </span>
        <span className="block h-1.5 mt-2 rounded-full bg-line overflow-hidden">
          <span
            className="block h-full rounded-full bg-emerald-600"
            style={{ width: `${Math.min(100, Math.max(0, percentualComSetup))}%` }}
          />
        </span>
      </button>

      <button
        type="button"
        onClick={() => onOpenSetupStatusModal('pendentes')}
        className="w-full text-left rounded-lg border border-line bg-surface p-3 hover:border-line-strong transition-colors"
        title="Clique para ver detalhamento dos Produtores Pendentes de Setup"
      >
        <span className="block text-xs text-ink-2">Faltam cadastrar</span>
        <span className="flex items-baseline justify-between gap-2 mt-0.5">
          <span className="text-lg font-semibold text-ink tabular-nums">{produtoresPendentes}</span>
          <span className="text-xs font-semibold text-amber-800 tabular-nums">{percentualPendente.toFixed(2)}%</span>
        </span>
        <span className="block h-1.5 mt-2 rounded-full bg-line overflow-hidden">
          <span
            className="block h-full rounded-full bg-amber-500"
            style={{ width: `${Math.min(100, Math.max(0, percentualPendente))}%` }}
          />
        </span>
      </button>
    </>
  );

  const menuItemClass =
    'w-full min-h-11 flex items-center gap-3 px-3 rounded-lg text-sm font-medium text-ink-2 hover:text-ink hover:bg-sunken transition-colors';

  return (
    <>
      {/* ===================================================================== */}
      {/* COMPUTADOR: menu lateral fixo                                         */}
      {/* ===================================================================== */}
      <aside className="no-print hidden lg:flex fixed inset-y-0 left-0 z-40 w-64 flex-col bg-surface border-r border-line overflow-y-auto">
        <div className="p-4">
          <CompanyLogo
            company={currentCompany}
            variant="card"
            className="h-10 w-auto"
            containerClassName="h-16 w-full px-4 py-2 shadow-none"
          />
          <p className="mt-3 text-sm font-semibold text-ink leading-tight">{currentCompany.nome}</p>
          <p className="text-xs text-ink-3">{currentUnit ? `Unidade ${currentUnit.nome}` : 'Set Up Granja'}</p>
        </div>

        <nav aria-label="Navegação principal" className="px-3 space-y-1">
          {navItems.map(({ id, label, icon: Icon, count }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-11 flex items-center gap-3 px-3 rounded-lg text-sm text-left transition-colors ${
                  isActive
                    ? 'bg-accent text-white font-semibold'
                    : 'text-ink-2 font-medium hover:bg-sunken hover:text-ink'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="flex-1">{label}</span>
                {count !== undefined && <span className="text-xs tabular-nums">{count}</span>}
              </button>
            );
          })}
        </nav>

        <div className="px-3 pt-5 space-y-2">
          {setupIndicators}
          <p className="px-1 text-xs text-ink-3 tabular-nums">{totalAviarios} aviários cadastrados</p>
        </div>

        <div className="mt-auto p-3 space-y-1">
          {onOpenTutorial && (
            <button
              id="btn-abrir-tutorial"
              type="button"
              onClick={onOpenTutorial}
              className={menuItemClass}
              title="Como usar a plataforma (Tutorial Interativo e Guia Rápido)"
            >
              <BookOpen className="w-[18px] h-[18px] shrink-0" />
              <span>Como usar</span>
            </button>
          )}
          {userLevel >= 80 && onOpenUserManagement && (
            <button
              type="button"
              onClick={onOpenUserManagement}
              className={menuItemClass}
              title="Gestão de Usuários e Empresas"
            >
              <Settings className="w-[18px] h-[18px] shrink-0" />
              <span>Usuários e empresas</span>
            </button>
          )}
          {onLogout && (
            <div className="flex items-center gap-2 pt-3 mt-2 border-t border-line">
              {userEmail && (
                <div className="flex-1 min-w-0 px-1" title={userEmail}>
                  <p className="text-sm font-medium text-ink truncate">{userEmail.split('@')[0]}</p>
                  <p className="text-xs text-ink-3">{roleLabel}</p>
                </div>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="min-h-11 flex items-center gap-2 px-3 rounded-lg text-sm font-medium text-rose-800 hover:bg-rose-50 transition-colors"
                title="Sair da Conta"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ===================================================================== */}
      {/* BARRA SUPERIOR: empresa ativa e planilhas                             */}
      {/* ===================================================================== */}
      <header className="no-print sticky top-0 z-30 bg-surface border-b border-line">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center gap-3">
          <CompanyLogo
            company={currentCompany}
            variant="card"
            className="h-7 w-auto"
            containerClassName="lg:hidden h-10 w-20 px-2 py-1 shrink-0 shadow-none"
          />

          {/* Seletor / troca de empresa e unidade */}
          <div className="relative min-w-0 flex-1 lg:flex-none" ref={companyMenuRef}>
            <button
              type="button"
              onClick={() => canSwitchCompany && setIsCompanyMenuOpen(!isCompanyMenuOpen)}
              disabled={!canSwitchCompany}
              aria-expanded={isCompanyMenuOpen}
              className={`max-w-full min-h-11 flex items-center gap-2 px-3 rounded-lg text-sm font-semibold text-ink text-left transition-colors ${
                canSwitchCompany ? 'border border-line-strong hover:bg-sunken' : ''
              }`}
              title={canSwitchCompany ? 'Trocar de empresa ou unidade' : `Empresa atual: ${currentCompany.nome}`}
            >
              <Building2 className="w-4 h-4 shrink-0 text-accent" />
              <span className="truncate">
                {currentUnit ? `${currentCompany.nome} (${currentUnit.nome})` : currentCompany.nome}
              </span>
              {canSwitchCompany && (
                <ChevronDown className={`w-4 h-4 shrink-0 text-ink-3 transition-transform ${isCompanyMenuOpen ? 'rotate-180' : ''}`} />
              )}
            </button>

            {isCompanyMenuOpen && (
              <div className="absolute left-0 mt-2 w-72 bg-surface border border-line rounded-xl shadow-xl p-2 z-50">
                <div className="px-3 py-2 border-b border-line flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink-3">Empresa ativa</span>
                  {onOpenCompanySelector && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCompanyMenuOpen(false);
                        onOpenCompanySelector();
                      }}
                      className="min-h-8 text-xs text-accent hover:text-accent-strong font-semibold flex items-center gap-1.5"
                      title="Ver tela com todos os cards"
                    >
                      <Grid className="w-3.5 h-3.5" />
                      <span>Ver Cards</span>
                    </button>
                  )}
                </div>

                <div className="py-1 space-y-1">
                  {userCompanies.map((comp) => {
                    const isLevo = comp.slug === 'levo';

                    if (isLevo) {
                      return (
                        <div key={comp.id}>
                          <div className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-ink-2">
                            <CompanyLogo
                              company={comp}
                              variant="card"
                              className="h-5 w-auto"
                              containerClassName="w-9 h-7 p-0.5 shrink-0 border border-line shadow-none"
                            />
                            <span>{comp.nome}</span>
                          </div>
                          {['LEVO_UMUARAMA', 'LEVO_CAPANEMA'].map((unitId) => {
                            const unitName = unitId === 'LEVO_UMUARAMA' ? 'Umuarama' : 'Capanema';
                            const isUnitSelected = currentCompany.id === comp.id && currentUnit?.id === unitId;
                            return (
                              <button
                                key={unitId}
                                type="button"
                                onClick={() => {
                                  switchCompany(comp.id, unitId);
                                  setIsCompanyMenuOpen(false);
                                }}
                                className={`w-full min-h-11 flex items-center justify-between pl-14 pr-3 rounded-lg text-sm transition-colors ${
                                  isUnitSelected
                                    ? 'bg-accent-soft text-accent font-semibold'
                                    : 'text-ink-2 hover:bg-sunken hover:text-ink'
                                }`}
                              >
                                <span className="truncate">{unitName}</span>
                                {isUnitSelected && <Check className="w-4 h-4 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      );
                    }

                    const isSelected = comp.id === currentCompany.id && !currentUnit;
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => {
                          switchCompany(comp.id, null);
                          setIsCompanyMenuOpen(false);
                        }}
                        className={`w-full min-h-11 flex items-center justify-between px-3 rounded-lg text-sm transition-colors ${
                          isSelected
                            ? 'bg-accent-soft text-accent font-semibold'
                            : 'text-ink-2 hover:bg-sunken hover:text-ink'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <CompanyLogo
                            company={comp}
                            variant="card"
                            className="h-5 w-auto"
                            containerClassName="w-9 h-7 p-0.5 shrink-0 border border-line shadow-none"
                          />
                          <span className="truncate">{comp.nome}</span>
                        </span>
                        {isSelected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Planilhas (computador) */}
          <div className="hidden lg:flex items-center gap-2 ml-auto">
            <a
              id="btn-baixar-planilha-padrao"
              href="/MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
              download="MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
              className="min-h-11 flex items-center gap-2 px-4 rounded-lg text-sm font-medium text-ink border border-line-strong hover:bg-sunken transition-colors"
              title="Baixar Modelo Oficial de Planilha Excel (.xlsx)"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Baixar planilha padrão</span>
            </a>

            {/* Permitido para Super Admin ou Administrador da empresa ativa */}
            {userLevel >= 80 && (
              <button
                id="btn-importar-base-unico"
                type="button"
                onClick={onOpenImportModal}
                className="min-h-11 flex items-center gap-2 px-4 rounded-lg text-sm font-semibold text-white bg-accent hover:bg-accent-strong transition-colors"
              >
                <UploadCloud className="w-4 h-4" />
                <span>Importar planilha</span>
              </button>
            )}
          </div>

          {/* Menu "Mais" (celular e tablet) */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Abrir menu"
            className="lg:hidden shrink-0 w-11 h-11 flex items-center justify-center rounded-lg border border-line-strong text-ink hover:bg-sunken transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Indicadores no topo da página (celular e tablet) */}
      <div className="no-print lg:hidden w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 grid grid-cols-2 gap-3">
        {setupIndicators}
      </div>

      {/* ===================================================================== */}
      {/* CELULAR: navegação inferior                                           */}
      {/* ===================================================================== */}
      <nav
        aria-label="Navegação principal"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line grid grid-cols-4 pb-[env(safe-area-inset-bottom)]"
      >
        {navItems.map(({ id, label, shortLabel, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={label}
              className={`h-16 flex flex-col items-center justify-center gap-1 text-xs transition-colors ${
                isActive ? 'text-accent font-semibold' : 'text-ink-3 font-medium'
              }`}
            >
              <span className={`px-4 py-1 rounded-full ${isActive ? 'bg-accent-soft' : ''}`}>
                <Icon className="w-5 h-5" />
              </span>
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {isMobileMenuOpen && (
        <div
          className="no-print lg:hidden fixed inset-0 z-50 bg-ink/50 flex items-end sm:items-center sm:justify-center"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Menu"
            className="w-full sm:max-w-sm bg-surface rounded-t-2xl sm:rounded-2xl p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pl-3 pb-2 mb-2 border-b border-line">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink truncate">{userEmail || 'Menu'}</p>
                <p className="text-xs text-ink-3">{roleLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Fechar menu"
                className="w-11 h-11 shrink-0 flex items-center justify-center rounded-lg text-ink-2 hover:bg-sunken"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {userLevel >= 80 && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenImportModal();
                }}
                className={menuItemClass}
              >
                <UploadCloud className="w-5 h-5 shrink-0" />
                <span>Importar planilha</span>
              </button>
            )}
            <a
              href="/MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
              download="MODELO_IMPORTACAO_FICHAS_SETUP.xlsx"
              onClick={() => setIsMobileMenuOpen(false)}
              className={menuItemClass}
            >
              <Download className="w-5 h-5 shrink-0" />
              <span>Baixar planilha padrão</span>
            </a>
            {userLevel >= 80 && onOpenUserManagement && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenUserManagement();
                }}
                className={menuItemClass}
              >
                <Settings className="w-5 h-5 shrink-0" />
                <span>Usuários e empresas</span>
              </button>
            )}
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenTutorial();
                }}
                className={menuItemClass}
              >
                <BookOpen className="w-5 h-5 shrink-0" />
                <span>Como usar</span>
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-11 mt-1 flex items-center gap-3 px-3 rounded-lg text-sm font-medium text-rose-800 hover:bg-rose-50 transition-colors"
              >
                <LogOut className="w-5 h-5 shrink-0" />
                <span>Sair</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};
