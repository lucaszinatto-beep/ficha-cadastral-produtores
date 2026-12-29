import React, { useState, useEffect, useRef } from 'react';
import {
  Printer, Edit3, Save, RotateCcw, Check, X,
  Wind, Gauge, Droplets, Bell, Ruler, Sun, Fan, Layers, History,
  Sliders, Camera, UploadCloud, Trash2,
  AlertCircle, FileText, AlertTriangle, Cloud, Loader2, LucideIcon
} from 'lucide-react';
import { Aviario, SetupAviario, Tecnico, SetupHistorico, SetupFoto } from '../types/database';
import { 
  saveSetupData, updateAviarioTecnico, fetchSetupHistorico, restoreSetupVersion,
  deleteSetupHistoricoItem, clearAllSetupHistorico, applyDefaultSetupValues,
  getAviarioFotos, validateSetupFields, normalizeFotos, syncLocalFotosToStorage,
  SETUP_FIELD_LABELS
} from '../services/dataService';

import { calcularTaxaRemocaoAr, comTempoPlacaEmSegundos, TAXA_REMOCAO_AR_IDEAL } from '../services/setupCalc';
import { useCompany } from '../context/CompanyContext';
import { PrintSetupModal } from './PrintSetupModal';
import { FichaHistoryModal } from './FichaHistoryModal';

import { UserProfile } from '../services/profileService';

/**
 * Utilitário para compactação de fotos no cliente via HTML5 Canvas
 * Mantém excelente nitidez visual e reduz arquivos de 5-10MB para ~150KB
 */
