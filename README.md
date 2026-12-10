# 🖥️ NUCLENAI — Interface Web (`front_pi`)

Aplicação front-end desenvolvida em **React 19** e **Vite 8** para o monitoramento operacional em tempo real da usina nuclear **NUCLENAI**, totalmente integrada à API RESTful Spring Boot.

## ✨ Funcionalidades

- **Autenticação por Perfil**: Login para **Administrador** e **Operador**, com controle de acesso à gestão de usuários.
- **Dashboard em Tempo Real**: Indicadores críticos do reator, status dos circuitos, sensores online e gráficos dinâmicos, com atualização automática configurável (5/10/30/60 s).
- **Central de Alertas**: Alarmes gerados por envelope operacional por circuito e por eventos de status da própria planta (Crítico/Atenção), com reconhecimento, recomendações procedimentais por tipo de alarme e exportação CSV.
- **Histórico & Gráficos Históricos**: Consulta dos eventos reais do período (7/30/90 dias) e análise temporal de qualquer parâmetro com **Recharts**, com exportação CSV.
- **Sensores & Equipamentos**: Acompanhamento individualizado por circuito e equipamento com mini-gráficos de tendência e limite exibido conforme a faixa do circuito.
- **Relatórios & Configurações**: Geração de 3 modelos de relatório (operacional, alertas, sensores) prontos para Excel e personalização dos widgets do dashboard.

## 🛠️ Tecnologias Utilizadas

- **React 19.3** & **Vite 8.3**
- **React Router DOM 7** (Roteamento SPA)
- **Recharts 3** (Visualização de dados e séries temporais)
- **Lucide React** (Iconografia)

## 📁 Estrutura do Projeto

```text
front_pi/src/
├── components/
│   └── Layout.jsx              # Estrutura base com sidebar responsiva e navegação
├── pages/
│   ├── Login.jsx               # Tela de autenticação
│   ├── Dashboard.jsx           # Painel principal de telemetria
│   ├── Alertas.jsx             # Gestão e filtragem de alertas
│   ├── Historico.jsx           # Log histórico de eventos
│   ├── Sensores.jsx            # Monitoramento de sensores
│   ├── Equipamentos.jsx        # Visão por circuito/equipamento
│   ├── GraficosHistoricos.jsx  # Análise gráfica de séries temporais
│   ├── Relatorios.jsx          # Emissão de relatórios
│   ├── Configuracoes.jsx       # Preferências do painel
│   └── Usuarios.jsx            # Gestão de usuários (perfil Admin)
├── services/
│   └── api.js                  # Cliente HTTP centralizado para comunicação com a API
└── utils/
    ├── alertas.js              # Motor de alertas (envelope por circuito + status operacional)
    ├── regras.js               # Envelopes operacionais, classificação e helpers
    ├── csv.js                  # Exportação CSV compatível com Excel pt-BR
    └── storage.js              # Persistência de sessão em localStorage
```

## 🚨 Lógica de Alertas (realista, por circuito)

Cada sistema da usina tem sua própria faixa operacional — usar limites globais fazia o
circuito primário (que opera a ~155 bar / ~300 °C) aparecer como "crítico" em toda leitura.
Os envelopes agora são por circuito, ancorados em valores reais de PWR:

| Circuito | Temperatura (atenção / crítico) | Pressão (atenção / crítico) | Vazão mínima |
| :--- | :--- | :--- | :--- |
| Primário | 320 / 340 °C | 167 / 172 bar (máx.) • 142 / 130 bar (mín.) | 15.000 / 12.000 m³/h |
| Secundário | 278 / 292 °C | 84 / 92 bar (máx.) • 50 / 40 bar (mín.) | 10.000 / 6.000 m³/h |
| Geração | 100 / 108 °C | 30 / 34 bar (máx.) | 3.500 / 2.500 m³/h |
| Contenção | 60 / 90 °C | 10 / 20 bar (máx.) | — (standby) |

Globais: radiação (atenção 0,07 / crítico 0,1 mSv/h, ~2× o fundo operacional, ISO/ANSI),
vibração (3,6 / 4,5 mm/s, zonas ISO 10816), nível de refrigerante (mín. 80 / 65 %) e
eficiência térmica (mín. 29 / 26 %, PWR real ~33 %).

O motor dispara alarmes em três situações:

1. **Parâmetro sai da faixa do seu circuito** — só na transição de piora
   (annunciator real não repete alarme a cada leitura).
2. **Status operacional do registro muda** — a planta registra
   `Normal / Alerta / Desligamento` em cada leitura; a mudança de estado é o
   evento central do histórico e dos alertas.
3. Situação atual (dashboard): última leitura de cada circuito contra o
   envelope correspondente.

Regras de taxa de variação (rampa térmica, queda de vazão) foram removidas de propósito:
com leituras ruidosas elas disparam por flutuação normal, não por eventos reais.

Validação contra o dataset: `node front_pi/test_alertas.mjs` — ~700 eventos em 5 meses
(201 críticos), concentrados na contenção, onde o dataset registra os desligamentos.

## 🚀 Como Executar

1. **Instale as dependências**:

   ```bash
   npm install
   ```

2. **Configure o endereço da API** — o cliente HTTP está em `src/services/api.js`, na constante `API_BASES`. A primeira entrada é a API em produção (HTTPS, via domínio DuckDNS + Caddy) e a segunda é um fallback para o IP direto da EC2, usado se o domínio estiver fora do ar (útil apenas em ambiente local, pois o navegador bloqueia chamadas HTTP a partir de páginas HTTPS):

   ```javascript
   const API_BASES = [
     'https://pi-usina-nuclenai.duckdns.org',  // produção (HTTPS)
     'http://3.219.114.35:8080',               // fallback (apenas desenvolvimento local)
   ];
   ```

   Para apontar para um back-end local, troque a primeira entrada por `http://localhost:8080`.

3. **Inicie o servidor de desenvolvimento**:

   ```bash
   npm run dev
   ```

   Acesse `http://localhost:5173` no navegador.

### Contas padrão

| E-mail | Senha | Perfil |
| :--- | :--- | :--- |
| `admin@nuclenai.com` | `admin123` | admin |
| `operador@nuclenai.com` | `operador123` | operador |

## 🚀 Deploy (AWS Amplify)

O front-end é publicado no **AWS Amplify**, conectado ao repositório Git — todo `git push` dispara build e deploy automáticos.

- **URL de produção**: `https://production.d33m7irbc7hz5t.amplifyapp.com`
- **API consumida**: `https://pi-usina-nuclenai.duckdns.org` (obrigatoriamente HTTPS: o Amplify serve a página em HTTPS e navegadores bloqueiam chamadas HTTP a partir de páginas HTTPS, o erro de *mixed content*).

Obs.: como o endereço da API está fixo no código (`api.js`), qualquer mudança de URL exige commit e redeploy no Amplify.

## 🔗 Veja também

- [`../api_pi`](../api_pi) — API REST (Spring Boot)
- [`../README.md`](../README.md) — visão geral do projeto
