// Validação offline do novo motor de alertas contra o dataset tratado
import { gerarAlertas } from './src/utils/alertas.js';

const csv = (await import('fs')).readFileSync('dataset_pi/07_monitoramento_usina_nuclear_industrial_TRATADOS.csv', 'utf8');
const linhas = csv.trim().split(/\r?\n/);
const cab = linhas[0].split(',');
const registros = linhas.slice(1).map((l) => {
  const v = l.split(',');
  const o = {};
  cab.forEach((c, i) => (o[c] = v[i]));
  return o;
});

// converte para o formato da API
const monitoramentos = registros.map((r) => ({
  id: Number(r.id_registro),
  dataHora: r.data_hora.replace(' ', 'T'),
  idCircuito: { Contencao: 1, Geracao: 2, Primario: 3, Secundario: 4 }[r.circuito],
  idStatus: { Alerta: 1, Desligamento: 2, Normal: 3 }[r.status_operacional],
  temperaturaC: Number(r.temperatura_c),
  pressaoBar: Number(r.pressao_bar),
  vazaoM3H: Number(r.vazao_m3_h),
  potenciaMw: Number(r.potencia_mw),
  radiacaoMsvH: Number(r.radiacao_msv_h),
  vibracaoMmS: Number(r.vibracao_mm_s),
  nivelRefrigerantePct: Number(r.nivel_refrigerante_pct),
  eficienciaTermicaPct: Number(r.eficiencia_termica_pct),
}));
const circuitos = [
  { id: 1, nome: 'Contencao' },
  { id: 2, nome: 'Geracao' },
  { id: 3, nome: 'Primario' },
  { id: 4, nome: 'Secundario' },
];
const statusList = [
  { id: 1, descricao: 'Alerta' },
  { id: 2, descricao: 'Desligamento' },
  { id: 3, descricao: 'Normal' },
];

const alertas = gerarAlertas(monitoramentos, circuitos, statusList);
const porNivel = {};
const porTipo = {};
alertas.forEach((a) => {
  porNivel[a.nivel] = (porNivel[a.nivel] || 0) + 1;
  porTipo[a.alerta] = (porTipo[a.alerta] || 0) + 1;
});
console.log('TOTAL:', alertas.length);
console.log('POR NÍVEL:', porNivel);
console.log('POR TIPO:');
Object.entries(porTipo).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log('  ', v, '-', k));
console.log('\nAmostra de críticos:');
alertas.filter((a) => a.nivel === 'Crítico').slice(0, 8).forEach((a) =>
  console.log('  ', a.dataHora.toISOString(), a.origem, '|', a.alerta, '|', a.descricao)
);
const porCircuito = {};
alertas.forEach((a) => { porCircuito[a.origem] ??= {}; porCircuito[a.origem][a.alerta] = (porCircuito[a.origem][a.alerta] || 0) + 1; });
console.log('\nPOR CIRCUITO:');
Object.entries(porCircuito).forEach(([c, tipos]) => {
  console.log(' ', c);
  Object.entries(tipos).sort((x, y) => y[1] - x[1]).forEach(([t, n]) => console.log('    ', n, '-', t));
});
