import { useState, useEffect, useMemo } from 'react';
import { Search, Download, AlertCircle, AlertTriangle, Info, X, CheckCircle } from 'lucide-react';
import api from '../services/api';
import { gerarAlertas } from '../utils/alertas';
import { baixarCsv } from '../utils/csv';
import { lerJson, salvarJson } from '../utils/storage';
import './Alertas.css';

const CHAVE_RECONHECIDOS = 'alertasReconhecidos';

function Alertas() {
  const [monitoramentos, setMonitoramentos] = useState([]);
  const [circuitos, setCircuitos] = useState([]);
  const [statusList, setStatusList] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLevel, setFilterLevel] = useState('todos');
  const [filterStatus, setFilterStatus] = useState('todos');
  const [filterPeriod, setFilterPeriod] = useState('todos');
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [idSelecionado, setIdSelecionado] = useState(null);
  // Alertas reconhecidos ficam salvos no navegador (não existe endpoint para isso na API)
  const [reconhecidos, setReconhecidos] = useState(() => new Set(lerJson(CHAVE_RECONHECIDOS, [])));

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [monitoramentosData, circuitosData, statusData] = await Promise.all([
          api.getMonitoramento(),
          api.getCircuitos(),
          api.getStatus(),
        ]);
        setMonitoramentos(monitoramentosData);
        setCircuitos(circuitosData);
        setStatusList(statusData);
      } catch (err) {
        console.error('Erro ao carregar dados:', err);
        setErro('Não foi possível carregar os alertas da API.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Gerado uma vez por carga de dados (antes rodava a cada tecla digitada).
  // Motor: envelope operacional por circuito + eventos de status da própria
  // leitura (alerta/desligamento registrados pela planta).
  const alertasBase = useMemo(
    () => gerarAlertas(monitoramentos, circuitos, statusList),
    [monitoramentos, circuitos, statusList]
  );

  const alerts = useMemo(
    () => alertasBase.map((a) => ({
      ...a,
      status: reconhecidos.has(a.id) ? 'Reconhecido' : 'Não reconhecido',
      acoes: reconhecidos.has(a.id) ? 1 : 0,
    })),
    [alertasBase, reconhecidos]
  );

  const busca = searchTerm.toLowerCase();
  const filteredAlerts = alerts.filter((a) => {
    const matchesSearch =
      a.alerta.toLowerCase().includes(busca) ||
      a.origem.toLowerCase().includes(busca) ||
      a.descricao.toLowerCase().includes(busca);

    const matchesLevel = filterLevel === 'todos' || a.nivel === filterLevel;
    const matchesStatus =
      filterStatus === 'todos' ||
      (filterStatus === 'reconhecido' && a.status === 'Reconhecido') ||
      (filterStatus === 'nao-reconhecido' && a.status === 'Não reconhecido');

    return matchesSearch && matchesLevel && matchesStatus;
  });

  const finalAlerts = filterPeriod === 'recentes' ? filteredAlerts.slice(0, 100) : filteredAlerts;
  const alertaSelecionado = alerts.find((a) => a.id === idSelecionado) || null;

  const getLevelIcon = (nivel) => {
    switch (nivel) {
      case 'Crítico': return <AlertCircle size={16} />;
      case 'Atenção': return <AlertTriangle size={16} />;
      default: return <Info size={16} />;
    }
  };

  const getLevelClass = (nivel) => {
    switch (nivel) {
      case 'Crítico': return 'critical';
      case 'Atenção': return 'warning';
      default: return 'info';
    }
  };

  const getStatusClass = (status) => (status === 'Reconhecido' ? 'status-acknowledged' : 'status-pending');

  // Recomendações por família de alarme (baseadas em procedimentos de usina)
  const recomendacoesDe = (a) => {
    const id = String(a.id);
    if (id.startsWith('op-desligamento')) {
      return [
        'Confirmar causa do desarme no registro operacional do turno',
        'Verificar parâmetros do circuito no momento da parada',
        'Checar liberação para religamento conforme procedimento',
        'Notificar sala de controle e supervisor de turno',
      ];
    }
    if (id.startsWith('op-alerta')) {
      return [
        'Acompanhar evolução dos parâmetros do circuito',
        'Registrar observação no diário de operação',
        'Acionar manutenção preventiva se persistir',
      ];
    }
    if (id.startsWith('rad')) {
      return [
        'Comparar com monitor de radiação independente (descarte de falha de instrumento)',
        'Verificar integridade de barreiras (blindagem, contenção)',
        'Notificar supervisão de radioproteção imediatamente',
        'Restringir acesso à área até confirmação',
      ];
    }
    if (id.startsWith('press')) {
      return [
        'Conferir pressurizador / válvulas de alívio do circuito',
        'Verificar pressão em instrumento redundante',
        'Caso persista, reduzir potência conforme procedimento',
      ];
    }
    if (id.startsWith('temp')) {
      return [
        'Verificar regime de refrigeração do circuito',
        'Conferir leitura com sensor redundante',
        'Avaliar redução de potência se a tendência continuar',
      ];
    }
    if (id.startsWith('vazao')) {
      return [
        'Verificar bombas de circulação do circuito',
        'Checar posição de válvulas e restrições de linha',
        'Confirmar com instrumento redundante antes de atuar',
      ];
    }
    if (id.startsWith('vib')) {
      return [
        'Programar análise de vibração (espectro) no equipamento',
        'Verificar alinhamento e fixação de mancais',
        'Monitorar tendência antes de programar parada',
      ];
    }
    if (id.startsWith('niv')) {
      return [
        'Verificar sistema de reposição de refrigerante',
        'Pesquisar vazamento interno/externo no circuito',
      ];
    }
    return [
      'Registrar para análise de tendência',
      'Comparar com o projetado para o circuito',
    ];
  };

  const reconhecerAlerta = () => {
    if (!alertaSelecionado) return;
    const novo = new Set(reconhecidos);
    novo.add(alertaSelecionado.id);
    setReconhecidos(novo);
    salvarJson(CHAVE_RECONHECIDOS, [...novo]);
    setIdSelecionado(null);
  };

  const exportar = () => {
    baixarCsv(
      `alertas_${new Date().toISOString().split('T')[0]}.csv`,
      ['Data/Hora', 'Nível', 'Alerta', 'Descrição', 'Origem', 'Status'],
      finalAlerts.map((a) => [
        a.dataHora.toLocaleString('pt-BR'), a.nivel, a.alerta, a.descricao, a.origem, a.status,
      ])
    );
  };

  if (loading) {
    return (
      <div className="alertas-page">
        <div className="loading-container">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="alertas-page">
      <div className="page-header">
        <div className="header-content">
          <div className="header-label">MONITORAMENTO</div>
          <h1 className="page-title">Alertas</h1>
          <p className="page-description">Consulte, reconheça e acompanhe ocorrências operacionais.</p>
        </div>
        <button className="btn-export" onClick={exportar} disabled={finalAlerts.length === 0}>
          <Download size={16} />
          Exportar CSV
        </button>
      </div>

      {erro && <div className="login-erro" style={{ marginBottom: 16 }}>{erro}</div>}

      {/* Filtros */}
      <div className="filters-section">
        <div className="search-box">
          <Search size={20} />
          <input
            type="text"
            placeholder="Buscar alerta ou circuito de origem"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="filters-group">
          <select value={filterLevel} onChange={(e) => setFilterLevel(e.target.value)}>
            <option value="todos">Todos os níveis</option>
            <option value="Crítico">Crítico</option>
            <option value="Atenção">Atenção</option>
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="todos">Todos os status</option>
            <option value="reconhecido">Reconhecido</option>
            <option value="nao-reconhecido">Não reconhecido</option>
          </select>
          <select value={filterPeriod} onChange={(e) => setFilterPeriod(e.target.value)}>
            <option value="todos">Todos os alertas</option>
            <option value="recentes">100 mais recentes</option>
          </select>
        </div>
      </div>

      {/* Lista de alertas */}
      <div className="alerts-container">
        <div className="alerts-count">
          {finalAlerts.length} alertas
          <span className="alerts-updated">Total de {alerts.length} alertas no sistema</span>
        </div>

        <div className="alerts-table">
          <div className="table-header">
            <div className="th th-level">NÍVEL</div>
            <div className="th th-alert">ALERTA</div>
            <div className="th th-origin">ORIGEM</div>
            <div className="th th-datetime">DATA/HORA</div>
            <div className="th th-status">STATUS</div>
            <div className="th th-actions">AÇÃO</div>
          </div>
          <div className="table-body">
            {finalAlerts.length > 0 ? (
              finalAlerts.map((a) => (
                <div key={a.id} className="table-row">
                  <div className={`td td-level level-${getLevelClass(a.nivel)}`}>
                    <span className="level-indicator">
                      {getLevelIcon(a.nivel)}
                    </span>
                    {a.nivel}
                  </div>
                  <div className="td td-alert">
                    <div className="alert-title">{a.alerta}</div>
                    <div className="alert-description">{a.descricao}</div>
                  </div>
                  <div className="td td-origin">{a.origem}</div>
                  <div className="td td-datetime">
                    {a.dataHora.toLocaleDateString('pt-BR')} {a.dataHora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <div className="td td-status">
                    <span className={`status-badge ${getStatusClass(a.status)}`}>
                      {a.status}
                    </span>
                  </div>
                  <div className="td td-actions">
                    <button className="btn-action" onClick={() => setIdSelecionado(a.id)}>
                      Abrir →
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">
                <AlertCircle size={48} />
                <p>Nenhum alerta encontrado</p>
                <span>Ajuste os filtros para ver mais resultados</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Detalhes */}
      {alertaSelecionado && (
        <div className="modal-overlay" onClick={() => setIdSelecionado(null)}>
          <div className="modal-content-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-section">
                <div className={`level-badge level-${getLevelClass(alertaSelecionado.nivel)}`}>
                  {getLevelIcon(alertaSelecionado.nivel)}
                  {alertaSelecionado.nivel}
                </div>
                <h2>{alertaSelecionado.alerta}</h2>
              </div>
              <button className="modal-close" onClick={() => setIdSelecionado(null)} aria-label="Fechar">
                <X size={24} />
              </button>
            </div>

            <div className="modal-body">
              <div className="alert-details-grid">
                <div className="detail-item">
                  <label>Origem</label>
                  <p>{alertaSelecionado.origem}</p>
                </div>
                <div className="detail-item">
                  <label>Data e Hora</label>
                  <p>
                    {alertaSelecionado.dataHora.toLocaleDateString('pt-BR')} às{' '}
                    {alertaSelecionado.dataHora.toLocaleTimeString('pt-BR')}
                  </p>
                </div>
                <div className="detail-item">
                  <label>Status</label>
                  <p>
                    <span className={`status-badge ${getStatusClass(alertaSelecionado.status)}`}>
                      {alertaSelecionado.status}
                    </span>
                  </p>
                </div>
                <div className="detail-item">
                  <label>Ações Registradas</label>
                  <p>{alertaSelecionado.acoes} ação(ões)</p>
                </div>
              </div>

              <div className="detail-section">
                <label>Descrição do Alerta</label>
                <p className="description-text">{alertaSelecionado.descricao}</p>
              </div>

              <div className="detail-section">
                <label>Recomendações</label>
                <ul className="recommendations-list">
                  {recomendacoesDe(alertaSelecionado).map((rec) => (
                    <li key={rec}>{rec}</li>
                  ))}
                </ul>
              </div>

              <div className="modal-actions">
                {alertaSelecionado.status === 'Não reconhecido' && (
                  <button className="btn-acknowledge" onClick={reconhecerAlerta}>
                    <CheckCircle size={18} />
                    Reconhecer Alerta
                  </button>
                )}
                <button className="btn-secondary" onClick={() => setIdSelecionado(null)}>
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Alertas;
