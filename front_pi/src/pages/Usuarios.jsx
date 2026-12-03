import { useState, useEffect } from 'react';
import { Users, Mail, Trash2, UserPlus, Shield, KeyRound } from 'lucide-react';
import api from '../services/api';
import { lerJson } from '../utils/storage';
import './Usuarios.css';

function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [erroLista, setErroLista] = useState('');
  const [mostrarForm, setMostrarForm] = useState(false);
  const [novoUsuario, setNovoUsuario] = useState({ nome: '', email: '', senha: '' });
  const [carregando, setCarregando] = useState(false);

  // Troca de senha (admin pode trocar de qualquer usuário, inclusive a dele)
  const [usuarioSenha, setUsuarioSenha] = useState(null);
  const [senhaNova, setSenhaNova] = useState('');
  const [carregandoSenha, setCarregandoSenha] = useState(false);
  const [mensagemSenha, setMensagemSenha] = useState({ texto: '', erro: false });

  const usuarioLogado = lerJson('usuario', null);

  const carregarUsuarios = async () => {
    try {
      setErroLista('');
      const data = await api.getUsuarios();
      setUsuarios(data);
    } catch (error) {
      console.error('Erro ao carregar usuários:', error);
      setErroLista('Não foi possível carregar os usuários da API.');
    } finally {
      setCarregandoLista(false);
    }
  };

  useEffect(() => {
    // Carga adiada (setTimeout) para não chamar setState
    // sincronamente dentro do efeito (evita render em cascata)
    const carga = setTimeout(() => carregarUsuarios(), 0);
    return () => clearTimeout(carga);
  }, []);

  const handleCriarUsuario = async (e) => {
    e.preventDefault();
    setCarregando(true);

    try {
      await api.createUsuario(novoUsuario);
      setMostrarForm(false);
      setNovoUsuario({ nome: '', email: '', senha: '' });
      await carregarUsuarios();
    } catch (error) {
      console.error('Erro ao criar usuário:', error);
      alert('Erro ao criar usuário');
    } finally {
      setCarregando(false);
    }
  };

  const handleDeletarUsuario = async (id, nome) => {
    if (window.confirm(`Tem certeza que deseja deletar o usuário "${nome}"?`)) {
      try {
        await api.deleteUsuario(id);
        await carregarUsuarios();
      } catch (error) {
        console.error('Erro ao deletar usuário:', error);
        alert('Erro ao deletar usuário');
      }
    }
  };

  const handleAbrirTrocaSenha = (usuario) => {
    setMensagemSenha({ texto: '', erro: false });
    setSenhaNova('');
    // Se clicou de novo no mesmo usuário, fecha; senão abre o painel
    setUsuarioSenha((atual) => (atual && atual.id === usuario.id ? null : usuario));
  };

  const handleTrocarSenha = async (e) => {
    e.preventDefault();
    setCarregandoSenha(true);
    setMensagemSenha({ texto: '', erro: false });

    try {
      const resposta = await api.trocarSenha(usuarioSenha.id, senhaNova);
      if (resposta.success) {
        setMensagemSenha({ texto: `Senha de "${usuarioSenha.nome}" atualizada.`, erro: false });
        setSenhaNova('');
        setUsuarioSenha(null);
      } else {
        setMensagemSenha({ texto: resposta.message || 'Não foi possível alterar a senha', erro: true });
      }
    } catch {
      setMensagemSenha({ texto: 'Não foi possível conectar à API.', erro: true });
    } finally {
      setCarregandoSenha(false);
    }
  };

  return (
    <div className="usuarios-page">
      {/* Mesmo cabeçalho das outras páginas */}
      <div className="page-header">
        <div className="header-content">
          <div className="header-label">ADMINISTRAÇÃO</div>
          <h1 className="page-title">Gerenciamento de usuários</h1>
          <p className="page-description">Administre os usuários do sistema.</p>
        </div>
        <button
          className="btn-criar-usuario"
          onClick={() => setMostrarForm(!mostrarForm)}
        >
          <UserPlus size={18} />
          {mostrarForm ? 'Cancelar' : 'Novo Usuário'}
        </button>
      </div>

      {mostrarForm && (
        <div className="form-criar-usuario">
          <h3>Criar Novo Usuário</h3>
          <form onSubmit={handleCriarUsuario}>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="usr-nome">Nome Completo</label>
                <input
                  id="usr-nome"
                  type="text"
                  value={novoUsuario.nome}
                  onChange={(e) => setNovoUsuario({ ...novoUsuario, nome: e.target.value })}
                  placeholder="Nome do usuário"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="usr-email">Email</label>
                <input
                  id="usr-email"
                  type="email"
                  value={novoUsuario.email}
                  onChange={(e) => setNovoUsuario({ ...novoUsuario, email: e.target.value })}
                  placeholder="usuario@email.com"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="usr-senha">Senha</label>
                <input
                  id="usr-senha"
                  type="password"
                  value={novoUsuario.senha}
                  onChange={(e) => setNovoUsuario({ ...novoUsuario, senha: e.target.value })}
                  placeholder="Senha inicial (mín. 6 caracteres)"
                  minLength={6}
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>
            <button type="submit" className="btn-submit" disabled={carregando}>
              {carregando ? 'Criando...' : 'Criar Usuário'}
            </button>
          </form>
        </div>
      )}

      <div className="usuarios-lista">
        {erroLista && <div className="login-erro" style={{ margin: 16 }}>{erroLista}</div>}

        {mensagemSenha.texto && (
          <div className={mensagemSenha.erro ? 'login-erro' : 'senha-sucesso'}>
            {mensagemSenha.texto}
          </div>
        )}

        {usuarioSenha && (
          <div className="form-trocar-senha">
            <h3>
              <KeyRound size={18} />
              Alterar senha {usuarioSenha.id === usuarioLogado?.id ? '(sua senha)' : `de ${usuarioSenha.nome}`}
            </h3>
            <form onSubmit={handleTrocarSenha}>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="usr-senha-nova">Nova senha</label>
                  <input
                    id="usr-senha-nova"
                    type="password"
                    value={senhaNova}
                    onChange={(e) => setSenhaNova(e.target.value)}
                    placeholder="Mínimo de 6 caracteres"
                    minLength={6}
                    autoComplete="new-password"
                    required
                    disabled={carregandoSenha}
                  />
                </div>
                <button
                  type="submit"
                  className="btn-submit"
                  disabled={carregandoSenha}
                >
                  {carregandoSenha ? 'Salvando...' : 'Salvar nova senha'}
                </button>
                <button
                  type="button"
                  className="btn-cancelar-senha"
                  onClick={() => setUsuarioSenha(null)}
                  disabled={carregandoSenha}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        )}

        <table className="usuarios-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nome</th>
              <th>Email</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((usuario) => {
              const ehVoceMesmo = usuarioLogado && usuarioLogado.id === usuario.id;
              return (
                <tr key={usuario.id}>
                  <td>#{usuario.id}</td>
                  <td>
                    <div className="usuario-nome">
                      <Shield size={16} />
                      {usuario.nome}{ehVoceMesmo ? ' (você)' : ''}
                    </div>
                  </td>
                  <td>
                    <div className="usuario-email">
                      <Mail size={14} />
                      {usuario.email}
                    </div>
                  </td>
                  <td>
                    <div className="acoes-usuario">
                      <button
                        className="btn-senha"
                        onClick={() => handleAbrirTrocaSenha(usuario)}
                        title={usuarioSenha?.id === usuario.id ? 'Fechar' : 'Alterar senha'}
                        aria-label={`Alterar senha de ${usuario.nome}`}
                      >
                        <KeyRound size={16} />
                      </button>
                      <button
                        className="btn-deletar"
                        onClick={() => handleDeletarUsuario(usuario.id, usuario.nome)}
                        disabled={ehVoceMesmo}
                        title={ehVoceMesmo ? 'Você não pode excluir o próprio usuário' : 'Deletar usuário'}
                        aria-label={`Deletar ${usuario.nome}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {carregandoLista && <div className="empty-state"><p>Carregando usuários...</p></div>}

        {!carregandoLista && !erroLista && usuarios.length === 0 && (
          <div className="empty-state">
            <Users size={48} />
            <p>Nenhum usuário cadastrado</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Usuarios;
