import { useState, useEffect, useMemo } from 'react';
import { Download, Calendar, TrendingUp, Cpu } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../services/api';
import { baixarCsv } from '../utils/csv';
import { fmt, maisAntigosPrimeiro } from '../utils/regras';
import './GraficosHistoricos.css';

const CONFIGS = {
  temperatura: { label: 'Temperatura do reator', code: 'TMP-204', unit: '°C', color: '#e30613' },
  pressao: { label: 'Pressão do reator', code: 'PRS-082', unit: 'bar', color: '#ffffff' },
  vazao: { label: 'Vazão do circuito', code: 'FLW-031', unit: 'm³/h', color: '#10b981' },
  potencia: { label: 'Potência térmica', code: 'PWR-001', unit: 'MW', color: '#f59e0b' },
  radiacao: { label: 'Radiação', code: 'RAD-015', unit: 'mSv/h', color: '#9ca3af' },
  vibracao: { label: 'Vibração', code: 'VIB-092', unit: 'mm/s', color: '#ff7a7a' },
};

function GraficosHistoricos() {
  const [monitoramentos, setMonitoramentos] = useState([]);
  const [circuitos, setCircuitos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');

  // Filtros aplicados (só mudam ao clicar em "Aplicar Filtros")
  const [selectedSensor, setSelectedSensor] = useState('temperatura');
  const [timePeriod, setTimePeriod] = useState('100');
  const [circuito, setCircuito] = useState('todos');
  // Filtros em edição
  const [tempSelectedSensor, setTempSelectedSensor] = useState('temperatura');
  const [tempTimePeriod, setTempTimePeriod] = useState('100');
  const [tempCircuito, setTempCircuito] = useState('todos');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dados, circuitosData] = await Promise.all([api.getMonitoramento(), api.getCircuitos()]);
        setMonitoramentos(dados);
        setCircuitos(circuitosData);
      } catch (err) {
        console.error('Erro ao carregar dados:', err);
        setErro('Não foi possível carregar os dados da API.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const aplicarFiltros = () => {
    setSelectedSensor(tempSelectedSensor);
    setTimePeriod(tempTimePeriod);
    setCircuito(tempCircuito);
  };

  const pendente =
    tempSelectedSensor !== selectedSensor || tempTimePeriod !== timePeriod || tempCircuito !== circuito;

  // Séries de UM circuito (ou todos), ordenadas por data, sem alterar o state
  const chartData = useMemo(() => {
    const doCircuito = circuito === 'todos'
      ? monitoramentos
      : monitoramentos.filter((m) => String(m.idCircuito) === circuito);

    return maisAntigosPrimeiro(doCircuito)
      .slice(-parseInt(timePeriod, 10))
      .map((m) => ({
        iso: m.dataHora,
        time: new Date(m.dataHora).toLocaleString('pt-BR', {
          day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
        }),
        temperatura: Number(m.temperaturaC) || 0,
        pressao: Number(m.pressaoBar) || 0,
        vazao: Number(m.vazaoM3H) || 0,
        potencia: Number(m.potenciaMw) || 0,
        radiacao: Number(m.radiacaoMsvH) || 0,
        vibracao: Number(m.vibracaoMmS) || 0,
      }));
  }, [monitoramentos, circuito, timePeriod]);

  const sensorConfig = CONFIGS[selectedSensor] || CONFIGS.temperatura;

  // Sem dados não existe média/máx/mín (antes aparecia NaN e -Infinity)
  const stats = useMemo(() => {
    const values = chartData.map((d) => d[selectedSensor]);
    if (values.length === 0) return { avg: '--', max: '--', min: '--' };
    const soma = values.reduce((a, b) => a + b, 0);
    return {
      avg: fmt(soma / values.length, 2),
      max: fmt(Math.max(...values), 2),
      min: fmt(Math.min(...values), 2),
    };
  }, [chartData, selectedSensor]);

  const exportarDados = () => {
    baixarCsv(
      `graficos_historicos_${new Date().toISOString().split('T')[0]}.csv`,
      ['Data/Hora', 'Temperatura (°C)', 'Pressão (bar)', 'Vazão (m³/h)', 'Potência (MW)', 'Radiação (mSv/h)', 'Vibração (mm/s)'],
      chartData.map((r) => [
        new Date(r.iso).toLocaleString('pt-BR'),
        r.temperatura, r.pressao, r.vazao, r.potencia, r.radiacao, r.vibracao,
      ])
    );
  };

  if (loading) {
    return (
      <div className="graficos-page">
        <div className="loading-container">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="graficos-page">
      <div className="page-header">
        <div className="header-content">
          <div className="header-label">ANÁLISE</div>
          <h1 className="page-title">Gráficos históricos</h1>
          <p className="page-description">Analise a evolução dos parâmetros operacionais por circuito.</p>
        </div>
        <button className="btn-export" onClick={exportarDados} disabled={chartData.length === 0}>
          <Download size={16} />
          Exportar CSV
        </button>
      </div>

      {erro && <div className="login-erro" style={{ marginBottom: 16 }}>{erro}</div>}

      <div className="filters-card">
        <div className="filter-group">
          <label htmlFor="graf-param">
            <TrendingUp size={16} />
            Parâmetro
          </label>
          <select id="graf-param" value={tempSelectedSensor} onChange={(e) => setTempSelectedSensor(e.target.value)}>
            <option value="temperatura">Temperatura (°C)</option>
            <option value="pressao">Pressão (bar)</option>
            <option value="vazao">Vazão (m³/h)</option>
            <option value="potencia">Potência térmica (MW)</option>
            <option value="radiacao">Radiação (mSv/h)</option>
            <option value="vibracao">Vibração (mm/s)</option>
          </select>
        </div>

        <div className="filter-group">
          <label htmlFor="graf-circuito">
            <Cpu size={16} />
            Circuito
          </label>
          <select id="graf-circuito" value={tempCircuito} onChange={(e) => setTempCircuito(e.target.value)}>
            <option value="todos">Todos (misturado)</option>
            {circuitos.map((c) => (
              <option key={c.id} value={String(c.id)}>{c.nome}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label htmlFor="graf-registros">
            <Calendar size={16} />
            Registros
          </label>
          <select id="graf-registros" value={tempTimePeriod} onChange={(e) => setTempTimePeriod(e.target.value)}>
            <option value="50">Últimos 50 registros</option>
            <option value="100">Últimos 100 registros</option>
            <option value="200">Últimos 200 registros</option>
            <option value="500">Últimos 500 registros</option>
            <option value="1000">Últimos 1000 registros</option>
          </select>
        </div>

        <button className="btn-apply-filters" onClick={aplicarFiltros}>
          {pendente ? 'Aplicar Filtros •' : 'Aplicar Filtros'}
        </button>
      </div>

      {/* Estatísticas */}
      <div className="stats-grid">
        <div className="stat-card-small">
          <div className="stat-label">MÉDIA</div>
          <div className="stat-value">{stats.avg} <span className="stat-unit">{sensorConfig.unit}</span></div>
        </div>
        <div className="stat-card-small">
          <div className="stat-label">MÁXIMO</div>
          <div className="stat-value">{stats.max} <span className="stat-unit">{sensorConfig.unit}</span></div>
        </div>
        <div className="stat-card-small">
          <div className="stat-label">MÍNIMO</div>
          <div className="stat-value">{stats.min} <span className="stat-unit">{sensorConfig.unit}</span></div>
        </div>
        <div className="stat-card-small">
          <div className="stat-label">REGISTROS</div>
          <div className="stat-value">{chartData.length}</div>
        </div>
      </div>

      <div className="card chart-card">
        <div className="card-header">
          <div>
            <div className="card-label">{sensorConfig.code}</div>
            <h3 className="card-title">{sensorConfig.label}</h3>
          </div>
          <div className="chart-legend">
            <span className="legend-dot" style={{ background: sensorConfig.color }}></span>
            {sensorConfig.label}
          </div>
        </div>
        <div className="chart-container">
          {chartData.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 48 }}>
              Sem registros para os filtros selecionados
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={450}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis
                  dataKey="time"
                  stroke="var(--text-muted)"
                  style={{ fontSize: '11px' }}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                  minTickGap={24}
                />
                <YAxis
                  stroke="var(--text-muted)"
                  style={{ fontSize: '12px' }}
                  label={{
                    value: sensorConfig.unit,
                    angle: -90,
                    position: 'insideLeft',
                    style: { fill: 'var(--text-muted)', fontSize: '12px' },
                  }}
                />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                  }}
                  formatter={(value) => [`${Number(value).toFixed(2)} ${sensorConfig.unit}`, sensorConfig.label]}
                />
                <Line
                  type="monotone"
                  dataKey={selectedSensor}
                  stroke={sensorConfig.color}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

export default GraficosHistoricos;
