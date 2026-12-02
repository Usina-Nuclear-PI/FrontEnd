import { PARAMETROS, fmt, nivelDe, nomeCircuito, tempo } from './regras';

const NOME_NIVEL = ['Normal', 'Atenção', 'Crítico'];

// Gera os alertas a partir das leituras. Sem aleatoriedade: o mesmo dado sempre gera o mesmo resultado.
// Regra: gera alerta quando o nível PIORA (normal→atenção, atenção→crítico, ...).
// A primeira leitura de cada circuito é comparada com "normal".
export function gerarAlertas(monitoramentos, circuitos) {
  const alertas = [];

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

      const adicionar = (id, nivel, alerta, descricao) => {
        alertas.push({ id: `${id}-${curr.id}`, nivel, alerta, descricao, origem, dataHora });
      };

      // Temperatura / pressão / vibração: só quando piora de faixa
      let alertouTemperatura = false;
      PARAMETROS.forEach((p) => {
        const atual = nivelDe(curr[p.campo], p);
        const anterior = prev ? nivelDe(prev[p.campo], p) : 0;
        if (atual > anterior) {
          if (p.chave === 'temp') alertouTemperatura = true;
          const descricao = prev
            ? `${p.nome} passou de ${fmt(prev[p.campo], p.decimais)} ${p.unidade} para ${fmt(curr[p.campo], p.decimais)} ${p.unidade}`
            : `${p.nome} em ${fmt(curr[p.campo], p.decimais)} ${p.unidade} na primeira leitura`;
          adicionar(p.chave, NOME_NIVEL[atual], atual === 2 ? p.tituloCritico : p.tituloAtencao, descricao);
        }
      });

      if (!prev) return;

      // Variação abrupta de temperatura (>30% entre leituras) — só se ainda não alertou temperatura
      const variacao = Math.abs(curr.temperaturaC - prev.temperaturaC);
      if (!alertouTemperatura && variacao > prev.temperaturaC * 0.3 && curr.temperaturaC > 100) {
        adicionar(
          'temp-spike', 'Crítico', 'Variação abrupta de temperatura',
          `Variação de ${fmt(variacao)} °C (${fmt(prev.temperaturaC)} °C → ${fmt(curr.temperaturaC)} °C)`
        );
      }

      // Queda abrupta de vazão
      if (prev.vazaoM3H > 1000 && curr.vazaoM3H < 100) {
        adicionar(
          'flow-drop', 'Crítico', 'Queda abrupta de vazão',
          `Vazão caiu de ${fmt(prev.vazaoM3H)} m³/h para ${fmt(curr.vazaoM3H)} m³/h - possível falha de bomba`
        );
      }

      // Radiação cruzou 0,05 mSv/h para cima
      if (prev.radiacaoMsvH <= 0.05 && curr.radiacaoMsvH > 0.05) {
        adicionar(
          'rad-increase', 'Atenção', 'Aumento de radiação detectado',
          `Radiação aumentou de ${fmt(prev.radiacaoMsvH, 4)} mSv/h para ${fmt(curr.radiacaoMsvH, 4)} mSv/h`
        );
      }

      // Refrigerante cruzou 85% para baixo
      if (prev.nivelRefrigerantePct >= 85 && curr.nivelRefrigerantePct < 85) {
        adicionar(
          'coolant-low', 'Atenção', 'Nível de refrigerante baixo',
          `Nível caiu de ${fmt(prev.nivelRefrigerantePct)}% para ${fmt(curr.nivelRefrigerantePct)}%`
        );
      }

      // Eficiência cruzou 30% para baixo
      if (prev.eficienciaTermicaPct >= 30 && curr.eficienciaTermicaPct < 30) {
        adicionar(
          'efficiency-drop', 'Info', 'Queda de eficiência térmica',
          `Eficiência caiu de ${fmt(prev.eficienciaTermicaPct)}% para ${fmt(curr.eficienciaTermicaPct)}%`
        );
      }
    });
  });

  return alertas.sort((a, b) => b.dataHora - a.dataHora);
}