async function compressImageFile(file: File, maxWidth = 1280, maxHeight = 1280, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Linha de três colunas usada nas tabelas comparativas da ficha */
const MATRIX_ROW =
  'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 min-h-11 px-4 py-1.5';

/** Bloco padrão da ficha: título com ícone e linhas separadas por divisórias */
const SetupSection: React.FC<{
  icon: LucideIcon;
  title: string;
  note?: string;
  children: React.ReactNode;
}> = ({ icon: Icon, title, note, children }) => (
  <section className="border border-line rounded-xl overflow-hidden">
    <h3 className="flex items-center gap-2 px-4 min-h-11 border-b border-line text-sm font-semibold text-ink">
      <Icon className="w-4 h-4 text-accent" />
      {title}
      {note && <span className="font-normal text-ink-3">({note})</span>}
    </h3>
    <div className="divide-y divide-line">{children}</div>
  </section>
);

interface FichaSetupCardProps {
  aviario: Aviario;
  allTecnicos: Tecnico[];
  allAviariosOfProdutor?: Aviario[];
  onSetupUpdated: () => void;
  userProfile?: UserProfile | null;
}

export const FichaSetupCard: React.FC<FichaSetupCardProps> = ({
  aviario,
  allTecnicos,
  allAviariosOfProdutor = [],
  onSetupUpdated,
  userProfile = null
}) => {
  const { currentCompany, currentUnit } = useCompany();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isConfirmingDefault, setIsConfirmingDefault] = useState(false);
  const [isApplyingDefault, setIsApplyingDefault] = useState(false);
  const [historicoList, setHistoricoList] = useState<SetupHistorico[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [selectedTecnicoId, setSelectedTecnicoId] = useState<string>(aviario.tecnico_id || '');
  const [formData, setFormData] = useState<Partial<SetupAviario>>({});
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Estados de Evidências Fotográficas e Validação
  const [fotos, setFotos] = useState<SetupFoto[]>([]);
  const [isProcessingPhotos, setIsProcessingPhotos] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<SetupFoto | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadHistoricoData = async () => {
    if (!aviario.id) return;
    setIsLoadingHistory(true);
    try {
      const list = await fetchSetupHistorico(aviario.id);
      setHistoricoList(list);
    } catch (err) {
      console.warn('Erro ao carregar histórico:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    setFormData(comTempoPlacaEmSegundos(aviario.setup));
    setSelectedTecnicoId(aviario.tecnico_id || '');
    const currentFotos = getAviarioFotos(aviario.id, aviario.setup);
    setFotos(currentFotos);
    setValidationError(null);
    setIsEditing(false);
    loadHistoricoData();

    // Sincronização automática em background de fotos legadas para o Supabase Storage
    if (aviario.id && currentCompany?.id) {
      syncLocalFotosToStorage(aviario.id, currentCompany.id, currentFotos).then((synced) => {
        if (synced && synced.length > 0 && synced.some(f => f.url?.startsWith('http'))) {
          setFotos(synced);
        }
      });
    }
  }, [aviario, currentCompany]);

  const handleFieldChange = (field: keyof SetupAviario, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    // Limpa mensagem de erro ao alterar campo
    if (validationError) setValidationError(null);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessingPhotos(true);
    setValidationError(null);
    try {
      const newFotos: SetupFoto[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith('image/')) continue;
        const compressedBase64 = await compressImageFile(file);
        newFotos.push({
          id: `foto_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          url: compressedBase64,
          nome: file.name,
          tamanho: file.size,
          status: 'pending',
          created_at: new Date().toISOString()
        });
      }
      setFotos(prev => [...prev, ...newFotos]);
    } catch (err: any) {
      console.error('Erro ao processar imagem:', err);
      setValidationError('Erro ao carregar imagem: ' + (err?.message || 'Arquivo inválido'));
    } finally {
      setIsProcessingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = (photoId: string) => {
    setFotos(prev => prev.filter(f => f.id !== photoId));
  };

  const handleSave = async () => {
    setValidationError(null);

    // Validação 1: Pelo menos uma foto deve existir (Regra de Negócio Obrigatória)
    if (!fotos || fotos.length === 0) {
      setValidationError('É obrigatório anexar pelo menos uma foto do setup.');
      return;
    }

    // Validação 2: Campos obrigatórios do setup preenchidos
    const validation = validateSetupFields(formData);
    if (!validation.isValid) {
      setValidationError(`Preencha todos os campos obrigatórios antes de salvar: ${validation.missingFields.join(', ')}.`);
      return;
    }

    setIsSaving(true);
    // Marca visualmente as fotos que serão enviadas para o Storage
    setFotos(prev => prev.map(f => (!f.url.startsWith('http') || f.status !== 'saved') ? { ...f, status: 'uploading' } : f));

    try {
      if ((selectedTecnicoId || '') !== (aviario.tecnico_id || '')) {
        await updateAviarioTecnico(aviario.id, selectedTecnicoId || null);
      }
      const savedSetup = await saveSetupData(
        aviario.id, 
        {
          ...formData,
          fotos
        }, 
        userProfile, 
        undefined, 
        undefined, 
        currentCompany.id,
        currentCompany.slug === 'levo' ? currentUnit?.id : null
      );
      
      const savedFotos = normalizeFotos(savedSetup.fotos);
      setFotos(savedFotos);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      setIsEditing(false);
      await loadHistoricoData();
      onSetupUpdated();
    } catch (err: any) {
      console.error('Falha ao salvar setup e persistir fotos:', err);
      setValidationError(err?.message || 'Falha ao salvar dados e evidências fotográficas.');
      setFotos(prev => prev.map(f => f.status === 'uploading' ? { ...f, status: 'error', errorMessage: err?.message } : f));
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestoreVersion = async (versionItem: SetupHistorico) => {
    await restoreSetupVersion(aviario.id, versionItem, userProfile);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
    setIsEditing(false);
    await loadHistoricoData();
    onSetupUpdated();
  };

  const handleDeleteHistoryItem = async (historyId: string) => {
    await deleteSetupHistoricoItem(historyId, aviario.id);
    await loadHistoricoData();
  };

  const handleClearAllHistory = async () => {
    await clearAllSetupHistorico(aviario.id);
    await loadHistoricoData();
  };

  const handleApplyDefaultValues = async () => {
    setIsApplyingDefault(true);
    try {
      const updated = await applyDefaultSetupValues(
        aviario.id, 
        userProfile, 
        currentCompany.id, 
        currentCompany.nome,
        currentCompany.slug === 'levo' ? currentUnit?.id : null
      );
      setFormData(updated);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      setIsConfirmingDefault(false);
      setIsEditing(false);
      await loadHistoricoData();
      onSetupUpdated();
    } catch (err: any) {
      alert(`Erro ao atribuir valores padrão: ${err?.message || 'Falha ao salvar'}`);
    } finally {
      setIsApplyingDefault(false);
    }
  };

  const setup = isEditing ? formData : comTempoPlacaEmSegundos(aviario.setup);

  // Calculada na hora, inclusive durante a edição (não é gravada no banco)
  const taxaRemocaoAr = calcularTaxaRemocaoAr(setup);

  // Campo numérico: leitura (valor + unidade) ou edição (alvo de toque de 44px)
  const renderCell = (field: keyof SetupAviario, unit: string = '', placeholder: string = '-') => {
    const val = (setup as any)[field];
    if (isEditing) {
      return (
        <span className="inline-flex items-center justify-end gap-2 w-full">
          <input
            type="number"
            step="any"
            value={val !== undefined && val !== null ? val : ''}
            onChange={(e) => handleFieldChange(field, e.target.value === '' ? null : parseFloat(e.target.value))}
            placeholder={placeholder}
            aria-label={SETUP_FIELD_LABELS[field] || field}
            className="w-full max-w-28 min-w-0 min-h-11 lg:min-h-9 bg-surface border border-line-strong rounded-lg px-2 text-sm text-ink tabular-nums text-right focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-colors"
          />
          {unit && <span className="w-7 shrink-0 text-xs text-ink-3 text-left">{unit}</span>}
        </span>
      );
    }
    return (
      <span className="text-sm font-semibold text-ink tabular-nums">
        {val !== undefined && val !== null ? (
          <>
            {val}
            {unit && <span className="font-normal text-ink-3"> {unit}</span>}
          </>
        ) : (
          <span className="text-ink-3 font-normal">-</span>
        )}
      </span>
    );
  };

  const renderBooleanBadge = (field: keyof SetupAviario) => {
    const val = (setup as any)[field];
    if (isEditing) {
      return (
        <button
          type="button"
          onClick={() => handleFieldChange(field, val === true ? false : val === false ? null : true)}
          aria-label={`${SETUP_FIELD_LABELS[field] || field}: ${val === true ? 'SIM' : val === false ? 'NÃO' : 'NÃO INF.'}`}
          className={`w-full max-w-24 min-h-11 lg:min-h-9 px-2 rounded-lg text-xs font-semibold border transition-colors ${
            val === true
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
              : val === false
              ? 'bg-rose-50 text-rose-800 border-rose-300'
              : 'bg-surface text-ink-2 border-line-strong'
          }`}
        >
          {val === true ? 'SIM' : val === false ? 'NÃO' : 'NÃO INF.'}
        </button>
      );
    }

    if (val === true) {
      return (
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800">
          <Check className="w-4 h-4" /> Sim
        </span>
      );
    }
    if (val === false) {
      return (
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-rose-800">
          <X className="w-4 h-4" /> Não
        </span>
      );
    }
    return <span className="text-ink-3 text-sm">-</span>;
  };

  // Linha simples da ficha: rótulo à esquerda, valor à direita
  const renderRow = (label: string, field: keyof SetupAviario, unit: string = '', isAverage = false) => (
    <div
      key={field}
      className={`flex items-center justify-between gap-4 min-h-11 px-4 py-1.5 ${isAverage ? 'bg-accent-soft' : ''}`}
    >
      <span className={`text-sm shrink-0 ${isAverage ? 'font-semibold text-ink' : 'text-ink-2'}`}>{label}</span>
      <span className="text-right">{renderCell(field, unit)}</span>
    </div>
  );

  const effectiveLevel = userProfile?.level ?? 10;
  const isSuperOrAdmin = userProfile?.role === 'super_admin' || userProfile?.role === 'admin' || effectiveLevel >= 80;
  const isExtensionist = userProfile?.role === 'extensionista' || effectiveLevel >= 50;
  const canEdit = isSuperOrAdmin || isExtensionist;

  const formatHeaderDate = (isoString?: string | null) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  const primeiroRegistro = historicoList.find(h => h.versao === 1) || (historicoList.length > 0 ? historicoList[historicoList.length - 1] : null);
  const ultimoRegistro = historicoList.length > 0 ? historicoList[0] : null;

  const actionClass =
    'min-h-11 px-3 sm:px-4 rounded-lg text-sm font-medium text-ink border border-line-strong bg-surface hover:bg-sunken transition-colors flex items-center justify-center gap-2';

  return (
    <div className="w-full bg-surface border border-line rounded-xl">

      {/* ========================================================================= */}
      {/* IDENTIFICAÇÃO DA FICHA E AÇÕES                                            */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-6 border-b border-line">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="shrink-0 min-w-16 px-3 py-2 rounded-lg bg-accent text-white text-center">
              <span className="block text-xs">Aviário</span>
              <span className="block text-2xl font-semibold leading-tight tabular-nums">{aviario.numero_instalacao}</span>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-xl font-semibold text-ink uppercase break-words leading-snug">
                {aviario.produtor?.nome || 'Não informado'}
              </h2>
              {isEditing ? (
                <label className="mt-2 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 text-sm text-ink-2">
                  Técnico
                  <select
                    value={selectedTecnicoId}
                    onChange={(e) => setSelectedTecnicoId(e.target.value)}
                    className="w-full sm:w-auto min-h-11 bg-surface border border-line-strong rounded-lg px-3 text-sm text-ink font-semibold focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
                  >
                    <option value="">-- Selecione --</option>
                    {allTecnicos.map(t => (
                      <option key={t.id} value={t.id}>{t.nome}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="mt-0.5 text-sm text-ink-2">
                  Técnico: <span className="font-semibold text-ink">{aviario.tecnico?.nome || 'Não vinculado'}</span>
                </p>
              )}
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 xl:justify-end xl:shrink-0">
            {saveSuccess && (
              <span role="status" className="min-h-11 px-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 text-sm font-semibold flex items-center gap-1.5">
                <Check className="w-4 h-4" /> Salvo!
              </span>
            )}
            {isEditing ? (
              <span className="min-h-11 px-3 rounded-lg bg-accent-soft text-accent text-sm font-semibold flex items-center gap-2">
                <Edit3 className="w-4 h-4" /> Editando ficha
              </span>
            ) : (
              <>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="w-full sm:w-auto min-h-11 px-5 rounded-lg text-sm font-semibold text-white bg-accent hover:bg-accent-strong transition-colors flex items-center justify-center gap-2"
                  >
                    <Edit3 className="w-4 h-4" /> Editar
                  </button>
                )}
                {isSuperOrAdmin && (
                  <button
                    type="button"
                    onClick={() => setIsConfirmingDefault(true)}
                    className={`${actionClass} flex-1 sm:flex-none whitespace-nowrap max-sm:px-2`}
                    title={`Atribuir Parâmetros Técnicos Padrão ${currentCompany.nome}`}
                  >
                    <Sliders className="w-4 h-4 hidden sm:block" />
                    <span>Atribuir Padrão</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsHistoryModalOpen(true)}
                  className={`${actionClass} flex-1 sm:flex-none max-sm:px-2`}
                  title="Histórico de Auditoria & Versões Anteriores"
                >
                  <History className="w-4 h-4 hidden sm:block" />
                  <span>Auditoria</span>
                  {historicoList.length > 0 && (
                    <span className="text-xs text-ink-3 tabular-nums">{historicoList.length}</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(true)}
                  className={`${actionClass} flex-1 sm:flex-none max-sm:px-2`}
                >
                  <Printer className="w-4 h-4 hidden sm:block" /> PDF
                </button>
              </>
            )}
          </div>
        </div>

        {/* Informações de Auditoria: Criador e Última Alteração */}
        {(primeiroRegistro || setup.created_by_name || setup.created_at) && (
          <div className="mt-4 flex flex-col sm:flex-row sm:flex-wrap gap-x-5 gap-y-1 text-xs text-ink-3">
            <span>
              1º cadastro:{' '}
              <span className="font-semibold text-ink-2">
                {primeiroRegistro?.usuario_nome || setup.created_by_name || currentCompany.nome}
              </span>
              {(primeiroRegistro?.created_at || setup.created_at) && (
                <span className="tabular-nums"> em {formatHeaderDate(primeiroRegistro?.created_at || setup.created_at)}</span>
              )}
            </span>

            {((ultimoRegistro && ultimoRegistro.versao > 1) || (setup.updated_by_name && setup.updated_by_name !== (primeiroRegistro?.usuario_nome || setup.created_by_name))) && (
              <span>
                Último ajuste:{' '}
                <span className="font-semibold text-ink-2">
                  {ultimoRegistro ? `${ultimoRegistro.usuario_nome} (v${ultimoRegistro.versao})` : setup.updated_by_name}
                </span>
                {(ultimoRegistro?.created_at || setup.updated_at) && (
                  <span className="tabular-nums"> em {formatHeaderDate(ultimoRegistro?.created_at || setup.updated_at)}</span>
                )}
              </span>
            )}

            <button
              type="button"
              onClick={() => setIsHistoryModalOpen(true)}
              className="self-start text-accent hover:text-accent-strong underline underline-offset-2 font-semibold"
            >
              Ver histórico ({historicoList.length})
            </button>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* PARÂMETROS TÉCNICOS (1 coluna no celular, 2 no computador)                */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">

        {/* COLUNA ESQUERDA */}
        <div className="space-y-4 sm:space-y-6 min-w-0">

          {/* 1. PRESSÃO */}
          <SetupSection icon={Gauge} title="Pressão">
            <div className={`${MATRIX_ROW} bg-sunken text-xs font-semibold text-ink-2`}>
              <span />
              <span className="text-right">Vedação</span>
              <span className="text-right">Trabalho</span>
            </div>
            {[
              { label: 'Nº exaustor', key: 'exaustor' },
              { label: 'Manômetro', key: 'manometro' },
              { label: 'Painel', key: 'painel' },
              { label: 'Média', key: 'media' }
            ].map(({ label, key }) => (
              <div key={key} className={`${MATRIX_ROW} ${key === 'media' ? 'bg-accent-soft' : ''}`}>
                <span className={`text-sm ${key === 'media' ? 'font-semibold text-ink' : 'text-ink-2'}`}>{label}</span>
                <span className="text-right">{renderCell(`pressao_vedacao_${key}` as keyof SetupAviario)}</span>
                <span className="text-right">{renderCell(`pressao_trabalho_${key}` as keyof SetupAviario)}</span>
              </div>
            ))}
          </SetupSection>

          {/* 2. VENTILAÇÃO TOTAL */}
          <SetupSection icon={Wind} title="Ventilação total">
            {renderRow('Qtd. exaustores', 'qtd_exaustores', 'un')}
            {renderRow('Lateral direita', 'ventilacao_dir', 'm/s')}
            {renderRow('Meio', 'ventilacao_meio', 'm/s')}
            {renderRow('Lateral esquerda', 'ventilacao_esq', 'm/s')}
            {renderRow('Média de vento', 'ventilacao_media', 'm/s', true)}
            <div className={`flex items-center justify-between gap-4 min-h-14 px-4 py-2 ${
              !taxaRemocaoAr ? '' : taxaRemocaoAr.isIdeal ? 'bg-blue-50' : 'bg-rose-50'
            }`}>
              <span>
                <span className="block text-sm font-semibold text-ink">Taxa de remoção de ar</span>
                <span className="block text-xs text-ink-2">Comprimento ÷ média de vento • ideal até {TAXA_REMOCAO_AR_IDEAL} s</span>
              </span>
              {taxaRemocaoAr ? (
                <span className={`text-right shrink-0 ${taxaRemocaoAr.isIdeal ? 'text-blue-800' : 'text-rose-800'}`}>
                  <span className="block text-base font-bold tabular-nums">{taxaRemocaoAr.segundos} s</span>
                  <span className="block text-xs font-semibold">{taxaRemocaoAr.classificacao}</span>
                </span>
              ) : (
                <span className="text-sm text-ink-3">-</span>
              )}
            </div>
          </SetupSection>

          {/* 3. VENTILAÇÃO ENTRADA DE AR */}
          <SetupSection icon={Fan} title="Entrada de ar" note="em m/s">
            <div className={`${MATRIX_ROW} bg-sunken text-xs font-semibold text-ink-2`}>
              <span />
              <span className="text-right">Lado 01 (Fornos)</span>
              <span className="text-right">Lado 02</span>
            </div>
            {['Frente', 'Centro', 'Fundo'].map((ponto, pIdx) => (
              <div key={ponto} className={MATRIX_ROW}>
                <span className="text-sm text-ink-2">P{pIdx + 1} {ponto}</span>
                <span className="text-right">{renderCell(`vent_ar_l1_p${pIdx + 1}` as keyof SetupAviario)}</span>
                <span className="text-right">{renderCell(`vent_ar_l2_p${pIdx + 1}` as keyof SetupAviario)}</span>
              </div>
            ))}
            {renderRow('Média entrada', 'vent_ar_media', 'm/s', true)}
          </SetupSection>

          {/* 4. RECURSOS HÍDRICOS */}
          <SetupSection icon={Droplets} title="Água e armazenamento">
            {renderRow('Poço 1', 'vazao_poco_1', 'L/h')}
            {renderRow('Poço 2', 'vazao_poco_2', 'L/h')}
            {renderRow('Entrada galpão', 'entrada_agua_galpao', 'L/h')}
            {renderRow('Armazenamento', 'armazenamento_agua', 'L')}
          </SetupSection>
        </div>

        {/* COLUNA DIREITA */}
        <div className="space-y-4 sm:space-y-6 min-w-0">

          {/* 5. ILUMINAÇÃO / LUX */}
          <SetupSection icon={Sun} title="Iluminação">
            {renderRow('Sob lâmpada', 'iluminacao_sob_lampada', 'lux')}
            {renderRow('Lateral', 'iluminacao_lateral', 'lux')}
            {renderRow('Triângulo', 'iluminacao_triangulo', 'lux')}
            {renderRow('Lux 100%', 'lux_100', 'lux', true)}
          </SetupSection>

          {/* 6. PLACA EVAPORATIVA */}
          <SetupSection icon={Layers} title="Placa evaporativa">
            {renderRow('Tamanho', 'tamanho_placa', 'm²')}
            {renderRow('Tempo p/ molhar', 'tempo_molhar_placa', 's')}
          </SetupSection>

          {/* 7. DIMENSÕES DO GALPÃO */}
          <SetupSection icon={Ruler} title="Dimensões do galpão">
            {renderRow('Comprimento', 'comprimento_galpao', 'm')}
            {renderRow('Largura', 'largura_galpao', 'm')}
            {renderRow('Altura frente', 'altura_frente', 'm')}
            {renderRow('Altura meio', 'altura_meio', 'm')}
            {renderRow('Altura fundo', 'altura_fundo', 'm')}
            {renderRow('Altura média', 'altura_media', 'm', true)}
          </SetupSection>

          {/* 8. ALARMES */}
          <SetupSection icon={Bell} title="Painel de alarmes">
            <div className={`${MATRIX_ROW} bg-sunken text-xs font-semibold text-ink-2`}>
              <span />
              <span className="text-right">Possui</span>
              <span className="text-right">Funcionando</span>
            </div>
            {[
              { label: 'Casa', field: 'alarme_casa', funcField: 'alarme_casa_func' },
              { label: 'Aviário', field: 'alarme_aviario', funcField: 'alarme_aviario_func' },
              { label: 'Caixas central', field: 'alarme_caixas', funcField: 'alarme_caixas_func' }
            ].map((alarm) => (
              <div key={alarm.field} className={MATRIX_ROW}>
                <span className="text-sm text-ink-2">{alarm.label}</span>
                <span className="text-right">{renderBooleanBadge(alarm.field as keyof SetupAviario)}</span>
                <span className="text-right">{renderBooleanBadge(alarm.funcField as keyof SetupAviario)}</span>
              </div>
            ))}
          </SetupSection>
        </div>
      </div>

      <div className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4 sm:space-y-6">
        {/* ========================================================================= */}
        {/* 9. OBSERVAÇÕES DO SETUP                                                   */}
        {/* ========================================================================= */}
        <SetupSection icon={FileText} title="Observações do setup">
          <div className="p-4">
            {isEditing ? (
              <>
                <textarea
                  value={formData.observacoes || ''}
                  onChange={(e) => handleFieldChange('observacoes', e.target.value)}
                  placeholder="Digite aqui as observações técnicas sobre o setup do aviário..."
                  aria-label="Observações do setup"
                  rows={4}
                  className="w-full bg-surface border border-line-strong rounded-lg p-3 text-sm text-ink placeholder-ink-3 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-colors resize-y"
                />
                <p className="mt-1 text-xs text-ink-3">
                  Esta observação será impressa na Ficha Técnica e mantida nas futuras revisões.
                </p>
              </>
            ) : (
              <p className="text-sm text-ink whitespace-pre-wrap leading-relaxed max-w-prose">
                {setup.observacoes ? (
                  setup.observacoes
                ) : (
                  <span className="text-ink-3">Nenhuma observação técnica registrada.</span>
                )}
              </p>
            )}
          </div>
        </SetupSection>

        {/* ========================================================================= */}
        {/* 10. EVIDÊNCIAS FOTOGRÁFICAS DO SETUP                                      */}
        {/* ========================================================================= */}
        <SetupSection icon={Camera} title="Evidências fotográficas" note="obrigatória">
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
              <span className="tabular-nums">
                {fotos.length} {fotos.length === 1 ? 'foto vinculada' : 'fotos vinculadas'}
              </span>
              {fotos.length === 0 ? (
                <span className="font-semibold text-amber-800">Pendente de Foto</span>
              ) : fotos.every(f => f.url && f.url.startsWith('http') && f.status === 'saved') ? (
                <span className="font-semibold text-emerald-800 flex items-center gap-1.5">
                  <Cloud className="w-4 h-4" /> Armazenadas no Storage
                </span>
              ) : (
                <span className="font-semibold text-accent">
                  {fotos.filter(f => !f.url?.startsWith('http') || f.status !== 'saved').length} pendente(s) de envio
                </span>
              )}
            </div>

            {/* MODO EDIÇÃO: BOTÃO DE UPLOAD E CONTROLE */}
            {isEditing && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                    className="hidden"
                    id="setup-photo-input"
                  />
                  <label
                    htmlFor="setup-photo-input"
                    className={`inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-lg text-sm font-semibold transition-colors shrink-0 ${
                      isProcessingPhotos
                        ? 'bg-sunken text-ink-3 cursor-not-allowed'
                        : 'bg-surface text-accent border border-accent hover:bg-accent-soft cursor-pointer'
                    }`}
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>{isProcessingPhotos ? 'Processando Imagens...' : 'Anexar Fotos do Dispositivo'}</span>
                  </label>

                  <span className="text-sm text-ink-3">
                    Selecione uma ou mais fotos do setup (galpão, placas, painel, exaustores).
                  </span>
                </div>

                {fotos.length === 0 && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>É obrigatório anexar pelo menos uma foto para salvar este setup.</span>
                  </div>
                )}
              </div>
            )}

            {/* GRADE DE MINIATURAS DAS FOTOS */}
            {fotos.length === 0 ? (
              <p className="text-sm text-ink-3">Nenhuma evidência fotográfica anexada para este aviário.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                {fotos.map((foto, idx) => (
                  <div key={foto.id || idx} className="rounded-lg overflow-hidden border border-line bg-surface">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setPreviewPhoto(foto)}
                        className="block w-full aspect-[4/3] bg-sunken"
                        title="Ampliar Foto"
                      >
                        <img
                          src={foto.url}
                          alt={foto.nome || `Evidência ${idx + 1}`}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </button>
                      {isEditing && (
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(foto.id)}
                          className="absolute top-1.5 right-1.5 w-11 h-11 lg:w-9 lg:h-9 flex items-center justify-center rounded-lg bg-rose-700 hover:bg-rose-800 text-white transition-colors"
                          title="Remover Imagem"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="px-2.5 py-2">
                      <p className="text-xs font-medium text-ink truncate">{foto.nome || `Foto ${idx + 1}`}</p>
                      {/* Status no Storage */}
                      {foto.url?.startsWith('http') && foto.status === 'saved' ? (
                        <p className="text-xs text-emerald-800 flex items-center gap-1"><Cloud className="w-3 h-3" /> Storage</p>
                      ) : foto.status === 'uploading' ? (
                        <p className="text-xs text-amber-800 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Enviando...</p>
                      ) : foto.status === 'error' ? (
                        <p className="text-xs text-rose-800 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Erro</p>
                      ) : (
                        <p className="text-xs text-accent">Novo anexo</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SetupSection>
      </div>

      {/* ========================================================================= */}
      {/* ERRO DE VALIDAÇÃO E BARRA DE SALVAR (sempre visíveis durante a edição)    */}
      {/* ========================================================================= */}
      {(isEditing || validationError) && (
        <div className="no-print sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:bottom-0 z-20 bg-surface border-t border-line-strong rounded-b-xl p-3 sm:px-6 space-y-3">
          {validationError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-sm flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 max-h-28 overflow-y-auto">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <div>
                  <p className="font-semibold">Não foi possível salvar o setup</p>
                  <p>{validationError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setValidationError(null)}
                aria-label="Fechar aviso"
                className="shrink-0 w-9 h-9 -m-1 flex items-center justify-center rounded-lg hover:bg-rose-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {isEditing && (
            <div className="grid grid-cols-2 sm:flex sm:justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setFormData(comTempoPlacaEmSegundos(aviario.setup));
                  setFotos(getAviarioFotos(aviario.id, aviario.setup));
                  setValidationError(null);
                  setIsEditing(false);
                }}
                disabled={isSaving}
                className={`${actionClass} disabled:opacity-50`}
              >
                <RotateCcw className="w-4 h-4" /> Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="min-h-11 px-6 rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" /> {isSaving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODAL DE VISUALIZAÇÃO AMPLIADA DA FOTO */}
      {previewPhoto && (
        <div 
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/90 animate-fade-in cursor-zoom-out"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl max-h-[90vh] bg-surface border border-line rounded-xl overflow-hidden shadow-2xl flex flex-col"
          >
            <div className="p-3 bg-sunken border-b border-line flex items-center justify-between">
              <span className="text-sm font-semibold text-ink truncate">
                {previewPhoto.nome || 'Evidência Fotográfica do Setup'}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="shrink-0 w-11 h-11 flex items-center justify-center rounded-lg text-ink-2 hover:text-ink hover:bg-line text-sm"
              >
                ✕
              </button>
            </div>
            <div className="p-2 bg-black flex items-center justify-center overflow-auto max-h-[80vh]">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.nome || 'Foto'}
                className="max-w-full max-h-[75vh] object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE IMPRESSÃO */}
      <PrintSetupModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        currentAviario={aviario}
        allAviariosOfProdutor={allAviariosOfProdutor.length > 0 ? allAviariosOfProdutor : [aviario]}
      />

      {/* MODAL DE HISTÓRICO & AUDITORIA */}
      <FichaHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        aviario={aviario}
        historico={historicoList}
        isLoading={isLoadingHistory}
        onRestoreVersion={handleRestoreVersion}
        onDeleteVersion={handleDeleteHistoryItem}
        onClearAllHistory={handleClearAllHistory}
        isSuperOrAdmin={isSuperOrAdmin}
      />

      {/* MODAL DE CONFIRMAÇÃO DE ATRIBUIÇÃO DE PADRÃO */}
      {isConfirmingDefault && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-ink/50 animate-fade-in">
          <div className="w-full max-w-lg bg-surface border-2 border-emerald-300 rounded-xl p-6 space-y-4 shadow-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center gap-3 text-emerald-800">
              <Sliders className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-semibold text-ink">Atribuir Parâmetros Padrão</h3>
            </div>

            <p className="text-sm text-ink-2 leading-relaxed">
              Você está prestes a aplicar os <strong>Parâmetros Padrão Recomendados da {currentCompany.nome}</strong> para o aviário <strong className="text-accent tabular-nums">{aviario.numero_instalacao}</strong> do produtor <strong className="text-ink uppercase">{aviario.produtor?.nome}</strong>.
            </p>

            <div className="p-3.5 rounded-lg bg-sunken border border-line text-sm space-y-1.5 text-ink-2 tabular-nums">
              <div className="text-xs font-semibold text-emerald-800 font-sans mb-1">
                Valores Técnicos de Referência que serão aplicados:
              </div>
              <div>• Vedação: 15 Pa | Trabalho: 25 Pa</div>
              <div>• Ventilação: 6 exaustores | 2.5 m/s</div>
              <div>• Entrada de Ar: 4.0 m/s (P1, P2, P3)</div>
              <div>• Iluminação: Lux 100% (25 lux)</div>
              <div>• Placa: 1.80m | Tempo: 90 s</div>
              <div>• Galpão: 150m x 14m x 2.80m</div>
              <div>• Alarmes: Todos ativos e funcionando</div>
            </div>

            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300 text-sm text-emerald-800">
              Esta ação substituirá os parâmetros atuais da ficha e salvará um novo registro de auditoria. (Permitido apenas para Super Admin e Administrador).
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmingDefault(false)}
                disabled={isApplyingDefault}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-ink-2 hover:text-ink bg-sunken hover:bg-line transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleApplyDefaultValues}
                disabled={isApplyingDefault}
                className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-all flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                {isApplyingDefault ? 'Aplicando Padrão...' : 'Confirmar e Atribuir'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};