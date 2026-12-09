import { useState } from 'react';
import { FileText, Download, Calendar, Users } from 'lucide-react';
import api from '../services/api';
import { gerarAlertas } from '../utils/alertas';
import { baixarCsv } from '../utils/csv';
import { lerJson } from '../utils/storage';
import { estaOnline, nomeCircuito, referenciaTempo, tempo, ultimaPorCircuito } from '../utils/regras';
import './Relatorios.css';

const DIA = 24 * 60 * 60 * 1000;
const PERIODOS = { '24horas': 1, '7dias': 7, '30dias': 30, '90dias': 90 };
const NOME_PERIODO = { '24horas': 'Últimas 24 horas', '7dias': 'Últimos 7 dias', '30dias': 'Últimos 30 dias', '90dias': 'Últimos 90 dias' };

const relatoriosDisponiveis = [
  {
    id: 1, tipo: 'operacional', rotulo: 'Operacional',
    titulo: 'Relatório de operação',
    descricao: 'Todas as leituras do período: temperatura, pressão, vazão, potência, radiação e vibração.',
    icone: '📄',
  },
  {
    id: 2, tipo: 'alertas', rotulo: 'Alertas',
    titulo: 'Alertas e ocorrências',
    descricao: 'Alertas detectados no período, com nível, origem e descrição.',
    icone: '🔧',
  },
  {
    id: 3, tipo: 'sensores', rotulo: 'Sensores',
    titulo: 'Disponibilidade por circuito',
    descricao: 'Quantidade de leituras, última leitura e status online/offline de cada circuito.',
    icone: '📡',
  },
];

// Monta o conteúdo (cabeçalho + linhas) usando dados reais da API
async function montarRelatorio(tipo, periodo) {
  const [monitoramentos, circuitos] = await Promise.all([api.getMonitoramento(), api.getCircuitos()]);

  // Período contado a partir da leitura mais recente (funciona também com dados de teste antigos)
  const referencia = referenciaTempo(monitoramentos);
  const limite = referencia - PERIODOS[periodo] * DIA;
  const noPeriodo = monitoramentos.filter((m) => tempo(m.dataHora) >= limite);

  if (tipo === 'operacional') {
    return {
      cabecalho: ['Data/Hora', 'Circuito', 'Temperatura (°C)', 'Pressão (bar)', 'Vazão (m³/h)', 'Potência (MW)', 'Radiação (mSv/h)', 'Vibração (mm/s)'],
      linhas: noPeriodo
        .sort((a, b) => tempo(a.dataHora) - tempo(b.dataHora))
        .map((m) => [
          new Date(m.dataHora).toLocaleString('pt-BR'), nomeCircuito(circuitos, m.idCircuito),
          m.temperaturaC, m.pressaoBar, m.vazaoM3H, m.potenciaMw, m.radiacaoMsvH, m.vibracaoMmS,
        ]),
    };
  }

  if (tipo === 'alertas') {
    return {
      cabecalho: ['Data/Hora', 'Nível', 'Alerta', 'Descrição', 'Origem'],
      linhas: gerarAlertas(noPeriodo, circuitos).map((a) => [
        a.dataHora.toLocaleString('pt-BR'), a.nivel, a.alerta, a.descricao, a.origem,
      ]),
    };
  }

  // sensores
  const ultimas = ultimaPorCircuito(noPeriodo);
  return {
    cabecalho: ['Circuito', 'Leituras no período', 'Última leitura', 'Status'],
    linhas: circuitos.map((c) => {
      const ultima = ultimas.get(c.id);
      return [
        c.nome,
        noPeriodo.filter((m) => m.idCircuito === c.id).length,
        ultima ? new Date(ultima.dataHora).toLocaleString('pt-BR') : '--',
        estaOnline(ultima, referencia) ? 'Online' : 'Offline',
      ];
    }),
  };
}

