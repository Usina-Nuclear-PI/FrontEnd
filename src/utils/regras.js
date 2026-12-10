// Regras de negócio num lugar só.
//
// Os limites são POR CIRCUITO, porque cada sistema da usina tem sua faixa
// operacional própria (antes eram globais e o primário, que opera a ~155 bar
// e ~300 °C, aparecia como "crítico" a leitura inteira).
//
// Ancoragem em valores reais de usina PWR (tipo Angra):
//  - Primário: ~155 bar / ~300 °C nominais; saturação a 155 bar = 345 °C;
//    válvulas de alívio do pressurizador ~172 bar.
//  - Secundário (vapor): ~70 bar / ~250-265 °C.
//  - Geração (turbina/condensado): ~85 °C / ~18 bar.
//  - Contenção: temperatura ambiente ~25-45 °C, pressão ~1-3 bar
//    (levemente acima do atmosférico).
//  - Vibração: ISO 10816-3, zona C ~4,5 mm/s para máquinas grandes
//    (usamos atenção antes do limite de aceitação).
//  - Radiação: alarme acima de ~2x o fundo normal (~0,055 mSv/h no dataset).

// ---------------------------------------------------------------------------
// Metadados dos parâmetros (nome, unidade, formatação e títulos de alarme)
// ---------------------------------------------------------------------------

export const PARAMETROS = [
  {
    chave: 'temp', campo: 'temperaturaC', nome: 'Temperatura', unidade: '°C', decimais: 1,
    tituloAtencao: 'Temperatura fora da faixa', tituloCritico: 'Temperatura crítica',
  },
  {
    chave: 'press', campo: 'pressaoBar', nome: 'Pressão', unidade: 'bar', decimais: 1,
    tituloAtencao: 'Pressão fora da faixa', tituloCritico: 'Pressão crítica',
  },
  {
    chave: 'vib', campo: 'vibracaoMmS', nome: 'Vibração', unidade: 'mm/s', decimais: 2,
    tituloAtencao: 'Vibração acima do limite ISO 10816', tituloCritico: 'Vibração crítica',
  },
  {
    chave: 'vazao', campo: 'vazaoM3H', nome: 'Vazão', unidade: 'm³/h', decimais: 0,
    tituloAtencao: 'Vazão abaixo do esperado', tituloCritico: 'Perda de vazão',
  },
  {
    chave: 'rad', campo: 'radiacaoMsvH', nome: 'Radiação', unidade: 'mSv/h', decimais: 4,
    tituloAtencao: 'Radiação acima do fundo operacional', tituloCritico: 'Radiação elevada',
  },
  {
    chave: 'niv', campo: 'nivelRefrigerantePct', nome: 'Nível de refrigerante', unidade: '%', decimais: 1,
    tituloAtencao: 'Nível de refrigerante baixo', tituloCritico: 'Nível de refrigerante crítico',
  },
  {
    chave: 'efic', campo: 'eficienciaTermicaPct', nome: 'Eficiência térmica', unidade: '%', decimais: 1,
    tituloAtencao: 'Eficiência térmica abaixo do projetado', tituloCritico: 'Eficiência térmica crítica',
  },
];

export const parametro = (campo) => PARAMETROS.find((p) => p.campo === campo);

// ---------------------------------------------------------------------------
// Envelopes operacionais por circuito (atenção/crítico, máximo e mínimo)
// ---------------------------------------------------------------------------

