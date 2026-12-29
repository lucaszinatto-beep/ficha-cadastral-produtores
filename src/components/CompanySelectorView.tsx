import React, { useState } from 'react';
import { CompanyThemeConfig, INITIAL_COMPANIES_LIST, DEFAULT_COMPANY, LEVO_UNITS, findCompany } from '../config/companies';
import { CompanyUnitConfig } from '../types/database';
import { CompanyLogo } from './CompanyLogo';
import { ArrowRight, ArrowLeft, Lock, LogOut, CheckCircle2 } from 'lucide-react';

interface CompanySelectorViewProps {
  userCompanies?: CompanyThemeConfig[];
  allCompanies?: CompanyThemeConfig[];
  isSuperAdmin?: boolean;
  userEmail?: string;
  onSelectCompany: (company: CompanyThemeConfig, unit?: CompanyUnitConfig | null) => void;
  onLogout?: () => void;
  isPreLogin?: boolean;
  initialViewingCompany?: CompanyThemeConfig | null;
}

export const CompanySelectorView: React.FC<CompanySelectorViewProps> = ({
  userCompanies = INITIAL_COMPANIES_LIST,
  allCompanies = INITIAL_COMPANIES_LIST,
  isSuperAdmin = false,
  userEmail,
  onSelectCompany,
  onLogout,
  isPreLogin = false,
  initialViewingCompany = null
}) => {
  const authorizedIds = new Set(userCompanies.map(c => c.id));
  
  // Empresa selecionada inicialmente (prioriza persistência do active_company_slug / active_company_id ou primeira disponível)
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(() => {
    const savedSlug = typeof window !== 'undefined' ? localStorage.getItem('active_company_slug') : null;
    const savedId = typeof window !== 'undefined' ? localStorage.getItem('active_company_id') : null;
    const resolved = findCompany(savedSlug) || findCompany(savedId);
    if (resolved && allCompanies.some(c => c.id === resolved.id || c.slug === resolved.slug)) {
      return resolved.id;
    }
    return allCompanies[0]?.id || DEFAULT_COMPANY.id;
  });

  // Estado que controla se o submenu de unidades de uma empresa específica (Levo Alimentos) está aberto
  const [viewingUnitsForCompany, setViewingUnitsForCompany] = useState<CompanyThemeConfig | null>(initialViewingCompany);

  const activeSelectedCompany = allCompanies.find(c => c.id === selectedCompanyId) || 
                                findCompany(selectedCompanyId) || 
                                allCompanies[0] || 
                                DEFAULT_COMPANY;

  // Conta e saída (apenas quando já autenticado)
  const accountArea = !isPreLogin && (
    <div className="flex items-center gap-3 min-w-0">
      {userEmail && (
        <div className="hidden sm:block text-right min-w-0">
          <p className="text-sm font-medium text-ink truncate max-w-56">{userEmail}</p>
          {isSuperAdmin && <p className="text-xs text-ink-3">Super Admin</p>}
        </div>
      )}
      {onLogout && (
        <button
          type="button"
          onClick={onLogout}
          className="min-h-11 flex items-center gap-2 px-3 rounded-lg text-sm font-medium text-rose-800 hover:bg-rose-50 transition-colors"
          title="Sair da Conta"
        >
          <LogOut className="w-4 h-4" />
          <span>Sair</span>
        </button>
      )}
    </div>
  );

  // Renderiza o submenu de unidades da Levo Alimentos
  if (viewingUnitsForCompany && viewingUnitsForCompany.slug === 'levo') {
    const levoCompany = viewingUnitsForCompany;
    const units = levoCompany.units && levoCompany.units.length > 0 ? levoCompany.units : LEVO_UNITS;

    return (
      <div
        className="min-h-screen bg-canvas text-ink flex flex-col font-sans"
        style={{ '--company-accent': levoCompany.cor_primaria } as React.CSSProperties}
      >
        <header className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setViewingUnitsForCompany(null)}
            className="min-h-11 inline-flex items-center gap-2 pr-3 rounded-lg text-sm font-medium text-ink-2 hover:text-ink"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para empresas</span>
          </button>
          {accountArea}
        </header>

        <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 flex flex-col justify-center">
          <CompanyLogo
            company={levoCompany}
            variant="card"
            className="h-full w-full"
            containerClassName="w-40 h-16 p-2 border border-line shadow-none"
          />
          <h1 className="mt-5 text-2xl sm:text-3xl font-semibold text-ink">Selecione a unidade</h1>
          <p className="mt-1 text-sm text-ink-2">Escolha a unidade da Levo Alimentos que deseja acessar</p>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {units.map((unit) => (
              <button
                key={unit.id}
                type="button"
                onClick={() => onSelectCompany(levoCompany, unit)}
                className="group text-left p-5 rounded-xl border border-line-strong bg-surface hover:border-accent hover:bg-accent-soft transition-colors flex items-center justify-between gap-4"
              >
                <span className="min-w-0">
                  <span className="block text-lg font-semibold text-ink">{unit.nome}</span>
                  <span className="block text-sm text-ink-2">Levo Alimentos</span>
                  <span className="block mt-1 text-xs text-ink-3">Código interno: {unit.id}</span>
                </span>
                <ArrowRight className="w-5 h-5 shrink-0 text-accent" />
              </button>
            ))}
          </div>
        </main>

        <footer className="py-5 px-4 text-center text-xs text-ink-3">
          <p>Levo Alimentos • Gestão Integrada por Unidade © 2026</p>
        </footer>
      </div>
    );
  }

  // Visualização Padrão: 4 Empresas
  return (
    <div
      className="min-h-screen bg-canvas text-ink flex flex-col font-sans"
      style={{ '--company-accent': activeSelectedCompany.cor_primaria } as React.CSSProperties}
    >
      <header className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 min-h-19 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink">Ficha Cadastral e Setup de Granjas</p>
        {accountArea}
      </header>

      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 flex flex-col justify-center">
        <h1 className="text-2xl sm:text-3xl font-semibold text-ink">Selecione a empresa</h1>
        <p className="mt-1 text-sm text-ink-2">Escolha a empresa que deseja acessar</p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {allCompanies.map((company) => {
            const isAuthorized = isPreLogin || isSuperAdmin || authorizedIds.has(company.id);
            const isSelected = isPreLogin && selectedCompanyId === company.id;
            const isLevo = company.slug === 'levo';

            return (
              <button
                key={company.id}
                type="button"
                onClick={() => {
                  if (!isAuthorized) return;
                  if (isLevo) {
                    // REGRA OBRIGATÓRIA: Clicar em Levo Alimentos NÃO abre login imediatamente,
                    // abre o submenu de seleção de unidade!
                    setSelectedCompanyId(company.id);
                    setViewingUnitsForCompany(company);
                    return;
                  }

                  if (isPreLogin) {
                    if (selectedCompanyId === company.id) {
                      onSelectCompany(company, null);
                    } else {
                      setSelectedCompanyId(company.id);
                    }
                  } else {
                    onSelectCompany(company, null);
                  }
                }}
                disabled={!isAuthorized}
                aria-pressed={isPreLogin ? isSelected : undefined}
                className={`text-left p-3 sm:p-4 rounded-xl border bg-surface transition-colors flex sm:flex-col items-center sm:items-stretch gap-4 ${
                  isSelected
                    ? 'border-accent ring-2 ring-accent'
                    : isAuthorized
                    ? 'border-line-strong hover:border-accent'
                    : 'border-line opacity-60 cursor-not-allowed'
                }`}
              >
                <CompanyLogo
                  company={company}
                  variant="card"
                  className="h-full w-full"
                  containerClassName="w-28 h-16 sm:w-full sm:h-24 p-2.5 border border-line shrink-0 shadow-none"
                />

                <span className="flex-1 min-w-0 flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-base font-semibold text-ink">{company.nome}</span>
                    <span className="block text-sm text-ink-2">
                      {isLevo
                        ? 'Umuarama e Capanema'
                        : !isAuthorized
                        ? 'Bloqueado'
                        : isSelected
                        ? 'Selecionada'
                        : isPreLogin
                        ? 'Selecionar'
                        : 'Autorizado'}
                    </span>
                  </span>
                  {!isAuthorized ? (
                    <Lock className="w-5 h-5 shrink-0 text-ink-3" />
                  ) : isSelected ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-accent" />
                  ) : (
                    <ArrowRight className="w-5 h-5 shrink-0 text-ink-3" />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Botão de Acesso ao Login (Visível no fluxo inicial pré-login) */}
        {isPreLogin && (
          <button
            type="button"
            onClick={() => {
              if (activeSelectedCompany.slug === 'levo') {
                setViewingUnitsForCompany(activeSelectedCompany);
              } else {
                onSelectCompany(activeSelectedCompany, null);
              }
            }}
            className="mt-6 w-full min-h-12 flex items-center justify-center gap-3 px-6 rounded-lg text-sm font-semibold text-white bg-accent hover:bg-accent-strong transition-colors"
          >
            <span>
              {activeSelectedCompany.slug === 'levo'
                ? 'Selecionar unidade da Levo Alimentos'
                : `Acessar login da ${activeSelectedCompany.nome}`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </main>

      {/* Rodapé e Assinatura do Criador — Marca Oficial Lucas Zinatto */}
      <footer className="py-5 px-4 text-center text-xs text-ink-3 space-y-1">
        <p>Criado por <span className="font-semibold text-ink-2">Lucas Zinatto</span></p>
        <p>Plataforma de Ambiência e Setup de Granjas • Multiempresa © 2026</p>
      </footer>
    </div>
  );
};
