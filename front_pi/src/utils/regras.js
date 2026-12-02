// Regras de negócio num lugar só (antes os limites estavam copiados em 3 telas)

// Parâmetros com faixa de atenção/crítico
export const PARAMETROS = [
  {
    chave: 'temp', campo: 'temperaturaC', nome: 'Temperatura', unidade: '°C', decimais: 1,
    atencao: 320, critico: 350,
    tituloAtencao: 'Temperatura elevada', tituloCritico: 'Temperatura crítica',
  },
  {
    chave: 'press', campo: 'pressaoBar', nome: 'Pressão', unidade: 'bar', decimais: 1,
    atencao: 16, critico: 17,
    tituloAtencao: 'Pressão elevada', tituloCritico: 'Pressão crítica',
  },
  {
    chave: 'vib', campo: 'vibracaoMmS', nome: 'Vibração', unidade: 'mm/s', decimais: 2,
    atencao: 8, critico: 10,
    tituloAtencao: 'Vibração acima do limite', tituloCritico: 'Vibração crítica',
  },
];

// Tipos de sensor (um circuito tem um sensor de cada tipo)
// modo 'max' = problema quando passa do limite; 'min' = problema quando fica abaixo
export const TIPOS_SENSOR = [
  { tipo: 'Temperatura', campo: 'temperaturaC', unidade: '°C', limite: 320, modo: 'max', prefixo: 'TMP' },
  { tipo: 'Pressão', campo: 'pressaoBar', unidade: 'bar', limite: 16, modo: 'max', prefixo: 'PRS' },
  { tipo: 'Vibração', campo: 'vibracaoMmS', unidade: 'mm/s', limite: 8, modo: 'max', prefixo: 'VIB' },
  { tipo: 'Fluxo', campo: 'vazaoM3H', unidade: 'm³/h', limite: 100, modo: 'min', prefixo: 'FLW' },
  { tipo: 'Radiação', campo: 'radiacaoMsvH', unidade: 'mSv/h', limite: 0.05, modo: 'max', prefixo: 'RAD' },
];

export const HORA = 60 * 60 * 1000;

// 0 = normal, 1 = atenção, 2 = crítico
export function nivelDe(valor, parametro) {
  const v = Number(valor);
  if (v > parametro.critico) return 2;
  if (v > parametro.atencao) return 1;
  return 0;
}

export function fmt(valor, decimais = 1) {
  if (valor === null || valor === undefined || valor === '') return '--';
  const n = Number(valor);
  return Number.isFinite(n) ? n.toFixed(decimais) : '--';
}

export const tempo = (data) => new Date(data).getTime();

// Cópia ordenada (NÃO altera o array original/state), mais recente primeiro
export function maisRecentesPrimeiro(lista) {
  return [...lista].sort((a, b) => tempo(b.dataHora) - tempo(a.dataHora));
}

export function maisAntigosPrimeiro(lista) {
  return [...lista].sort((a, b) => tempo(a.dataHora) - tempo(b.dataHora));
}

// Momento da leitura mais recente do sistema (usado como "agora" para decidir online/offline,
// assim a tela funciona mesmo com dados de teste antigos)
export function referenciaTempo(lista) {
  return lista.reduce((max, m) => Math.max(max, tempo(m.dataHora)), 0);
}

export function ultimaPorCircuito(lista) {
  const mapa = new Map();
  lista.forEach((m) => {
    const atual = mapa.get(m.idCircuito);
    if (!atual || tempo(m.dataHora) > tempo(atual.dataHora)) mapa.set(m.idCircuito, m);
  });
  return mapa;
}

// Online = última leitura dentro de 1 hora da leitura mais recente do sistema
export function estaOnline(leitura, referencia) {
  if (!leitura) return false;
  return referencia - tempo(leitura.dataHora) <= HORA;
}

export function normalizar(texto) {
  return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function nomeCircuito(circuitos, id) {
  return circuitos.find((c) => c.id === id)?.nome || `Circuito ${id}`;
}