const ENVELOPES = {
  // Circuito primário de refrigerador do reator (RCS)
  primario: {
    temperaturaC: { atencaoMax: 320, criticoMax: 340, atencaoMin: 265 },
    pressaoBar: { atencaoMax: 167, criticoMax: 172, atencaoMin: 142, criticoMin: 130 },
    vazaoM3H: { atencaoMin: 15000, criticoMin: 12000 },
    vibracaoMmS: { atencaoMax: 3.6, criticoMax: 4.5 },
  },
  // Circuito secundário (vapor d'água / geradores de vapor)
  secundario: {
    temperaturaC: { atencaoMax: 278, criticoMax: 292, atencaoMin: 220 },
    pressaoBar: { atencaoMax: 84, criticoMax: 92, atencaoMin: 50, criticoMin: 40 },
    vazaoM3H: { atencaoMin: 10000, criticoMin: 6000 },
    vibracaoMmS: { atencaoMax: 3.6, criticoMax: 4.5 },
  },
  // Casa de máquinas: turbina, gerador e condensado
  geracao: {
    temperaturaC: { atencaoMax: 100, criticoMax: 108, atencaoMin: 55 },
    pressaoBar: { atencaoMax: 30, criticoMax: 34, atencaoMin: 4 },
    vazaoM3H: { atencaoMin: 3500, criticoMin: 2500 },
    vibracaoMmS: { atencaoMax: 3.6, criticoMax: 4.5 },
  },
  // Contenção: temperatura ambiente, pressão levemente acima do atmosférico.
  // Vazão baixa é normal (sistemas de aspersão em standby).
  contencao: {
    temperaturaC: { atencaoMax: 60, criticoMax: 90, atencaoMin: 18 },
    pressaoBar: { atencaoMax: 10, criticoMax: 20, atencaoMin: 0.3 },
    vibracaoMmS: { atencaoMax: 3.6, criticoMax: 4.5 },
  },
};

// Envelope padrão para circuitos não mapeados (conservador, só extremos)
const ENVELOPE_PADRAO = {
  temperaturaC: { atencaoMax: 120, criticoMax: 150 },
  pressaoBar: { atencaoMax: 30, criticoMax: 40 },
  vibracaoMmS: { atencaoMax: 3.6, criticoMax: 4.5 },
};

// Parâmetros com envelope igual em qualquer circuito
const GLOBAIS = {
  // Fundo operacional no dataset: 0,005 a 0,07 mSv/h.
  // Atenção acima do fundo alto; crítico em ~0,1 mSv/h (nível de intervenção).
  radiacaoMsvH: { atencaoMax: 0.07, criticoMax: 0.1 },
  // Pressurizador/SG operam 85-100%; margem antes de revelar perda de inventário
  nivelRefrigerantePct: { atencaoMin: 80, criticoMin: 65 },
  // PWR real: ~33% líquida; abaixo disso há perda de rendimento
  eficienciaTermicaPct: { atencaoMin: 29, criticoMin: 26 },
};

export function circuitoChave(nome) {
  const n = normalizar(nome);
  if (n.includes('primar')) return 'primario';
  if (n.includes('second') || n.includes('secund')) return 'secundario';
  if (n.includes('gerac') || n.includes('turbin')) return 'geracao';
  if (n.includes('conten') || n.includes('contain')) return 'contencao';
  return 'padrao';
}

const limitesDe = (nomeCircuito, campo) => {
  if (GLOBAIS[campo]) return GLOBAIS[campo];
  const chave = circuitoChave(nomeCircuito);
  return (ENVELOPES[chave] || ENVELOPE_PADRAO)[campo];
};

// 0 = normal, 1 = atenção, 2 = crítico — considerando máximo e mínimo
export function nivelDoCircuito(nomeCircuito, campo, valor) {
  const l = limitesDe(nomeCircuito, campo);
  if (!l) return 0;
  const v = Number(valor);
  if (!Number.isFinite(v)) return 0;
  if (l.criticoMax !== undefined && v > l.criticoMax) return 2;
  if (l.criticoMin !== undefined && v < l.criticoMin) return 2;
  if (l.atencaoMax !== undefined && v > l.atencaoMax) return 1;
  if (l.atencaoMin !== undefined && v < l.atencaoMin) return 1;
  return 0;
}

