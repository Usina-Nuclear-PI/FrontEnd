import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, RefreshCw } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../services/api';
import { carregarConfig } from '../utils/storage';
import {
  PARAMETROS,
  estaOnline,
  fmt,
  maisAntigosPrimeiro,
  maisRecentesPrimeiro,
  nivelDe,
  nomeCircuito,
  normalizar,
  referenciaTempo,
  tempo,
  ultimaPorCircuito,
} from '../utils/regras';
import './Dashboard.css';

// Relógio isolado: só ele re-renderiza a cada segundo (antes o dashboard inteiro recarregava)
function Relogio() {
  const [agora, setAgora] = useState(() => new Date().toLocaleString('pt-BR'));

  useEffect(() => {
    const id = setInterval(() => setAgora(new Date().toLocaleString('pt-BR')), 1000);
    return () => clearInterval(id);
  }, []);

  return <div className="current-time">{agora}</div>;
}

function Dashboard() {
  const [monitoramentos, setMonitoramentos] = useState([]);
  const [circuitos, setCircuitos] = useState([]);
  const [statusList, setStatusList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [circuitoGrafico, setCircuitoGrafico] = useState('');

  // Widgets visíveis e intervalo de atualização vêm da tela Configurações
  const config = useMemo(() => carregarConfig(), []);

  // silencioso = atualização automática (não troca a tela por "Carregando...")
  const fetchData = useCallback(async (silencioso = false) => {
    try {
      if (!silencioso) setLoading(true);
      setError(null);
      const [monitoramentosData, circuitosData, statusData] = await Promise.all([
        api.getMonitoramento(),
        api.getCircuitos(),
        api.getStatus(),
      ]);
      setMonitoramentos(monitoramentosData);
      setCircuitos(circuitosData);
      setStatusList(statusData);
    } catch (err) {
      console.error(err);
      if (!silencioso) setError('Erro ao carregar dados da API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Primeira carga adiada (setTimeout) para não chamar setState
    // sincronamente dentro do efeito (evita render em cascata)
    const primeiraCarga = setTimeout(() => fetchData(), 0);
    const id = setInterval(() => fetchData(true), config.intervaloSegundos * 1000);
    return () => {
      clearTimeout(primeiraCarga);
      clearInterval(id);
    };
  }, [fetchData, config.intervaloSegundos]);

  const ultimas = useMemo(() => ultimaPorCircuito(monitoramentos), [monitoramentos]);
  const referencia = useMemo(() => referenciaTempo(monitoramentos), [monitoramentos]);

  const latestReading = useMemo(() => {
    if (monitoramentos.length === 0) return null;
    return monitoramentos.reduce((a, b) => (tempo(b.dataHora) > tempo(a.dataHora) ? b : a));
  }, [monitoramentos]);

  // Alertas ATIVOS = situação atual (última leitura de cada circuito)
  const alertas = useMemo(() => {
    let criticos = 0;
    let atencao = 0;
    ultimas.forEach((m) => {
      PARAMETROS.forEach((p) => {
        const nivel = nivelDe(m[p.campo], p);
        if (nivel === 2) criticos++;
        else if (nivel === 1) atencao++;
      });
    });
    return { total: criticos + atencao, criticos, atencao };
  }, [ultimas]);

  const recentAlerts = useMemo(() => {
    const lista = [];
    maisRecentesPrimeiro(monitoramentos).slice(0, 100).forEach((m) => {
      const sensor = nomeCircuito(circuitos, m.idCircuito);
      const time = new Date(m.dataHora).toLocaleString('pt-BR', {
        day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
      });
      PARAMETROS.forEach((p) => {
        const nivel = nivelDe(m[p.campo], p);
        if (nivel > 0) {
          lista.push({
            id: `${p.chave}-${m.id}`,
            title: nivel === 2 ? p.tituloCritico : p.tituloAtencao,
            sensor,
            time,
            level: nivel === 2 ? 'critical' : 'warning',
          });
        }
      });
    });
    return lista.slice(0, 4);
  }, [monitoramentos, circuitos]);

  // Gráfico: um circuito por vez (misturar circuitos gerava uma linha em zigue-zague)
  const idGrafico = circuitoGrafico || String(circuitos[0]?.id ?? '');
  const powerData = useMemo(() => {
    return maisAntigosPrimeiro(monitoramentos.filter((m) => String(m.idCircuito) === idGrafico))
      .slice(-50)
      .map((m) => ({
        time: new Date(m.dataHora).toLocaleString('pt-BR', {
          day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
        }),
        value: Number(m.potenciaMw) || 0,
      }));
  }, [monitoramentos, idGrafico]);

  const getStatusPlanta = () => {
    if (!latestReading) return { status: 'AGUARDANDO DADOS', className: 'status-warning' };

    const status = statusList.find((s) => s.id === latestReading.idStatus);
    const descricao = normalizar(status?.descricao);
    if (descricao.includes('normal')) return { status: 'NORMAL', className: 'status-normal' };
    if (descricao.includes('alerta') || descricao.includes('atencao')) {
      return { status: 'ATENÇÃO', className: 'status-warning' };
    }
    if (descricao.includes('critico')) return { status: 'CRÍTICO', className: 'status-critical' };
    return { status: status?.descricao || 'DESCONHECIDO', className: 'status-info' };
  };

  if (loading) {
    return (
      <div className="dashboard">
        <div className="loading-container">
          <RefreshCw className="loading-icon" size={48} />
          <p>Carregando dados...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard">
        <div className="error-container">
          <p className="error-message">{error}</p>
          <button onClick={() => fetchData()} className="btn-retry">Tentar novamente</button>
        </div>
      </div>
    );
  }

  const statusPlanta = getStatusPlanta();
  const online = [...ultimas.values()].filter((m) => estaOnline(m, referencia)).length;
  const totalCircuitos = circuitos.length;
  const disponibilidade = totalCircuitos > 0 ? ((online / totalCircuitos) * 100).toFixed(1) : '0.0';
  const offline = Math.max(totalCircuitos - online, 0);
  const statusBadgeClass = `status-badge-${statusPlanta.className.replace('status-', '')}`;

  return (
    <div className="dashboard">
      <div className="page-header">
        <div className="header-content">
          <div className="header-label">VISÃO GERAL</div>
          <h1 className="page-title">Dashboard principal</h1>
          <p className="page-description">Acompanhamento operacional da unidade em tempo real.</p>
        </div>
        <div className="header-status">
          <div className="live-indicator">
            <span className="live-dot"></span>
            ATUALIZA A CADA {config.intervaloSegundos}s
          </div>
          <Relogio />
          <button onClick={() => fetchData()} className="btn-refresh" title="Atualizar dados" aria-label="Atualizar dados">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* Status Cards */}
      <div className="status-grid">
        <div className="status-card">
          <div className="status-label">STATUS DA PLANTA</div>
          <div className={`status-value ${statusPlanta.className}`}>{statusPlanta.status}</div>
          <div className="status-info">
            {monitoramentos.length > 0 ? 'Sistema operacional' : 'Aguardando dados'}
          </div>
        </div>

        {config.alertasAtivos && (
          <div className="status-card">
            <div className="status-label">ALERTAS ATIVOS</div>
            <div className="status-value">{String(alertas.total).padStart(2, '0')}</div>
            <div className="status-info">
              {alertas.criticos} crítico{alertas.criticos !== 1 ? 's' : ''} • {alertas.atencao} atenção
            </div>
          </div>
        )}

        {config.sensoresOnline && (
          <div className="status-card">
            <div className="status-label">CIRCUITOS ONLINE</div>
            <div className="status-value">
              {online} <span className="status-total">/ {totalCircuitos}</span>
            </div>
            <div className="status-info">{disponibilidade}% de disponibilidade</div>
          </div>
        )}

        {config.indicadoresManutencao && (
          <div className="status-card">
            <div className="status-label">EQUIPAMENTOS</div>
            <div className="status-value">
              {online} <span className="status-total">/ {totalCircuitos}</span>
            </div>
            <div className="status-info">
              {offline > 0 ? `${offline} sem leitura recente` : 'Todos operacionais'}
            </div>
          </div>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="content-grid">
        {config.estadoReator && (
          <div className="card reactor-card">
            <div className="card-header">
              <div>
                <div className="card-label">ESTADO OPERACIONAL</div>
                <h3 className="card-title">Estado do reator</h3>
              </div>
              <span className={`status-badge ${statusBadgeClass}`}>
                {statusPlanta.status}
              </span>
            </div>
            <div className="reactor-visual">
              <svg viewBox="0 0 200 200" className="reactor-gauge" role="img" aria-label="Eficiência do reator">
                <circle cx="100" cy="100" r="82" fill="none" stroke="var(--border-color)" strokeWidth="2" />
                <circle cx="100" cy="100" r="72" fill="none" stroke="var(--accent-cyan)" strokeWidth="1" opacity="0.3" />
                <circle cx="100" cy="100" r="62" fill="none" stroke="var(--accent-cyan)" strokeWidth="1" opacity="0.2" />
                {/* Círculo interno grande o suficiente para conter os três textos */}
                <circle cx="100" cy="100" r="56" fill="var(--bg-card)" stroke="var(--accent-cyan)" strokeWidth="2" />
                <text x="100" y="82" textAnchor="middle" fill="var(--text-primary)" fontSize="11" fontWeight="600" letterSpacing="1">EFICIÊNCIA</text>
                <text x="100" y="112" textAnchor="middle" fill="var(--accent-cyan)" fontSize="26" fontWeight="700">
                  {latestReading ? `${fmt(latestReading.eficienciaTermicaPct)}%` : '--'}
                </text>
                <text x="100" y="132" textAnchor="middle" fill="var(--text-secondary)" fontSize="10">
                  {statusPlanta.status === 'NORMAL' ? 'Operação estável' : 'Monitorando'}
                </text>
              </svg>
            </div>
            <div className="reactor-metrics">
              <div className="reactor-metric">
                <div className="metric-label">Potência térmica</div>
                <div className="metric-value">
                  {latestReading ? `${fmt(latestReading.potenciaMw)} MW` : '--'}
                </div>
              </div>
              <div className="reactor-metric">
                <div className="metric-label">Temperatura</div>
                <div className="metric-value">
                  {latestReading ? `${fmt(latestReading.temperaturaC)} °C` : '--'}
                </div>
              </div>
              <div className="reactor-metric">
                <div className="metric-label">Pressão</div>
                <div className="metric-value">
                  {latestReading ? `${fmt(latestReading.pressaoBar)} bar` : '--'}
                </div>
              </div>
            </div>
          </div>
        )}

        {config.alertasAtivos && (
          <div className="card alerts-card">
            <div className="card-header">
              <div>
                <div className="card-label">ALERTAS</div>
                <h3 className="card-title">Últimos eventos</h3>
              </div>
              <Link to="/alertas" className="card-link">Ver todos →</Link>
            </div>
            <div className="alerts-list">
              {recentAlerts.length > 0 ? (
                recentAlerts.map((alert) => (
                  <div key={alert.id} className="alert-item">
                    <div className={`alert-indicator alert-${alert.level}`}></div>
                    <div className="alert-content">
                      <div className="alert-title">{alert.title}</div>
                      <div className="alert-meta">{alert.sensor} • {alert.time}</div>
                    </div>
                    <span className={`alert-badge badge-${alert.level}`}>
                      {alert.level === 'critical' ? 'CRÍTICO' : 'ATENÇÃO'}
                    </span>
                  </div>
                ))
              ) : (
                <div className="no-alerts">
                  <p>Nenhum alerta recente</p>
                  <p className="no-alerts-sub">Sistema operando normalmente</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Power Chart */}
      {config.graficoPotencia && (
        <div className="card chart-card">
          <div className="card-header">
            <div>
              <div className="card-label">GRÁFICO PRINCIPAL</div>
              <h3 className="card-title">Potência térmica — últimos 50 registros</h3>
            </div>
            <div className="chart-badge">
              <TrendingUp size={16} />
              {latestReading ? `${fmt(latestReading.potenciaMw)} MW` : '-- MW'}
            </div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <select
              value={idGrafico}
              onChange={(e) => setCircuitoGrafico(e.target.value)}
              aria-label="Circuito do gráfico"
              style={{
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: 6,
                padding: '8px 12px',
              }}
            >
              {circuitos.map((c) => (
                <option key={c.id} value={String(c.id)}>{c.nome}</option>
              ))}
            </select>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={powerData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="time" stroke="var(--text-muted)" style={{ fontSize: '12px' }} />
                <YAxis stroke="var(--text-muted)" style={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                  }}
                  formatter={(value) => [`${Number(value).toFixed(2)} MW`, 'Potência']}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="var(--accent-cyan)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Bottom Grid */}
      <div className="bottom-grid">
        {config.sensoresOnline && (
          <div className="card availability-card">
            <div className="card-header">
              <div>
                <div className="card-label">INDICADORES</div>
                <h3 className="card-title">Disponibilidade</h3>
              </div>
            </div>
            <div className="availability-visual">
              <svg viewBox="0 0 160 160" className="availability-circle">
                <circle cx="80" cy="80" r="60" fill="none" stroke="var(--border-color)" strokeWidth="8" />
                <circle
                  cx="80"
                  cy="80"
                  r="60"
                  fill="none"
                  stroke="var(--accent-green)"
                  strokeWidth="8"
                  strokeDasharray="377"
                  strokeDashoffset={377 - (377 * parseFloat(disponibilidade)) / 100}
                  strokeLinecap="round"
                  transform="rotate(-90 80 80)"
                />
                <text x="80" y="75" textAnchor="middle" fill="var(--accent-green)" fontSize="32" fontWeight="700">
                  {disponibilidade}%
                </text>
                <text x="80" y="95" textAnchor="middle" fill="var(--text-secondary)" fontSize="11">de disponibilidade</text>
              </svg>
              <div className="availability-stats">
                <div className="availability-stat">
                  <span className="stat-dot stat-online"></span>
                  <span className="stat-text">Online: <strong>{online}</strong></span>
                </div>
                <div className="availability-stat">
                  <span className="stat-dot stat-offline"></span>
                  <span className="stat-text">Offline: <strong>{offline}</strong></span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="card dashboard-info-card">
          <div className="card-header">
            <div>
              <div className="card-label">MONITORAMENTO</div>
              <h3 className="card-title">Resumo do sistema</h3>
            </div>
          </div>
          <div className="info-grid">
            <div className="info-item">
              <div className="info-label">Total de registros</div>
              <div className="info-value">{monitoramentos.length.toLocaleString('pt-BR')}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Circuitos</div>
              <div className="info-value">{circuitos.length}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Última atualização</div>
              <div className="info-value">
                {latestReading ? new Date(latestReading.dataHora).toLocaleString('pt-BR') : '--'}
              </div>
            </div>
            <div className="info-item">
              <div className="info-label">Status operacional</div>
              <div className="info-value">{statusPlanta.status}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
