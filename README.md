<p align="center">
  <img src="./assets/logo.png" alt="EventFlow" width="340" />
</p>

<p align="center">
  <b>Descubra, salve e compartilhe eventos perto de você.</b><br/>
  Aplicativo mobile feito com React Native, Expo e Supabase.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=white" alt="React Native" />
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Storage-3ECF8E?logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/plataformas-Android%20%7C%20iOS-2D2CA8" alt="Android e iOS" />
</p>

---

## 📸 Telas

<table>
  <tr>
    <td align="center"><img src="./docs/screenshots/01-login.jpg" width="200" alt="Login" /><br/><sub><b>Login</b></sub></td>
    <td align="center"><img src="./docs/screenshots/02-inicio.jpg" width="200" alt="Tela inicial" /><br/><sub><b>Início</b></sub></td>
    <td align="center"><img src="./docs/screenshots/03-detalhes.jpg" width="200" alt="Detalhes do evento" /><br/><sub><b>Detalhes do evento</b></sub></td>
    <td align="center"><img src="./docs/screenshots/04-localizacao.jpg" width="200" alt="Localização e ações" /><br/><sub><b>Localização e ações</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="./docs/screenshots/05-cadastro.jpg" width="200" alt="Cadastro de evento" /><br/><sub><b>Cadastro de evento</b></sub></td>
    <td align="center"><img src="./docs/screenshots/06-filtros.jpg" width="200" alt="Filtros" /><br/><sub><b>Filtros</b></sub></td>
    <td align="center"><img src="./docs/screenshots/07-menu.jpg" width="200" alt="Menu" /><br/><sub><b>Menu</b></sub></td>
    <td></td>
  </tr>
</table>

## 📖 Sobre o projeto

O **EventFlow** reúne os eventos da cidade num só lugar. A pessoa encontra o que está acontecendo por categoria, data ou preço, vê tudo no mapa, salva os favoritos, coloca na agenda e manda para os amigos em um toque.

Comecei o projeto na graduação em Análise e Desenvolvimento de Sistemas e continuo evoluindo: a versão atual foi atualizada para o **Expo SDK 58**, ganhou um visual novo e passou a guardar as fotos no **Supabase Storage**.

## ✨ Funcionalidades

**Descobrir**
- 🏠 Feed de eventos com cards, selo de data e aviso de **"Hoje" / "Amanhã" / "Em X dias"**
- 🏷️ Chips de categoria para filtrar com um toque
- 🔍 Busca por nome e filtros por data (hoje, semana, mês), preço e categoria
- 🗺️ Mapa com todos os eventos e prévia na tela inicial
- ⏳ Carregamento com *skeleton* e "puxar para atualizar"

**Agir**
- ❤️ Favoritos sincronizados na nuvem, com resposta instantânea na tela
- 📤 Compartilhar evento (WhatsApp, Instagram etc.) pelo menu nativo do celular
- 📅 Salvar na agenda: abre o Google Agenda com o evento já preenchido
- 🧭 Como chegar: rota pelo Google Maps ou Waze

**Gerenciar**
- 📝 Criar, editar e excluir eventos, locais e categorias
- 📷 Várias fotos por evento (galeria ou câmera), enviadas ao Supabase Storage
- 📍 Local escolhido da lista ou marcado direto no mapa, com endereço automático
- 👤 Cadastro e login de usuários

## 🚀 Tecnologias

| Camada | Tecnologias |
| --- | --- |
| **Mobile** | React Native 0.88, Expo SDK 58, JavaScript |
| **Navegação** | React Navigation 7 (Stack + Bottom Tabs) |
| **Backend** | Supabase (PostgreSQL, Storage, Row Level Security) |
| **Mapas e localização** | react-native-maps, expo-location |
| **Mídia** | expo-image-picker, expo-file-system |
| **Estado** | Context API + AsyncStorage (sessão) |
| **UI** | Componentes próprios, Ionicons, tema centralizado (`src/theme`) |

## 📂 Estrutura do projeto

```
App-EventFlow/
├── assets/                 # Logo, ícones e splash
│   └── brand/              # Logo em SVG
├── docs/screenshots/       # Prints usados neste README
├── src/
│   ├── components/         # EventCard, SkeletonCard, ErrorBoundary
│   ├── context/            # AuthContext (sessão do usuário)
│   ├── navigation/         # Stack + abas (AppNavigator)
│   ├── screens/            # Telas (Home, Detalhes, Formulário, Mapa, Perfil...)
│   ├── services/           # Acesso ao Supabase (eventos, locais, categorias, favoritos, storage)
│   ├── theme/              # Cores, espaçamentos e sombras
│   └── utils/              # Datas, preço, compartilhar, agenda, logs
├── App.js
├── app.json
└── SUPABASE_RLS_SETUP.sql  # Políticas de segurança do banco
```

## 🔧 Como rodar

**Pré-requisitos:** Node.js 20+ e o app **Expo Go** no celular.

```bash
git clone https://github.com/randersonsouzacode/App-EventFlow.git
cd App-EventFlow
npm install
npx expo start
```

Depois é só escanear o QR Code com o Expo Go (Android) ou com a câmera (iPhone).

### Usar o seu próprio Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Crie as tabelas (veja [Banco de dados](#-banco-de-dados)) e rode o `SUPABASE_RLS_SETUP.sql` no SQL Editor.
3. Em **Storage**, crie o bucket público `eventos-imagens`.
4. Troque a URL e a chave *anon* em `src/services/supabaseClient.js`.

### Conta de teste

```
E-mail: randersonteste@gmail.com
Senha:  12345
```

## 📝 Banco de dados

```
usuarios   (id, email, nome, senha, avatar, created_at)
categorias (id, nome, created_at)
locais     (id, nome, latitude, longitude, endereco, created_at)
eventos    (id, nome, descricao, data, hora, hora_fim, preco,
            categoria_id → categorias, local_id → locais, imagens[], created_at)
favoritos  (id, usuario_id → usuarios, evento_id → eventos, created_at)
```

As fotos ficam no bucket `eventos-imagens` do Supabase Storage. O banco guarda apenas os links públicos.

## 📦 Gerar APK (Android)

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

## 🚧 Próximos passos

- [x] Upload de imagens no Supabase Storage
- [x] Compartilhar eventos
- [x] Salvar evento na agenda
- [ ] Autenticação com Supabase Auth e senhas com hash
- [ ] Migrar o projeto para TypeScript
- [ ] Notificações de eventos favoritos
- [ ] Modo escuro
- [ ] Filtro "perto de mim" por distância
- [ ] Paginação da lista de eventos

> ⚠️ **Projeto de estudo:** hoje as senhas ficam no banco sem criptografia. A migração para o Supabase Auth está nos próximos passos.

## 👨‍💻 Autor

**Randerson Ferreira de Souza**

[![GitHub](https://img.shields.io/badge/GitHub-randersonsouzacode-181717?logo=github)](https://github.com/randersonsouzacode)