// Avalia uma leitura inteira contra o envelope do seu circuito.
// Retorna [{ parametro, campo, nivel, valor, unidade, decimais, limite }]
export function avaliarLeitura(leitura, nomeCircuito) {
  const achados = [];
  PARAMETROS.forEach((p) => {
    const valor = leitura ? leitura[p.campo] : undefined;
    if (valor === null || valor === undefined) return;
    const nivel = nivelDoCircuito(nomeCircuito, p.campo, valor);
    if (nivel > 0) {
      const l = limitesDe(nomeCircuito, p.campo);
      const limite = l.criticoMin !== undefined || l.atencaoMin !== undefined
        ? `mín. ${l.criticoMin ?? l.atencaoMin}`
        : `máx. ${l.atencaoMax ?? l.criticoMax}`;
      achados.push({
        parametro: p, campo: p.campo, nivel, valor: Number(valor),
        unidade: p.unidade, decimais: p.decimais, limite,
      });
    }
  });
  return achados;
}

export function limitesResumidos(nomeCircuito, campo) {
  const l = limitesDe(nomeCircuito, campo);
  if (!l) return '';
  const partes = [];
  if (l.atencaoMax !== undefined) partes.push(`Máx. atencao: ${l.atencaoMax}`);
  if (l.criticoMax !== undefined) partes.push(`Máx. crit.: ${l.criticoMax}`);
  if (l.atencaoMin !== undefined) partes.push(`Mín. atencao: ${l.atencaoMin}`);
  if (l.criticoMin !== undefined) partes.push(`Mín. crit.: ${l.criticoMin}`);
  return partes.join(' | ');
}

// ---------------------------------------------------------------------------
// Tipos de sensor (um circuito tem um sensor de cada tipo)
// ---------------------------------------------------------------------------

export const TIPOS_SENSOR = [
  { tipo: 'Temperatura', campo: 'temperaturaC', unidade: '°C', prefixo: 'TMP', decimais: 1 },
  { tipo: 'Pressão', campo: 'pressaoBar', unidade: 'bar', prefixo: 'PRS', decimais: 1 },
  { tipo: 'Vibração', campo: 'vibracaoMmS', unidade: 'mm/s', prefixo: 'VIB', decimais: 2 },
  { tipo: 'Fluxo', campo: 'vazaoM3H', unidade: 'm³/h', prefixo: 'FLW', decimais: 0 },
  { tipo: 'Radiação', campo: 'radiacaoMsvH', unidade: 'mSv/h', prefixo: 'RAD', decimais: 3 },
  { tipo: 'Nível', campo: 'nivelRefrigerantePct', unidade: '%', prefixo: 'LVL', decimais: 1 },
];

// Rótulo do limite de exibição de um sensor, já considerando o circuito
export function limiteDoTipo(tipoSensor, nomeCircuito) {
  const l = limitesDe(nomeCircuito, tipoSensor.campo);
  if (!l) return `${tipoSensor.unidade}`;
  if (l.atencaoMin !== undefined && l.atencaoMax === undefined) {
    return `Mín.: ${l.atencaoMin} ${tipoSensor.unidade}`;
  }
  if (l.atencaoMax !== undefined) {
    return `Máx.: ${l.atencaoMax} ${tipoSensor.unidade}`;
  }
  return `${tipoSensor.unidade}`;
}

// Sensor "fora do limite" quando a leitura já está em nível de atenção
export function sensorForaDoLimite(tipoSensor, nomeCircuito, valor) {
  return nivelDoCircuito(nomeCircuito, tipoSensor.campo, valor) > 0;
}

export const HORA = 60 * 60 * 1000;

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

// ---------------------------------------------------------------------------
// Status operacional do próprio registro (a "voz da usina")
// ---------------------------------------------------------------------------

// Classifica o id/descrição de status: 'normal' | 'alerta' | 'desligamento'
export function classeStatus(descricaoOuId) {
  const n = normalizar(descricaoOuId);
  if (n.includes('deslig') || n === '2') return 'desligamento';
  if (n.includes('alert') || n.includes('atencao') || n === '1') return 'alerta';
  return 'normal';
}

// Nome de exibição a partir da descrição vinda da API de status
export const rotuloStatus = (descricao) => {
  const n = normalizar(descricao);
  if (n.includes('deslig')) return 'Desligamento';
  if (n.includes('alert') || n.includes('atencao')) return 'Alerta';
  return 'Normal';
};
