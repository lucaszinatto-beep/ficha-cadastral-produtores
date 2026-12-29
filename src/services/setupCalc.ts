import { SetupAviario } from '../types/database';

/** Taxa de remoção de ar ideal, em segundos: até este valor é bom, acima é ruim. */
export const TAXA_REMOCAO_AR_IDEAL = 45;

/**
 * Tempo de molhar a placa em segundos.
 * Fichas antigas foram gravadas em minutos (ex.: 1.5) e outras já em segundos (ex.: 45).
 * Valores abaixo de 10 são lidos como minutos, pois nenhuma placa molha por inteiro em menos de 10 s.
 */
export function tempoPlacaEmSegundos(valor: number | string | null | undefined): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  if (isNaN(n)) return null;
  return n > 0 && n < 10 ? Math.round(n * 60) : n;
}

/** Cópia do setup com o tempo da placa em segundos (não altera o original). */
export function comTempoPlacaEmSegundos(setup?: Partial<SetupAviario> | null): Partial<SetupAviario> {
  if (!setup) return {};
  return { ...setup, tempo_molhar_placa: tempoPlacaEmSegundos(setup.tempo_molhar_placa) };
}

export interface TaxaRemocaoAr {
  segundos: number;
  isIdeal: boolean;
  classificacao: string;
}

/**
 * Taxa de remoção de ar (s) = comprimento do galpão (m) ÷ velocidade do vento (m/s).
 * Usa a média de vento da ficha; se ela estiver vazia, a média dos pontos medidos.
 */
export function calcularTaxaRemocaoAr(setup?: Partial<SetupAviario> | null): TaxaRemocaoAr | null {
  if (!setup) return null;
  const comprimento = Number(setup.comprimento_galpao);

  let velocidade = Number(setup.ventilacao_media);
  if (!(velocidade > 0)) {
    const pontos = [setup.ventilacao_dir, setup.ventilacao_meio, setup.ventilacao_esq].map(Number).filter(v => v > 0);
    velocidade = pontos.length > 0 ? pontos.reduce((soma, v) => soma + v, 0) / pontos.length : 0;
  }

  if (!(comprimento > 0) || !(velocidade > 0)) return null;

  const segundos = Math.round((comprimento / velocidade) * 10) / 10;
  const isIdeal = segundos <= TAXA_REMOCAO_AR_IDEAL;
  return { segundos, isIdeal, classificacao: isIdeal ? 'Ideal' : 'Acima do ideal' };
}
