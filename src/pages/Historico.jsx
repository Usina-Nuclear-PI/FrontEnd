import { useState, useEffect, useMemo } from 'react';
import { Search } from 'lucide-react';
import api from '../services/api';
import { gerarAlertas } from '../utils/alertas';
import { referenciaTempo } from '../utils/regras';
import './Historico.css';

const DIA = 24 * 60 * 60 * 1000;
const LIMITE_LINHAS = 100;

function Historico() {
  const [monitoramentos, setMonitoramentos] = useState([]);
  const [circuitos, setCircuitos] = useState([]);
  const [statusList, setStatusList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [periodo, setPeriodo] = useState('30');
  const [filtroNivel, setFiltroNivel] = useState('todos');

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
        setErro('Não foi possível carregar o histórico da API.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Eventos = o que de fato aconteceu: mudanças de estado operacional
  // registradas pela própria planta (alerta/desligamento) e parâmetros que
  // saíram da faixa operacional do seu circuito. Nada inventado.
  const eventos = useMemo(
    () => gerarAlertas(monitoramentos, circuitos, statusList),
    [monitoramentos, circuitos, statusList]
  );

  // Período contado a partir da leitura mais recente (funciona também com dados de teste antigos)
  const noPeriodo = useMemo(() => {
    if (periodo === 'todos') return eventos;
    const limite = referenciaTempo(monitoramentos) - Number(periodo) * DIA;
    return eventos.filter((e) => e.dataHora.getTime() >= limite);
  }, [eventos, monitoramentos, periodo]);

  const stats = useMemo(() => {
    const criticos = noPeriodo.filter((e) => e.nivel === 'Crítico').length;
    return {
      total: noPeriodo.length,
      criticos,
      atencao: noPeriodo.length - criticos,
      circuitos: new Set(noPeriodo.map((e) => e.origem)).size,
    };
  }, [noPeriodo]);

  const pct = (parte) => (stats.total > 0 ? ((parte / stats.total) * 100).toFixed(1) : '0.0');

  const busca = searchTerm.toLowerCase();
  const filtrados = noPeriodo.filter((e) =>
    (filtroNivel === 'todos' || e.nivel === filtroNivel) &&
    (e.alerta.toLowerCase().includes(busca) ||
      e.origem.toLowerCase().includes(busca) ||
      e.descricao.toLowerCase().includes(busca))
  );
  const visiveis = filtrados.slice(0, LIMITE_LINHAS);

  if (loading) {
    return (
      <div className="historico-page">
        <div className="loading-container">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="historico-page">
      <div className="page-header">
        <div className="header-content">
          <div className="header-label">MONITORAMENTO</div>
          <h1 className="page-title">Histórico de eventos</h1>
          <p className="page-description">
            Ocorrências reais no período: desligamentos e estados de alerta
            registrados pela operação, e parâmetros fora da faixa do seu circuito.
          </p>
        </div>
      </div>

      {erro && <div className="login-erro" style={{ marginBottom: 16 }}>{erro}</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">TOTAL DE EVENTOS</div>
          <div className="stat-value">{stats.total.toLocaleString('pt-BR')}</div>
          <div className="stat-info">No período selecionado</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">CRÍTICOS</div>
          <div className="stat-value">{stats.criticos.toLocaleString('pt-BR')}</div>
          <div className="stat-info">{pct(stats.criticos)}% do total</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">ATENÇÃO</div>
          <div className="stat-value">{stats.atencao.toLocaleString('pt-BR')}</div>
          <div className="stat-info">{pct(stats.atencao)}% do total</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">CIRCUITOS AFETADOS</div>
          <div className="stat-value">{stats.circuitos}</div>
          <div className="stat-info">Com pelo menos 1 evento</div>
        </div>
      </div>

      <div className="filters-section">
        <div className="search-box">
          <Search size={20} />
          <input
            type="text"
            placeholder="Filtrar por evento, circuito ou descrição"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="filters-group">
          <select value={filtroNivel} onChange={(e) => setFiltroNivel(e.target.value)}>
            <option value="todos">Todos os níveis</option>
            <option value="Crítico">Crítico</option>
            <option value="Atenção">Atenção</option>
          </select>
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="todos">Todo o período</option>
          </select>
        </div>
      </div>

      <div className="historico-table-container">
        <table className="historico-table">
          <thead>
            <tr>
              <th>DATA</th>
              <th>EVENTO</th>
              <th>ORIGEM</th>
              <th>NÍVEL</th>
              <th>DETALHE</th>
            </tr>
          </thead>
          <tbody>
            {visiveis.map((e) => (
              <tr key={e.id}>
                <td>
                  {e.dataHora.toLocaleDateString('pt-BR')}{' '}
                  {e.dataHora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </td>
                <td>{e.alerta}</td>
                <td>{e.origem}</td>
                <td>
                  <span className={`nivel-badge nivel-${e.nivel.toLowerCase()}`}>{e.nivel}</span>
                </td>
                <td>{e.descricao}</td>
              </tr>
            ))}
            {visiveis.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: 24 }}>
                  Nenhum evento encontrado
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {filtrados.length > LIMITE_LINHAS && (
          <p style={{ padding: 16, color: 'var(--text-muted)', fontSize: 13 }}>
            Mostrando os {LIMITE_LINHAS} mais recentes de{' '}
            {filtrados.length.toLocaleString('pt-BR')} eventos.
          </p>
        )}
      </div>
    </div>
  );
}

export default Historico;
