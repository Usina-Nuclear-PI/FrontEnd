// Helpers de localStorage (com try/catch para não quebrar o app se o valor estiver corrompido)

export function lerJson(chave, padrao) {
  try {
    const valor = localStorage.getItem(chave);
    return valor ? JSON.parse(valor) : padrao;
  } catch {
    return padrao;
  }
}

export function salvarJson(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // sem espaço / storage bloqueado: ignora
  }
}

// Configurações do dashboard (tela Configurações → lidas pelo Dashboard)
export const CONFIG_PADRAO = {
  estadoReator: true,
  alertasAtivos: true,
  sensoresOnline: true,
  graficoPotencia: true,
  indicadoresManutencao: true,
  intervaloSegundos: 30,
};

export function carregarConfig() {
  return { ...CONFIG_PADRAO, ...lerJson('configDashboard', {}) };
}

export function salvarConfig(config) {
  salvarJson('configDashboard', config);
}
