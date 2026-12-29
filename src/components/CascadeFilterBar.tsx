import React, { useState, useMemo, useEffect } from 'react';
import { Search } from 'lucide-react';
import { Produtor, Aviario } from '../types/database';

interface CascadeFilterBarProps {
  produtores: Produtor[];
  selectedProdutorId: string;
  onSelectProdutor: (id: string) => void;
  aviariosOfProdutor: Aviario[];
  selectedAviarioId: string;
  onSelectAviario: (id: string) => void;
  searchFilter: string;
  setSearchFilter: (term: string) => void;
}

export const CascadeFilterBar: React.FC<CascadeFilterBarProps> = ({
  produtores,
  selectedProdutorId,
  onSelectProdutor,
  aviariosOfProdutor,
  selectedAviarioId,
  onSelectAviario,
  searchFilter,
  setSearchFilter
}) => {
  // Passo 2: Filtro de Extensionista
  const [selectedTecnicoId, setSelectedTecnicoId] = useState<string>('all');
  
  // Busca rápida interna de aviários
  const [aviarioSearch, setAviarioSearch] = useState<string>('');

  // Lista de Extensionistas distintos deste produtor
  const tecnicosOfProdutor = useMemo(() => {
    const map = new Map<string, { id: string; nome: string; count: number }>();
    aviariosOfProdutor.forEach(a => {
      const tecId = a.tecnico_id || 'sem_tecnico';
      const tecNome = a.tecnico?.nome || 'Sem Extensionista';
      if (!map.has(tecId)) {
        map.set(tecId, { id: tecId, nome: tecNome, count: 0 });
      }
      map.get(tecId)!.count++;
    });
    return Array.from(map.values());
  }, [aviariosOfProdutor]);

  // Reset do filtro de técnico ao trocar de produtor
  useEffect(() => {
    setSelectedTecnicoId('all');
    setAviarioSearch('');
  }, [selectedProdutorId]);

  // Aviários filtrados pelo Extensionista (Passo 2) e busca
  const displayedAviarios = useMemo(() => {
    let list = aviariosOfProdutor;
    if (selectedTecnicoId !== 'all') {
      list = list.filter(a => (a.tecnico_id || 'sem_tecnico') === selectedTecnicoId);
    }
    if (aviarioSearch.trim()) {
      const q = aviarioSearch.trim().toLowerCase();
      list = list.filter(a =>
        a.numero_instalacao.toLowerCase().includes(q) ||
        (a.tecnico?.nome && a.tecnico.nome.toLowerCase().includes(q))
      );
    }
    return list;
  }, [aviariosOfProdutor, selectedTecnicoId, aviarioSearch]);

  const filteredProdutores = produtores.filter(p => 
    p.nome.toLowerCase().includes(searchFilter.toLowerCase()) ||
    (p.municipio && p.municipio.toLowerCase().includes(searchFilter.toLowerCase()))
  );

  const fieldClass =
    'w-full min-h-11 px-3 rounded-lg bg-surface border border-line-strong text-sm text-ink placeholder-ink-3 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 disabled:opacity-50 transition-colors';

  return (
    <section
      aria-label="Seleção de produtor e aviário"
      className="bg-surface border border-line rounded-xl p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5"
    >
      {/* PRODUTOR E EXTENSIONISTA */}
      <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-4 content-start">
        {/* 1. Produtor */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="filtro-produtor" className="text-sm font-medium text-ink">
              Produtor <span className="text-ink-3 font-normal tabular-nums">({produtores.length})</span>
            </label>
            {searchFilter && (
              <button
                type="button"
                onClick={() => setSearchFilter('')}
                className="text-sm text-accent hover:underline"
              >
                Limpar busca
              </button>
            )}
          </div>

          <div className="relative mb-2">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Buscar produtor..."
              aria-label="Buscar produtor"
              className={`${fieldClass} pl-9`}
            />
          </div>

          <select
            id="filtro-produtor"
            value={selectedProdutorId}
            onChange={(e) => onSelectProdutor(e.target.value)}
            className={`${fieldClass} font-semibold truncate`}
          >
            <option value="">-- Selecione o Produtor --</option>
            {filteredProdutores.map(p => (
              <option key={p.id} value={p.id}>
                {p.nome} {p.municipio ? `(${p.municipio})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* 2. Extensionista / Técnico */}
        <div>
          <label htmlFor="filtro-tecnico" className="block text-sm font-medium text-ink mb-1.5">
            Extensionista / Técnico{' '}
            <span className="text-ink-3 font-normal tabular-nums">({tecnicosOfProdutor.length})</span>
          </label>
          <select
            id="filtro-tecnico"
            value={selectedTecnicoId}
            onChange={(e) => {
              const tecId = e.target.value;
              setSelectedTecnicoId(tecId);
              if (tecId !== 'all') {
                const firstOfTec = aviariosOfProdutor.find(a => (a.tecnico_id || 'sem_tecnico') === tecId);
                if (firstOfTec) onSelectAviario(firstOfTec.id);
              }
            }}
            disabled={aviariosOfProdutor.length === 0}
            className={`${fieldClass} truncate`}
          >
            <option value="all">
              Todos os Extensionistas ({aviariosOfProdutor.length} aviários)
            </option>
            {tecnicosOfProdutor.map(tec => (
              <option key={tec.id} value={tec.id}>
                {tec.nome} ({tec.count} {tec.count === 1 ? 'aviário' : 'aviários'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. AVIÁRIOS */}
      <div className="xl:col-span-7 xl:border-l xl:border-line xl:pl-5">
        <div className="flex items-center justify-between gap-3 mb-1.5 min-h-6">
          <h2 className="text-sm font-medium text-ink">
            Aviários do produtor{' '}
            <span className="text-ink-3 font-normal tabular-nums">
              ({displayedAviarios.length}{displayedAviarios.length !== aviariosOfProdutor.length ? ` de ${aviariosOfProdutor.length}` : ''})
            </span>
          </h2>
        </div>

        {/* Busca rápida de aviário */}
        {aviariosOfProdutor.length > 8 && (
          <div className="relative mb-2">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <input
              type="text"
              value={aviarioSearch}
              onChange={(e) => setAviarioSearch(e.target.value)}
              placeholder="Filtrar por nº ou técnico..."
              aria-label="Filtrar aviários"
              className={`${fieldClass} pl-9`}
            />
          </div>
        )}

        {displayedAviarios.length === 0 ? (
          <p className="py-6 text-sm text-ink-3">
            {selectedProdutorId
              ? 'Nenhum aviário corresponde aos filtros de técnico ou busca.'
              : 'Selecione um produtor para carregar os aviários.'}
          </p>
        ) : (
          <div className="max-h-52 overflow-y-auto -m-1 p-1 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-4 gap-2">
            {displayedAviarios.map(aviario => {
              const isActive = aviario.id === selectedAviarioId;
              const hasMultipleTecnicos = tecnicosOfProdutor.length > 1;

              return (
                <button
                  key={aviario.id}
                  type="button"
                  onClick={() => onSelectAviario(aviario.id)}
                  aria-pressed={isActive}
                  className={`min-h-11 px-3 py-2 rounded-lg border text-left transition-colors ${
                    isActive
                      ? 'bg-accent border-accent text-white'
                      : 'bg-surface border-line-strong text-ink hover:bg-sunken'
                  }`}
                >
                  <span className="block text-sm font-semibold truncate">
                    <span className="sr-only sm:not-sr-only">Aviário </span>
                    {aviario.numero_instalacao}
                  </span>
                  {hasMultipleTecnicos && (
                    <span className={`block text-xs truncate ${isActive ? 'text-white' : 'text-ink-3'}`}>
                      {aviario.tecnico?.nome ? aviario.tecnico.nome.split(' ')[0] : 'Sem Técnico'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
