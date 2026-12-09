import { useState } from 'react';
import { carregarConfig, salvarConfig } from '../utils/storage';
import './Configuracoes.css';

const ITENS = [
  { chave: 'estadoReator', nome: 'Estado do reator', desc: 'Exibir estado operacional principal' },
  { chave: 'alertasAtivos', nome: 'Alertas ativos', desc: 'Quantidade e último evento' },
  { chave: 'sensoresOnline', nome: 'Sensores online', desc: 'Disponibilidade dos circuitos' },
  { chave: 'graficoPotencia', nome: 'Gráfico de potência', desc: 'Exibição dos últimos registros' },
  { chave: 'indicadoresManutencao', nome: 'Indicadores de manutenção', desc: 'Resumo de equipamentos' },
];

function Configuracoes() {
  // As configurações são salvas no navegador e o Dashboard lê as mesmas chaves
  const [configs, setConfigs] = useState(() => carregarConfig());
  const [salvo, setSalvo] = useState(false);

  const alterar = (chave, valor) => {
    setConfigs((prev) => ({ ...prev, [chave]: valor }));
    setSalvo(false);
  };

  const salvar = () => {
    salvarConfig(configs);
    setSalvo(true);
  };

  return (
    <div className="configuracoes-page">
      <div className="page-header">
        <div className="header-content">
          <div className="header-label">ADMINISTRAÇÃO</div>
          <h1 className="page-title">Configurações</h1>
          <p className="page-description">Personalize os parâmetros e informações exibidas no dashboard.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {salvo && <span style={{ color: 'var(--accent-green)', fontSize: 14 }}>✓ Alterações salvas</span>}
          <button className="btn-save" onClick={salvar}>Salvar alterações</button>
        </div>
      </div>

      <div className="config-grid">
        {/* Parâmetros Visíveis */}
        <div className="config-card">
          <div className="config-section">
            <div className="section-label">DASHBOARD</div>
            <h3 className="section-title">Parâmetros visíveis</h3>
          </div>

          {ITENS.map((item) => (
            <div className="config-item" key={item.chave}>
              <div className="config-info">
                <div className="config-name">{item.nome}</div>
                <div className="config-desc">{item.desc}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={configs[item.chave]}
                aria-label={item.nome}
                className={`toggle-switch ${configs[item.chave] ? 'active' : ''}`}
                onClick={() => alterar(item.chave, !configs[item.chave])}
              ></button>
            </div>
          ))}
        </div>

        {/* Preferências */}
        <div className="config-card">
          <div className="config-section">
            <div className="section-label">PREFERÊNCIAS</div>
            <h3 className="section-title">Exibição</h3>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cfg-intervalo">Intervalo de atualização do dashboard</label>
            <select
              id="cfg-intervalo"
              className="form-select"
              value={configs.intervaloSegundos}
              onChange={(e) => alterar('intervaloSegundos', Number(e.target.value))}
            >
              <option value={5}>5 segundos</option>
              <option value={10}>10 segundos</option>
              <option value={30}>30 segundos</option>
              <option value={60}>1 minuto</option>
            </select>
          </div>

          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Dica: depois de salvar, volte ao Dashboard para ver as mudanças.
          </p>
        </div>
      </div>
    </div>
  );
}

export default Configuracoes;
