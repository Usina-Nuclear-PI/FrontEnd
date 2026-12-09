import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, X } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import api from '../services/api';
import { TIPOS_SENSOR, estaOnline, fmt, maisRecentesPrimeiro, referenciaTempo } from '../utils/regras';
import './Sensores.css';

function Sensores() {
  const [monitoramentos, setMonitoramentos] = useState([]);
  const [circuitos, setCircuitos] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('todos');
  const [filterType, setFilterType] = useState('todos');
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [mostrarModal, setMostrarModal] = useState(false);
  // A API não tem endpoint de sensores: os cadastrados aqui ficam só nesta tela (demonstração)
  const [sensoresManuais, setSensoresManuais] = useState([]);
  const [novoSensor, setNovoSensor] = useState({
    nome: '',
    tipo: 'Temperatura',
    localizacao: '',
  });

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
        setErro('Não foi possível carregar os sensores da API.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Cada circuito tem 1 sensor de cada tipo (temperatura, pressão, vibração, fluxo, radiação).
  // Antes o tipo era sempre "Fluxo" por causa de vários `if` seguidos que se sobrescreviam.
  const sensoresApi = useMemo(() => {
    const referencia = referenciaTempo(monitoramentos);
    const lista = [];

    circuitos.forEach((circuito) => {
      const leituras = maisRecentesPrimeiro(monitoramentos.filter((m) => m.idCircuito === circuito.id));
      if (leituras.length === 0) return;

      const latest = leituras[0];
      const ultimas10 = leituras.slice(0, 10).reverse();
      const status = estaOnline(latest, referencia) ? 'online' : 'offline';

      TIPOS_SENSOR.forEach((t) => {
        const valor = Number(latest[t.campo]);
        const foraDoLimite = t.modo === 'max' ? valor > t.limite : valor < t.limite;
        lista.push({
          id: `${t.prefixo}-${String(circuito.id).padStart(3, '0')}`,
          tipo: t.tipo,
          valor: fmt(valor, t.campo === 'radiacaoMsvH' ? 3 : 1),
          unidade: t.unidade,
          status,
          limite: `${t.modo === 'max' ? 'Máx.' : 'Mín.'}: ${t.limite} ${t.unidade}`,
          foraDoLimite: Number.isFinite(valor) && foraDoLimite,
          chartData: ultimas10.map((m) => ({ value: Number(m[t.campo]) || 0 })),
          localizacao: circuito.nome,
        });
      });
    });

    return lista;
  }, [monitoramentos, circuitos]);

  const sensors = [...sensoresApi, ...sensoresManuais];
  const busca = searchTerm.toLowerCase();

  const filteredSensors = sensors.filter((sensor) => {
    const matchesSearch =
      sensor.id.toLowerCase().includes(busca) ||
      sensor.localizacao.toLowerCase().includes(busca) ||
      sensor.tipo.toLowerCase().includes(busca);
    const matchesStatus = filterStatus === 'todos' || sensor.status === filterStatus;
    const matchesType = filterType === 'todos' || sensor.tipo === filterType;
    return matchesSearch && matchesStatus && matchesType;
  });

  const handleAdicionarSensor = (e) => {
    e.preventDefault();
    const tipoInfo = TIPOS_SENSOR.find((t) => t.tipo === novoSensor.tipo);
    setSensoresManuais((atual) => [
      ...atual,
      {
        id: `${tipoInfo.prefixo}-N${String(atual.length + 1).padStart(2, '0')}`,
        tipo: tipoInfo.tipo,
        valor: '--',
        unidade: tipoInfo.unidade,
        status: 'offline', // ainda sem leituras
        limite: `${tipoInfo.modo === 'max' ? 'Máx.' : 'Mín.'}: ${tipoInfo.limite} ${tipoInfo.unidade}`,
        foraDoLimite: false,
        chartData: [],
        localizacao: novoSensor.localizacao || novoSensor.nome,
      },
    ]);
    setMostrarModal(false);
    setNovoSensor({ nome: '', tipo: 'Temperatura', localizacao: '' });
  };

  if (loading) {
    return (
      <div className="sensores-page">
        <div className="loading-container">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="sensores-page">
      <div className="page-header">
        <div className="header-content">
          <div className="header-label">INFRAESTRUTURA</div>
          <h1 className="page-title">Sensores</h1>
          <p className="page-description">Consulta dos sensores e seus dados operacionais.</p>
        </div>
        <button className="btn-add-sensor" onClick={() => setMostrarModal(true)}>
          <Plus size={18} />
          Adicionar sensor
        </button>
      </div>

      {erro && <div className="login-erro" style={{ marginBottom: 16 }}>{erro}</div>}

      {/* Filtros */}
      <div className="filters-section">
        <div className="search-box">
          <Search size={20} />
          <input
            type="text"
            placeholder="Buscar por ID, tipo ou circuito"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="filters-group">
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="todos">Todos os status</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
          </select>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="todos">Todos os tipos</option>
            {TIPOS_SENSOR.map((t) => (
              <option key={t.tipo} value={t.tipo}>{t.tipo}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid de sensores */}
      <div className="sensors-grid">
        {filteredSensors.map((sensor) => (
          <div key={sensor.id} className="sensor-card">
            <div className="sensor-header">
              <div className="sensor-info">
                <div className={`sensor-status sensor-status-${sensor.status}`}>
                  <span className="status-dot"></span>
                  {sensor.status.toUpperCase()}
                </div>
                <h3 className="sensor-id">{sensor.id}</h3>
              </div>
            </div>

            <div className="sensor-body">
              <div className="sensor-type">{sensor.tipo} • {sensor.localizacao}</div>

              <div className="sensor-value-section">
                <div
                  className="sensor-value"
                  style={sensor.foraDoLimite ? { color: 'var(--accent-red)' } : undefined}
                >
                  {sensor.valor}
                  <span className="sensor-unit">{sensor.unidade}</span>
                </div>
                <div className="sensor-limit">
                  {sensor.foraDoLimite ? '⚠ Fora do limite — ' : ''}{sensor.limite}
                </div>
              </div>

              <div className="sensor-chart">
                <ResponsiveContainer width="100%" height={60}>
                  <LineChart data={sensor.chartData}>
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

            <div className="sensor-footer">
              <Link to="/graficos-historicos" className="sensor-link">
                Ver dados →
              </Link>
            </div>
          </div>
        ))}
      </div>

      {filteredSensors.length === 0 && (
        <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
          Nenhum sensor encontrado
        </p>
      )}

      {/* Modal Adicionar Sensor */}
      {mostrarModal && (
        <div className="modal-overlay" onClick={() => setMostrarModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Adicionar Novo Sensor</h2>
              <button className="modal-close" onClick={() => setMostrarModal(false)} aria-label="Fechar">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleAdicionarSensor} className="modal-body">
              <div className="form-group">
                <label htmlFor="sensor-nome">Nome do Sensor</label>
                <input
                  id="sensor-nome"
                  type="text"
                  value={novoSensor.nome}
                  onChange={(e) => setNovoSensor({ ...novoSensor, nome: e.target.value })}
                  placeholder="Ex: Sensor Primário Reator 1"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="sensor-tipo">Tipo de Sensor</label>
                <select
                  id="sensor-tipo"
                  value={novoSensor.tipo}
                  onChange={(e) => setNovoSensor({ ...novoSensor, tipo: e.target.value })}
                >
                  {TIPOS_SENSOR.map((t) => (
                    <option key={t.tipo} value={t.tipo}>{t.tipo}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="sensor-local">Localização</label>
                <input
                  id="sensor-local"
                  type="text"
                  value={novoSensor.localizacao}
                  onChange={(e) => setNovoSensor({ ...novoSensor, localizacao: e.target.value })}
                  placeholder="Ex: Reator 02, Bomba Primária"
                  required
                />
              </div>

              <button type="submit" className="btn-submit-sensor">
                <Plus size={18} />
                Adicionar Sensor
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Sensores;
