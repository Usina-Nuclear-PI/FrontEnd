import { useState, useEffect, useMemo } from 'react';
import { Search } from 'lucide-react';
import api from '../services/api';
import { PARAMETROS, fmt, nivelDe, nomeCircuito, referenciaTempo, tempo } from '../utils/regras';
import './Historico.css';

const DIA = 24 * 60 * 60 * 1000;
const LIMITE_LINHAS = 50;

function Historico() {
  const [monitoramentos, setMonitoramentos] = useState([]);
  const [circuitos, setCircuitos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [periodo, setPeriodo] = useState('30');
  const [filtroNivel, setFiltroNivel] = useState('todos');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [monitoramentosData, circuitosData] = await Promise.all([
          api.getMonitoramento(),
          api.getCircuitos(),
        ]);
        setMonitoramentos(monitoramentosData);
        setCircuitos(circuitosData);
      } catch (err) {
        console.error('Erro ao carregar dados:', err);
        setErro('Não foi possível carregar o histórico da API.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Eventos reais: toda leitura fora da faixa normal. Nada inventado.
  const historico = useMemo(() => {
    const eventos = [];
    monitoramentos.forEach((m) => {
      PARAMETROS.forEach((p) => {
        const nivel = nivelDe(m[p.campo], p);
        if (nivel > 0) {
          eventos.push({
            id: `${p.chave}-${m.id}`,
            data: new Date(m.dataHora),
            evento: nivel === 2 ? p.tituloCritico : p.tituloAtencao,
            origem: nomeCircuito(circuitos, m.idCircuito),
            nivel: nivel === 2 ? 'Crítico' : 'Atenção',
            valor: `${fmt(m[p.campo], p.decimais)} ${p.unidade}`,
          });
        }
      });
    });
    return eventos.sort((a, b) => b.data - a.data);
  }, [monitoramentos, circuitos]);

  // Período contado a partir da leitura mais recente (funciona também com dados de teste antigos)
  const noPeriodo = useMemo(() => {
    if (periodo === 'todos') return historico;
    const limite = referenciaTempo(monitoramentos) - Number(periodo) * DIA;
    return historico.filter((h) => tempo(h.data) >= limite);
  }, [historico, monitoramentos, periodo]);

  const stats = useMemo(() => {
    const criticos = noPeriodo.filter((h) => h.nivel === 'Crítico').length;
    return {
      total: noPeriodo.length,
      criticos,
      atencao: noPeriodo.length - criticos,
      circuitos: new Set(noPeriodo.map((h) => h.origem)).size,
    };
  }, [noPeriodo]);

  const pct = (parte) => (stats.total > 0 ? ((parte / stats.total) * 100).toFixed(1) : '0.0');

  const busca = searchTerm.toLowerCase();
  const filtrados = noPeriodo.filter((h) =>
    (filtroNivel === 'todos' || h.nivel === filtroNivel) &&
    (h.evento.toLowerCase().includes(busca) || h.origem.toLowerCase().includes(busca))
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
          <p className="page-description">Leituras fora da faixa normal registradas no período.</p>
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
            placeholder="Filtrar por evento ou circuito"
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
              <th>VALOR</th>
            </tr>
          </thead>
          <tbody>
            {visiveis.map((h) => (
              <tr key={h.id}>
                <td>{h.data.toLocaleDateString('pt-BR')} {h.data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</td>
                <td>{h.evento}</td>
                <td>{h.origem}</td>
                <td>
                  <span className={`nivel-badge nivel-${h.nivel.toLowerCase()}`}>{h.nivel}</span>
                </td>
                <td>{h.valor}</td>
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
            Mostrando os {LIMITE_LINHAS} mais recentes de {filtrados.length.toLocaleString('pt-BR')} eventos.
          </p>
        )}
      </div>
    </div>
  );
}

export default Historico;
