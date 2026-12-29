import * as XLSX from 'xlsx';
import { Aviario, Produtor, SetupAviario } from '../types/database';
import { SETUP_FIELD_LABELS, checkAviarioSetupStatus } from './dataService';
import { calcularTaxaRemocaoAr, tempoPlacaEmSegundos } from './setupCalc';

type SetupField = keyof SetupAviario;
type CellValue = string | number | null;

// Unidades exibidas no título da coluna (as mesmas da ficha técnica)
const UNIDADES: Partial<Record<SetupField, string>> = {
  pressao_vedacao_manometro: 'Pa',
  pressao_vedacao_painel: 'Pa',
  pressao_vedacao_media: 'Pa',
  pressao_trabalho_manometro: 'Pa',
  pressao_trabalho_painel: 'Pa',
  pressao_trabalho_media: 'Pa',
  ventilacao_dir: 'm/s',
  ventilacao_meio: 'm/s',
  ventilacao_esq: 'm/s',
  ventilacao_media: 'm/s',
  vent_ar_l1_p1: 'm/s',
  vent_ar_l1_p2: 'm/s',
  vent_ar_l1_p3: 'm/s',
  vent_ar_l2_p1: 'm/s',
  vent_ar_l2_p2: 'm/s',
  vent_ar_l2_p3: 'm/s',
  vent_ar_media: 'm/s',
  iluminacao_sob_lampada: 'lux',
  iluminacao_lateral: 'lux',
  iluminacao_triangulo: 'lux',
  lux_100: 'lux',
  tamanho_placa: 'm²',
  tempo_molhar_placa: 's',
  altura_frente: 'm',
  altura_meio: 'm',
  altura_fundo: 'm',
  altura_media: 'm',
  comprimento_galpao: 'm',
  largura_galpao: 'm',
  vazao_poco_1: 'L/h',
  vazao_poco_2: 'L/h',
  entrada_agua_galpao: 'L/h',
  armazenamento_agua: 'L'
};

const CAMPOS_TEXTO: SetupField[] = ['entrada_ar_direito', 'entrada_ar_esquerdo', 'observacoes'];

const COLUNAS_FIXAS = ['Produtor', 'Aviário', 'Data do setup', 'Último ajuste', 'Extensionista', 'Situação', 'Taxa de Remoção de Ar (s)', 'Avaliação da Taxa'];
const COLUNAS_DATA = [2, 3];

const SETUP_FIELDS = Object.keys(SETUP_FIELD_LABELS) as SetupField[];

/** Converte data ISO no número de série do Excel, no fuso do usuário (só o dia). */
function toExcelDate(iso?: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000 + 25569;
}

function toCell(field: SetupField, value: unknown): CellValue {
  if (value === null || value === undefined || value === '') return null;
  if (value === true) return 'Sim';
  if (value === false) return 'Não';
  // Medida gravada como texto vira número, para permitir somas e médias no Excel
  if (typeof value === 'string' && !CAMPOS_TEXTO.includes(field)) {
    const n = Number(value.replace(',', '.'));
    if (!isNaN(n)) return n;
  }
  return typeof value === 'number' ? value : String(value);
}

/** Monta as linhas do relatório: título + uma linha por aviário. */
export function buildRelatorioSetups(produtores: Produtor[], aviarios: Aviario[]): CellValue[][] {
  const header = [
    ...COLUNAS_FIXAS,
    ...SETUP_FIELDS.map(field => {
      if (field === 'fotos') return 'Qtd. Fotos';
      const unidade = UNIDADES[field];
      return unidade ? `${SETUP_FIELD_LABELS[field]} (${unidade})` : SETUP_FIELD_LABELS[field];
    })
  ];

  const produtorPorId = new Map(produtores.map(p => [p.id, p]));

  const rows = aviarios
    .filter(a => produtorPorId.has(a.produtor_id))
    .map(a => ({ aviario: a, produtor: produtorPorId.get(a.produtor_id)! }))
    .sort((x, y) =>
      x.produtor.nome.localeCompare(y.produtor.nome, 'pt-BR') ||
      x.produtor.id.localeCompare(y.produtor.id) ||
      x.aviario.numero_instalacao.localeCompare(y.aviario.numero_instalacao, 'pt-BR', { numeric: true })
    )
    .map(({ aviario, produtor }) => {
      const status = checkAviarioSetupStatus(aviario);
      const setup = Array.isArray(aviario.setup) ? aviario.setup[0] : aviario.setup;
      const taxa = calcularTaxaRemocaoAr(setup);
      const situacao = !status.hasSetupRecord ? 'Sem setup' : status.isConcluido ? 'Concluído' : 'Incompleto';

      return [
        produtor.nome,
        aviario.numero_instalacao,
        toExcelDate(setup?.created_at),
        toExcelDate(setup?.updated_at),
        aviario.tecnico?.nome || 'Sem extensionista',
        situacao,
        taxa ? taxa.segundos : null,
        taxa ? taxa.classificacao : null,
        ...SETUP_FIELDS.map(field => {
          if (field === 'fotos') return status.hasSetupRecord ? status.fotosCount : null;
          if (field === 'tempo_molhar_placa') return tempoPlacaEmSegundos(setup?.[field]);
          return toCell(field, setup?.[field]);
        })
      ];
    });

  return [header, ...rows];
}

/** Gera e baixa o Excel. Retorna a quantidade de aviários no arquivo. */
export function exportRelatorioSetups(produtores: Produtor[], aviarios: Aviario[], empresaNome: string): number {
  const linhas = buildRelatorioSetups(produtores, aviarios);
  const sheet = XLSX.utils.aoa_to_sheet(linhas);

  for (let r = 1; r < linhas.length; r++) {
    COLUNAS_DATA.forEach(c => {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })];
      if (cell) cell.z = 'dd/mm/yyyy';
    });
  }

  sheet['!cols'] = linhas[0].map((titulo, c) => {
    const maior = linhas.reduce((max, linha, r) =>
      r > 0 && COLUNAS_DATA.includes(c) ? Math.max(max, 10) : Math.max(max, String(linha[c] ?? '').length), String(titulo).length);
    return { wch: Math.min(maior + 2, 50) };
  });
  sheet['!autofilter'] = {
    ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: linhas.length - 1, c: linhas[0].length - 1 } })
  };

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Setups');

  const hoje = new Date();
  const data = [hoje.getFullYear(), hoje.getMonth() + 1, hoje.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const empresa = empresaNome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_');
  XLSX.writeFile(workbook, `Relatorio_Setups_${empresa}_${data}.xlsx`);

  return linhas.length - 1;
}
