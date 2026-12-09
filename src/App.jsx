import { Routes, Route, Navigate } from 'react-router-dom';
import { useState } from 'react';
import Login from './pages/Login';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Alertas from './pages/Alertas';
import Historico from './pages/Historico';
import Sensores from './pages/Sensores';
import Equipamentos from './pages/Equipamentos';
import GraficosHistoricos from './pages/GraficosHistoricos';
import Relatorios from './pages/Relatorios';
import Configuracoes from './pages/Configuracoes';
import Usuarios from './pages/Usuarios';
import { lerJson, salvarJson } from './utils/storage';

function App() {
  // Lê o login salvo já no primeiro render (evita piscar a tela de login ao recarregar)
  const [usuario, setUsuario] = useState(() => lerJson('usuario', null));
  const [userType, setUserType] = useState(() => {
    try {
      return localStorage.getItem('userType');
    } catch {
      return null;
    }
  });
  const isAuthenticated = Boolean(usuario && userType);

  const handleLogin = (type, userData) => {
    setUserType(type);
    setUsuario(userData);
    salvarJson('usuario', userData);
    try {
      localStorage.setItem('userType', type);
    } catch {
      // ignora
    }
  };

  const handleLogout = () => {
    setUserType(null);
    setUsuario(null);
    try {
      localStorage.removeItem('usuario');
      localStorage.removeItem('userType');
    } catch {
      // ignora
    }
  };

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <Layout userType={userType} usuario={usuario} onLogout={handleLogout}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/alertas" element={<Alertas />} />
        <Route path="/historico" element={<Historico />} />
        <Route path="/sensores" element={<Sensores />} />
        <Route path="/equipamentos" element={<Equipamentos />} />
        <Route path="/graficos-historicos" element={<GraficosHistoricos />} />
        <Route path="/relatorios" element={<Relatorios />} />
        <Route path="/configuracoes" element={<Configuracoes />} />
        {userType === 'admin' && (
          <Route path="/usuarios" element={<Usuarios />} />
        )}
        {/* Qualquer rota inexistente (ou /usuarios para operador) volta ao dashboard */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;
