import {
  PARAMETROS,
  avaliarLeitura,
  classeStatus,
  fmt,
  nivelDoCircuito,
  nomeCircuito,
  rotuloStatus,
  tempo,
} from './regras.js';

const NOME_NIVEL = ['Normal', 'Atenção', 'Crítico'];

// Descrição do status da leitura: usa a lista vinda da API (id -> descricao);
// se não vier, cai nos ids fixos do banco (1=Alerta, 2=Desligamento, 3=Normal)
function statusDaLeitura(m, mapaStatus) {
  if (mapaStatus && mapaStatus.size > 0) {
    const d = mapaStatus.get(Number(m.idStatus));
    if (d) return classeStatus(d);
  }
  if (Number(m.idStatus) === 2) return 'desligamento';
  if (Number(m.idStatus) === 1) return 'alerta';
  return 'normal';
}

// Gera os alertas a partir das leituras. Sem aleatoriedade: o mesmo dado sempre
// gera o mesmo resultado.
//
// Três famílias de alarme, como numa usina real:
//   1. Parâmetro sai da faixa operacional do SEU circuito (só na transição
//      de piora — annunciator dispara na mudança de estado, não a cada leitura).
//   2. O status operacional do próprio registro muda (Normal -> Alerta /
//      Desligamento). É a "voz da usina" registrada no dado.
//   3. Taxas de variação anormais (queda de vazão de bomba, rampa térmica).
export function gerarAlertas(monitoramentos, circuitos, statusList = []) {
  const alertas = [];

  const mapaStatus = new Map(
    statusList.map((s) => [Number(s.id), s.descricao])
  );

  const porCircuito = new Map();
  monitoramentos.forEach((m) => {
    if (!porCircuito.has(m.idCircuito)) porCircuito.set(m.idCircuito, []);
    porCircuito.get(m.idCircuito).push(m);
  });

  porCircuito.forEach((leituras, idCircuito) => {
    const origem = nomeCircuito(circuitos, idCircuito);
    const ordenadas = leituras.sort((a, b) => tempo(a.dataHora) - tempo(b.dataHora));

    ordenadas.forEach((curr, i) => {
      const prev = ordenadas[i - 1];
      const dataHora = new Date(curr.dataHora);
      const statusAtual = statusDaLeitura(curr, mapaStatus);
      const statusAnterior = prev ? statusDaLeitura(prev, mapaStatus) : statusAtual;

      const adicionar = (id, nivel, alerta, descricao) => {
        alertas.push({ id: `${id}-${curr.id}`, nivel, alerta, descricao, origem, dataHora });
      };

      // ------------------------------------------------------------------
      // 2. Evento operacional registrado na própria leitura
      // ------------------------------------------------------------------
      if (statusAtual !== statusAnterior && statusAtual !== 'normal') {
        const eDesligamento = statusAtual === 'desligamento';
        adicionar(
          `op-${statusAtual}`,
          eDesligamento ? 'Crítico' : 'Atenção',
          eDesligamento ? 'Desligamento operacional registrado' : 'Estado operacional de alerta',
          eDesligamento
            ? `Circuito saiu de ${rotuloStatus('normal')} para desligamento — desarme/parada registrada pela planta`
            : `Circuito entrou em estado operacional de alerta (leitura com status "Alerta")`
        );
      }

      // ------------------------------------------------------------------
      // 1. Parâmetros fora da faixa do circuito (só quando piora)
      // ------------------------------------------------------------------
      PARAMETROS.forEach((p) => {
        const atual = nivelDoCircuito(origem, p.campo, curr[p.campo]);
        const anterior = prev ? nivelDoCircuito(origem, p.campo, prev[p.campo]) : 0;
        if (atual > anterior && atual > 0) {
          const descricao = prev
            ? `${p.nome} passou de ${fmt(prev[p.campo], p.decimais)} ${p.unidade} para ${fmt(curr[p.campo], p.decimais)} ${p.unidade}`
            : `${p.nome} em ${fmt(curr[p.campo], p.decimais)} ${p.unidade} na primeira leitura`;
          adicionar(
            p.chave,
            NOME_NIVEL[atual],
            atual === 2 ? p.tituloCritico : p.tituloAtencao,
            descricao
          );
        }
      });

      if (!prev) return;

      // ------------------------------------------------------------------
      // 3. Taxas de variação
      //
      // As regras de taxa (rampa térmica, queda de vazão) foram removidas:
      // em dados com leitura a leitura ruidosa elas disparam por flutuação
      // normal, não por eventos reais. A piora de envelope (seção 1) já
      // captura a condição anômala quando ela de fato ocorre.
      // ------------------------------------------------------------------
    });
  });

  // Sem duplicados (uma leitura pode disparar o alarme de faixa E o de taxa
  // do mesmo parâmetro; mantém o mais grave)
  const unicos = new Map();
  alertas.forEach((a) => {
    const existente = unicos.get(a.id);
    if (!existente || peso(a) > peso(existente)) unicos.set(a.id, a);
  });

  return [...unicos.values()].sort((a, b) => b.dataHora - a.dataHora);
}

const peso = (a) => (a.nivel === 'Crítico' ? 2 : a.nivel === 'Atenção' ? 1 : 0);

// Situação ATUAL (última leitura de cada circuito) — usada pelo dashboard
export function situacaoAtual(monitoramentos, circuitos) {
  const criticos = [];
  const atencao = [];
  const ultimas = new Map();
  monitoramentos.forEach((m) => {
    const atual = ultimas.get(m.idCircuito);
    if (!atual || tempo(m.dataHora) > tempo(atual.dataHora)) ultimas.set(m.idCircuito, m);
  });
  ultimas.forEach((m, idCircuito) => {
    avaliarLeitura(m, nomeCircuito(circuitos, idCircuito)).forEach((a) => {
      const item = { ...a, id: `${a.campo}-${m.id}`, origem: nomeCircuito(circuitos, idCircuito), dataHora: new Date(m.dataHora) };
      if (a.nivel === 2) criticos.push(item);
      else atencao.push(item);
    });
  });
  return { criticos, atencao, total: criticos.length + atencao.length };
}
