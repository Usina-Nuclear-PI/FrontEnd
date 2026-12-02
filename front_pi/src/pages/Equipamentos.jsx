import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import api from '../services/api';
import { TIPOS_SENSOR, estaOnline, referenciaTempo, ultimaPorCircuito } from '../utils/regras';
import './Equipamentos.css';

function Equipamentos() {
  const [circuitos, setCircuitos] = useState([]);
  const [monitoramentos, setMonitoramentos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [mostrarModal, setMostrarModal] = useState(false);
  // A API não tem cadastro de equipamento: os criados aqui ficam só nesta tela (demonstração)
  const [extras, setExtras] = useState([]);
  const [novoEquipamento, setNovoEquipamento] = useState({
    nome: '',
    tipo: 'Reator',
    localizacao: '',
  });
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [circuitosData, monitoramentosData] = await Promise.all([
          api.getCircuitos(),
          api.getMonitoramento(),
        ]);
        setCircuitos(circuitosData);
        setMonitoramentos(monitoramentosData);
      } catch (err) {
        console.error('Erro ao carregar dados:', err);
        setErro('Não foi possível carregar os equipamentos da API.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const equipamentosApi = useMemo(() => {
    const ultimas = ultimaPorCircuito(monitoramentos);
    const referencia = referenciaTempo(monitoramentos);
    const sensoresTotal = TIPOS_SENSOR.length;

    return circuitos.map((circuito) => {
      const latest = ultimas.get(circuito.id);
      const ativo = estaOnline(latest, referencia);

      // Sensor online = circuito com leitura recente e valor presente naquele campo
      const sensoresOnline = ativo
        ? TIPOS_SENSOR.filter((t) => latest[t.campo] !== null && latest[t.campo] !== undefined).length
        : 0;
      const disponibilidade = (sensoresOnline / sensoresTotal) * 100; // sempre entre 0 e 100

      let status = 'Operando';
      let statusClass = 'status-operating';
      if (!ativo) {
        status = 'Manutenção';
        statusClass = 'status-maintenance';
      } else if (disponibilidade < 100) {
        status = 'Atenção';
        statusClass = 'status-warning';
      }

      return {
        id: circuito.id,
        nome: circuito.nome,
        tipo: circuito.nome.includes('Reator') ? 'Reator' :
              circuito.nome.includes('Bomba') ? 'Bomba' :
              circuito.nome.includes('Fluxo') ? 'Sistema de fluxo' : 'Equipamento',
        localizacao: 'Unidade de geração • Área principal',
        status,
        statusClass,
        sensoresOnline,
        disponibilidade: disponibilidade.toFixed(1),
      };
    });
  }, [circuitos, monitoramentos]);

  const equipamentos = [...equipamentosApi, ...extras];

  const handleCadastrarEquipamento = (e) => {
    e.preventDefault();
    setExtras((atual) => [
      ...atual,
      {
        id: `novo-${atual.length + 1}`,
        nome: novoEquipamento.nome,
        tipo: novoEquipamento.tipo,
        localizacao: novoEquipamento.localizacao,
        status: 'Sem dados',
        statusClass: 'status-warning',
        sensoresOnline: 0,
        disponibilidade: '0.0',
      },
    ]);
    setMostrarModal(false);
    setNovoEquipamento({ nome: '', tipo: 'Reator', localizacao: '' });
  };

  if (loading) {
    return (
      <div className="equipamentos-page">
        <div className="loading-container">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="equipamentos-page">
      <div className="page-header">
        <div className="header-content">
          <div className="header-label">INFRAESTRUTURA</div>
          <h1 className="page-title">Equipamentos</h1>
          <p className="page-description">Equipamentos monitorados e seus respectivos sensores.</p>
        </div>
        <button className="btn-add" onClick={() => setMostrarModal(true)}>
          <Plus size={18} />
          Cadastrar equipamento
        </button>
      </div>

      {erro && <div className="login-erro" style={{ marginBottom: 16 }}>{erro}</div>}

      <div className="equipamentos-grid">
        {equipamentos.map((equip) => (
          <div key={equip.id} className="equipamento-card">
            <div className="equip-header">
              <div className="equip-icon">
                <span>⚙️</span>
              </div>
              <span className={`equip-status ${equip.statusClass}`}>{equip.status}</span>
            </div>

            <h3 className="equip-name">{equip.nome}</h3>
            <p className="equip-type">{equip.tipo} • {equip.localizacao}</p>

            <div className="equip-stats">
              <div className="equip-stat">
                <div className="stat-label">Sensores</div>
                <div className="stat-value">{equip.sensoresOnline} de {TIPOS_SENSOR.length} online</div>
              </div>
              <div className="equip-stat">
                <div className="stat-label">Disponibilidade</div>
                <div className="stat-value">{equip.disponibilidade}%</div>
              </div>
            </div>

            <button onClick={() => navigate('/sensores')} className="equip-link">
              Ver sensores →
            </button>
          </div>
        ))}
      </div>

      {/* Modal Cadastrar Equipamento */}
      {mostrarModal && (
        <div className="modal-overlay" onClick={() => setMostrarModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Cadastrar Novo Equipamento</h2>
              <button className="modal-close" onClick={() => setMostrarModal(false)} aria-label="Fechar">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleCadastrarEquipamento} className="modal-body">
              <div className="form-group">
                <label htmlFor="equip-nome">Nome do Equipamento</label>
                <input
                  id="equip-nome"
                  type="text"
                  value={novoEquipamento.nome}
                  onChange={(e) => setNovoEquipamento({ ...novoEquipamento, nome: e.target.value })}
                  placeholder="Ex: Reator Principal 01"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="equip-tipo">Tipo</label>
                <select
                  id="equip-tipo"
                  value={novoEquipamento.tipo}
                  onChange={(e) => setNovoEquipamento({ ...novoEquipamento, tipo: e.target.value })}
                >
                  <option value="Reator">Reator</option>
                  <option value="Bomba">Bomba</option>
                  <option value="Sistema de fluxo">Sistema de fluxo</option>
                  <option value="Turbina">Turbina</option>
                  <option value="Gerador">Gerador</option>
                  <option value="Sistema de refrigeração">Sistema de refrigeração</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="equip-local">Localização</label>
                <input
                  id="equip-local"
                  type="text"
                  value={novoEquipamento.localizacao}
                  onChange={(e) => setNovoEquipamento({ ...novoEquipamento, localizacao: e.target.value })}
                  placeholder="Ex: Unidade de geração • Área A"
                  required
                />
              </div>

              <button type="submit" className="btn-submit-equip">
                <Plus size={18} />
                Cadastrar Equipamento
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Equipamentos;