function Relatorios() {
  const [mostrarModal, setMostrarModal] = useState(false);
  const [relatorioSelecionado, setRelatorioSelecionado] = useState(null);
  const [novoRelatorio, setNovoRelatorio] = useState({ tipo: 'operacional', periodo: '7dias' });
  const [historico, setHistorico] = useState([]); // relatórios gerados nesta sessão
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');

  const gerar = async (tipo, periodo) => {
    setGerando(true);
    setErro('');
    try {
      const { cabecalho, linhas } = await montarRelatorio(tipo, periodo);
      const modelo = relatoriosDisponiveis.find((r) => r.tipo === tipo);
      const agora = new Date();
      const entrada = {
        id: Date.now(),
        relatorio: modelo.titulo,
        periodo: NOME_PERIODO[periodo],
        criadoPor: lerJson('usuario', null)?.nome || 'Usuário',
        data: agora.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
        status: linhas.length > 0 ? 'Disponível' : 'Sem dados',
        arquivo: `relatorio_${tipo}_${periodo}_${agora.toISOString().split('T')[0]}.csv`,
        cabecalho,
        linhas,
      };
      setHistorico((atual) => [entrada, ...atual]);
      baixarCsv(entrada.arquivo, cabecalho, linhas);
      setMostrarModal(false);
    } catch (err) {
      console.error(err);
      setErro('Não foi possível gerar o relatório. Verifique a conexão com a API.');
    } finally {
      setGerando(false);
    }
  };

  const abrirModal = (relatorio) => {
    setRelatorioSelecionado(relatorio);
    setErro('');
    setMostrarModal(true);
  };

  return (
    <div className="relatorios-page">
      <div className="page-header">
        <div className="header-content">
          <div className="header-label">ANÁLISE</div>
          <h1 className="page-title">Relatórios</h1>
          <p className="page-description">Gere relatórios (CSV) com os dados reais da API.</p>
        </div>
        <button className="btn-new-report" onClick={() => abrirModal(null)}>
          <FileText size={16} />
          Novo relatório
        </button>
      </div>

      <div className="reports-grid">
        {relatoriosDisponiveis.map((rel) => (
          <div key={rel.id} className="report-card">
            <div className="report-icon">{rel.icone}</div>
            <div className="report-type">{rel.rotulo}</div>
            <h3 className="report-title">{rel.titulo}</h3>
            <p className="report-description">{rel.descricao}</p>
            <div className="report-footer">
              <span className="report-update">CSV</span>
              <button className="btn-visualize" onClick={() => abrirModal(rel)}>
                Gerar →
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="card historic-card">
        <div className="card-header">
          <div>
            <div className="card-label">HISTÓRICO</div>
            <h3 className="card-title">Relatórios gerados nesta sessão</h3>
          </div>
        </div>
        <table className="historic-table">
          <thead>
            <tr>
              <th>RELATÓRIO</th>
              <th>PERÍODO</th>
              <th>CRIADO POR</th>
              <th>DATA</th>
              <th>STATUS</th>
              <th>AÇÕES</th>
            </tr>
          </thead>
          <tbody>
            {historico.map((rel) => (
              <tr key={rel.id}>
                <td>{rel.relatorio}</td>
                <td>{rel.periodo}</td>
                <td>
                  <div className="user-cell">
                    <Users size={14} />
                    {rel.criadoPor}
                  </div>
                </td>
                <td>{rel.data}</td>
                <td>
                  <span className="status-badge status-available">{rel.status}</span>
                </td>
                <td>
                  <button
                    className="btn-download"
                    onClick={() => baixarCsv(rel.arquivo, rel.cabecalho, rel.linhas)}
                    title="Baixar novamente"
                  >
                    <Download size={16} />
                    Baixar
                  </button>
                </td>
              </tr>
            ))}
            {historico.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                  Nenhum relatório gerado ainda
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {mostrarModal && (
        <div className="modal-overlay" onClick={() => !gerando && setMostrarModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{relatorioSelecionado ? relatorioSelecionado.titulo : 'Criar Novo Relatório'}</h2>
              <button className="modal-close" onClick={() => setMostrarModal(false)} aria-label="Fechar">×</button>
            </div>

            <div className="modal-body">
              {relatorioSelecionado && (
                <div className="relatorio-preview">
                  <div className="preview-icon">{relatorioSelecionado.icone}</div>
                  <p className="preview-description">{relatorioSelecionado.descricao}</p>
                  <div className="preview-info">
                    <Calendar size={16} />
                    <span>Escolha o período abaixo</span>
                  </div>
                </div>
              )}

              {!relatorioSelecionado && (
                <div className="form-group">
                  <label htmlFor="rel-tipo">Tipo de Relatório</label>
                  <select
                    id="rel-tipo"
                    value={novoRelatorio.tipo}
                    onChange={(e) => setNovoRelatorio({ ...novoRelatorio, tipo: e.target.value })}
                  >
                    {relatoriosDisponiveis.map((r) => (
                      <option key={r.tipo} value={r.tipo}>{r.rotulo}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="rel-periodo">Período (a partir da última leitura)</label>
                <select
                  id="rel-periodo"
                  value={novoRelatorio.periodo}
                  onChange={(e) => setNovoRelatorio({ ...novoRelatorio, periodo: e.target.value })}
                >
                  {Object.entries(NOME_PERIODO).map(([valor, nome]) => (
                    <option key={valor} value={valor}>{nome}</option>
                  ))}
                </select>
              </div>

              {erro && <div className="login-erro" style={{ marginBottom: 12 }}>{erro}</div>}

              <button
                className="btn-create-report"
                disabled={gerando}
                onClick={() => gerar(relatorioSelecionado ? relatorioSelecionado.tipo : novoRelatorio.tipo, novoRelatorio.periodo)}
              >
                <FileText size={18} />
                {gerando ? 'Gerando...' : 'Gerar e baixar CSV'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Relatorios;
