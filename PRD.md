# PRD — Atlas Estudos

> Nome provisório. O produto deve ter marca, identidade visual, textos, base de dados e experiência próprias. A Estudei foi usada somente como referência funcional; este projeto não deve copiar marca, conteúdo, layouts, imagens, depoimentos ou sua base de editais.

| Campo | Valor |
| --- | --- |
| Documento | Product Requirements Document |
| Versão | 1.1 — escopo privado |
| Status | Pronto para planejamento técnico |
| Data | 20/08/2026 |
| Plataforma inicial | Web responsiva / PWA |
| Backend | Supabase |
| Uso | Privado, feito para um amigo |
| Idioma inicial | Português do Brasil |

## 1. Resumo executivo

O Atlas Estudos será uma plataforma pessoal de planejamento, execução e acompanhamento de estudos. Sua função não é fornecer aulas ou apostilas, mas transformar uma meta — concurso, vestibular, residência, faculdade ou certificação — em um plano executável e mensurável.

O produto deverá permitir que o estudante:

1. crie um plano com disciplinas e tópicos;
2. informe disponibilidade, prioridades e dificuldades;
3. gere um ciclo ou planejamento semanal;
4. registre estudos com cronômetro ou lançamento manual;
5. receba revisões espaçadas automaticamente;
6. acompanhe metas, constância, cobertura do conteúdo e desempenho;
7. ajuste o plano usando dados reais da própria rotina.

A aplicação será privada e feita para um amigo, com acesso apenas por convite. Não haverá comercialização, assinatura, período de teste, limites por plano, checkout ou controle de acesso ligado a pagamento. Neste documento, “plano” sempre significa **plano de estudos**.

O MVP prioriza o ciclo central **planejar → estudar → registrar → revisar → analisar**. Catálogo amplo de editais, rankings, recursos sociais e aplicativos nativos não fazem parte do projeto atual.

## 2. Análise do produto de referência

A análise da Estudei revelou uma categoria de produto mais próxima de um “sistema operacional dos estudos” do que de um cursinho. Os principais elementos observados foram:

- criação de planos com editais verticalizados ou conteúdo personalizado;
- ciclos de estudo e planejamento semanal;
- cronômetro de horas líquidas e registros manuais;
- revisões automáticas;
- histórico, metas, constância e estatísticas por disciplina;
- registro de simulados;
- acesso web e móvel.

O principal valor percebido está em retirar do aluno o trabalho operacional de montar planilhas e lembrar revisões. O principal risco é que os relatórios só são úteis quando o usuário registra os estudos com consistência.

### Oportunidades de diferenciação

O Atlas Estudos deverá evitar ser apenas uma cópia de funcionalidades. Os diferenciais propostos são:

- planejamento explicável: o sistema mostra por que cada disciplina recebeu determinado tempo;
- início simples: o usuário consegue registrar o primeiro estudo antes de configurar tudo;
- dados sob controle do usuário: exportação em CSV/JSON e exclusão de conta;
- experiência sem culpa: tarefas não concluídas são reorganizadas sem punir visualmente o aluno;
- experiência privada e ajustada à rotina real do amigo, sem funções comerciais ou sociais;
- algoritmo determinístico no MVP, sem depender de “IA” opaca;
- funcionamento confiável do cronômetro mesmo com atualização ou perda momentânea de conexão.

## 3. Problema

Estudantes que se preparam por semanas ou meses normalmente usam uma combinação de planilhas, agenda, cronômetro e anotações. Essa fragmentação gera quatro problemas:

1. não saber o que estudar hoje;
2. esquecer conteúdos já estudados;
3. confundir horas planejadas com horas líquidas realizadas;
4. não conseguir enxergar cobertura, constância e pontos fracos.

O resultado é desperdício de tempo com organização, planos que não sobrevivem a imprevistos e decisões baseadas em sensação, não em dados.

## 4. Visão e proposta de valor

### Visão

Ser o painel pessoal que transforma objetivos de estudo em uma rotina clara, adaptável e orientada por evidências.

### Proposta de valor

“Você informa o que precisa estudar e quando está disponível. O Atlas organiza sua semana, registra o que realmente aconteceu, agenda as revisões e mostra onde concentrar o próximo esforço.”

### Princípios do produto

- **Clareza antes de quantidade:** a tela inicial deve responder “o que faço agora?”.
- **Controle do usuário:** todo plano automático pode ser editado, bloqueado ou regenerado.
- **Explicabilidade:** nenhuma recomendação importante deve parecer arbitrária.
- **Registro rápido:** iniciar ou registrar um estudo deve exigir poucos passos.
- **Dados honestos:** distinguir planejado, realizado, manual e cronometrado.
- **Privacidade por padrão:** dados de estudo são privados no MVP.
- **Progressão sem punição:** atraso gera replanejamento, não mensagens humilhantes.

## 5. Objetivos e não objetivos

### Objetivos do MVP

- Permitir que uma pessoa convidada ative o acesso e conclua o onboarding em até 10 minutos.
- Permitir a criação de um plano manual com disciplinas e tópicos.
- Gerar um ciclo semanal compatível com a disponibilidade informada.
- Registrar sessões cronometradas e manuais sem perder dados.
- Criar e concluir revisões espaçadas.
- Exibir um dashboard confiável de progresso e constância.
- Garantir isolamento de dados por usuário no banco com RLS.
- Entregar uma PWA utilizável em computador, celular e tablet.

### Não objetivos do MVP

- Fornecer videoaulas, PDFs, cursos ou banco próprio de questões.
- Cadastrar milhares de editais.
- Ler ou interpretar editais automaticamente com IA.
- Abrir cadastro público, oferecer ranking ou criar rede social.
- Comercializar o produto, cobrar assinatura ou controlar níveis de acesso.
- Enviar push notification nativa.
- Publicar aplicativos nativos nas lojas.
- Criar painel administrativo, operação de suporte ou gestão comercial.
- Garantir aprovação em qualquer prova.

## 6. Público-alvo e personas

### Persona principal — estudante de longo prazo

- Prepara-se para concurso, vestibular, residência ou certificação.
- Estuda entre 5 e 30 horas por semana.
- Já possui material didático.
- Tem dificuldade em manter um plano quando perde um dia.
- Quer acompanhar tempo, revisões e cobertura dos assuntos.

### Persona secundária — universitário organizado

- Possui várias disciplinas e provas ao longo do semestre.
- Precisa dividir o tempo e evitar acumular conteúdo.
- Valoriza agenda semanal, cronômetro e histórico.

### Job to be done principal

“Quando tenho muita coisa para estudar, quero transformar minha disponibilidade em um plano realista e saber se estou avançando, para parar de reorganizar planilhas e usar meu tempo estudando.”

## 7. Premissas

- O produto é privado e terá somente contas convidadas. Cada registro pertence a um `user_id` para proteger os dados e permitir uma conta de teste separada.
- A primeira plataforma é web responsiva instalável como PWA.
- O usuário fornecerá as disciplinas e tópicos no MVP.
- O fuso horário padrão será `America/Sao_Paulo`, configurável no perfil.
- Datas são apresentadas no fuso do usuário e armazenadas como `timestamptz` em UTC.
- O planejamento automático será determinístico e versionado.
- A interface poderá sugerir padrões, mas nunca ocultará a possibilidade de edição manual.

## 8. Escopo por fase

| Capacidade | P0 — MVP | P1 — Melhoria opcional | Fora do escopo |
| --- | --- | --- | --- |
| Autenticação | Conta criada por convite, e-mail/senha e recuperação | Magic link | Cadastro público e organizações |
| Planos de estudos | Manual e múltiplos planos | Importação CSV e modelos pessoais | Catálogo público massivo |
| Disciplinas/tópicos | CRUD e ordenação | Importação em lote | Operação editorial de editais |
| Planejamento | Ciclo e semana automáticos/editáveis | Replanejamento avançado | Recomendações opacas por IA |
| Cronômetro | Iniciar, pausar, retomar, concluir | Offline ampliado | Validação para competições |
| Registro manual | Sim | Importação de histórico | Integrações externas complexas |
| Revisões | Intervalos configuráveis | Lembretes por e-mail | Push nativo |
| Dashboard | Tempo, metas, constância e cobertura | Diagnóstico avançado | Comparação com outros usuários |
| Histórico | Lista, filtros, editar/excluir | Exportações avançadas | Auditoria empresarial |
| Simulados | Fora do MVP | Cadastro e análise | Comparações públicas |
| Aplicativo | PWA | PWA offline melhorada | Aplicativos nativos |

## 9. Arquitetura de informação

### Área sem autenticação

- Entrar
- Ativar convite
- Recuperar senha

### Área autenticada

- **Hoje:** próxima tarefa, cronômetro, revisões do dia e meta semanal.
- **Plano:** objetivo, disciplinas, tópicos, pesos, disponibilidade e planejamento.
- **Revisões:** pendentes, atrasadas, concluídas e configuração de intervalos.
- **Histórico:** sessões, filtros e edição.
- **Estatísticas:** tempo, constância, distribuição por matéria e cobertura.
- **Configurações:** perfil, fuso, preferências, exportação e exclusão.

### Navegação recomendada

No desktop: barra lateral. No celular: navegação inferior com `Hoje`, `Plano`, `Histórico` e `Estatísticas`; configurações ficam no menu de perfil. O cronômetro em andamento deve permanecer visível em todas as telas.

## 10. Jornadas principais

### 10.1 Primeiro acesso

1. Usuário recebe um convite privado, ativa a conta e define a senha.
2. Informa nome, fuso e tipo de objetivo.
3. Cria o primeiro plano e opcionalmente adiciona data da prova.
4. Adiciona disciplinas e, se desejar, tópicos.
5. Informa dias/minutos disponíveis e dificuldade por disciplina.
6. Escolhe intervalos de revisão ou aceita o padrão.
7. Visualiza uma prévia e confirma o planejamento.
8. Chega à tela `Hoje` com uma próxima ação clara.

O usuário pode pular a configuração detalhada e registrar uma sessão avulsa. O produto deve permitir completar o onboarding depois.

### 10.2 Estudo com cronômetro

1. Usuário escolhe uma tarefa ou disciplina.
2. Seleciona atividade: teoria, questões, revisão ou outra.
3. Inicia o cronômetro.
4. Pode pausar e retomar.
5. Ao concluir, informa tópico, páginas, questões e observação opcional.
6. Salva a sessão.
7. Se aplicável, o sistema cria as próximas revisões.
8. Dashboard e tarefa são atualizados.

### 10.3 Registro manual

1. Usuário seleciona `Registrar estudo`.
2. Informa data, duração, plano, disciplina e atividade.
3. Pode adicionar tópico, páginas, questões e acertos.
4. O registro é marcado como `manual`.
5. O sistema pergunta se deve gerar revisões.

### 10.4 Revisão

1. Usuário vê revisões de hoje e atrasadas.
2. Inicia cronômetro ou registra a conclusão.
3. Classifica a lembrança como `difícil`, `normal` ou `fácil`.
4. O sistema agenda o próximo intervalo.
5. O usuário pode reagendar, ignorar ou concluir sem gerar outra revisão.

### 10.5 Semana que saiu do plano

1. Tarefas não concluídas permanecem visíveis como pendentes.
2. O usuário escolhe `Reorganizar semana`.
3. O sistema preserva tarefas bloqueadas e concluídas.
4. Pendências são redistribuídas nos próximos espaços disponíveis.
5. O usuário visualiza as mudanças antes de confirmar.

## 11. Requisitos funcionais do MVP

### 11.1 Conta e perfil

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| FR-001 | Ativar conta convidada | A conta é previamente criada pelo responsável; o usuário recebe um convite, define a senha e não existe cadastro público. |
| FR-002 | Entrar e sair | Sessão funciona no cliente e no servidor; sair invalida a sessão local e redireciona para login. |
| FR-003 | Recuperar senha | Usuário recebe link válido e consegue definir nova senha. |
| FR-004 | Editar perfil e fuso | Alteração persiste e passa a controlar datas e início da semana. |
| FR-005 | Excluir conta | Fluxo exige nova confirmação, encerra acesso e agenda exclusão dos dados pessoais. |

### 11.2 Planos, disciplinas e tópicos

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| FR-010 | Criar múltiplos planos | Usuário pode criar, arquivar e escolher um plano ativo. |
| FR-011 | Configurar objetivo | Plano aceita nome, tipo, data opcional, meta semanal e modo de planejamento. |
| FR-012 | Gerenciar disciplinas | Usuário cria, edita, ordena, colore e arquiva disciplinas. |
| FR-013 | Configurar prioridade | Cada disciplina aceita importância e dificuldade de 1 a 5. |
| FR-014 | Gerenciar tópicos | Tópicos pertencem a uma disciplina, podem ser ordenados e marcados como não iniciado, em andamento ou concluído. |
| FR-015 | Preservar histórico | Arquivar disciplina/tópico não apaga sessões antigas. |

### 11.3 Disponibilidade e planejamento

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| FR-020 | Informar disponibilidade semanal | Usuário define minutos disponíveis por dia e pode marcar dias sem estudo. |
| FR-021 | Gerar planejamento | Soma dos blocos não ultrapassa a disponibilidade confirmada. |
| FR-022 | Priorizar revisões | Revisões vencidas e do dia ocupam capacidade antes de conteúdo novo, respeitando limite configurável. |
| FR-023 | Editar planejamento | Tarefas podem ser movidas, redimensionadas, bloqueadas, concluídas ou removidas. |
| FR-024 | Reorganizar pendências | Regeneração não duplica tarefas, não altera concluídas e preserva bloqueadas. |
| FR-025 | Explicar distribuição | Cada disciplina mostra fatores usados e minutos alocados. |
| FR-026 | Versionar geração | Cada confirmação salva versão, parâmetros e data de geração. |

### 11.4 Cronômetro e sessões

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| FR-030 | Iniciar uma sessão | Apenas uma sessão pode estar ativa por usuário. |
| FR-031 | Pausar e retomar | Pausas não contam como estudo; recarregar a página recupera o estado. |
| FR-032 | Concluir sessão | Duração é calculada pelos segmentos ativos e atualiza a tarefa associada. |
| FR-033 | Registrar manualmente | Duração, data e atividade são obrigatórias; origem fica registrada como `manual`. |
| FR-034 | Registrar métricas | Páginas e questões não aceitam valores negativos; acertos não podem exceder total. |
| FR-035 | Editar e excluir | Mudanças recalculam indicadores e revisões dependentes conforme regra exibida ao usuário. |
| FR-036 | Proteger contra perda | Rascunho local é recuperado depois de refresh ou queda curta de conexão. |

### 11.5 Revisões

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| FR-040 | Configurar intervalos | Padrão inicial é D+1, D+7 e D+30, editável por plano. |
| FR-041 | Gerar revisões | Concluir sessão com tópico e revisão habilitada cria a primeira ocorrência sem duplicidade. |
| FR-042 | Exibir fila | Tela separa atrasadas, hoje e próximas. |
| FR-043 | Concluir revisão | Conclusão registra sessão e agenda próximo intervalo quando houver. |
| FR-044 | Reagendar ou ignorar | Ação exige escolha explícita e fica registrada. |
| FR-045 | Classificar dificuldade | `Difícil` encurta, `normal` mantém e `fácil` amplia o próximo intervalo dentro de limites definidos. |

### 11.6 Dashboard, histórico e estatísticas

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| FR-050 | Mostrar visão de hoje | Exibe próxima tarefa, minutos estudados, revisões e progresso da meta semanal. |
| FR-051 | Calcular constância | Um dia conta quando soma ao menos 10 minutos válidos; regra é apresentada ao usuário. |
| FR-052 | Mostrar desempenho por disciplina | Exibe tempo, quantidade de sessões, questões, taxa de acerto e cobertura de tópicos. |
| FR-053 | Mostrar evolução | Gráfico aceita períodos de 7, 30 e 90 dias. |
| FR-054 | Listar histórico | Filtros por período, plano, disciplina e atividade; paginação por cursor. |
| FR-055 | Mostrar cobertura | Cobertura corresponde a tópicos concluídos dividido por tópicos ativos. |
| FR-056 | Exportar dados | Usuário baixa planos, sessões e revisões em CSV ou JSON. |

## 12. Requisitos posteriores

### P1

- Importar disciplinas e tópicos por CSV.
- Salvar e reutilizar modelos pessoais de plano.
- Registro de simulados com resultados por disciplina.
- Notificações por e-mail para revisões e resumo semanal.
- Calendário mensal e integração de leitura com calendário externo.
- Relatórios comparando horas estudadas e desempenho em questões.
- Metas independentes de horas, questões e páginas.

### Fora do escopo deste projeto

- Pagamentos, assinaturas, período de teste e planos comerciais.
- Cadastro público, landing page de vendas ou funil de aquisição.
- Ranking, perfil público, comunidade e desafios entre usuários.
- Administração comercial, moderação e atendimento ao cliente.
- Catálogo massivo de editais mantido por uma equipe editorial.
- Aplicativos nativos, salvo nova decisão futura.

## 13. Regras de negócio

### 13.1 Algoritmo de planejamento v1

O algoritmo deve ser simples, determinístico, testável e explicável.

1. Somar os minutos disponíveis da semana.
2. Reservar primeiro o tempo das revisões vencidas e previstas, limitado inicialmente a 35% da capacidade semanal. O usuário pode alterar esse limite.
3. Calcular uma prioridade de 0 a 1 por disciplina usando:
   - importância informada pelo usuário: 40%;
   - dificuldade/proficiência: 30%;
   - proporção de tópicos ainda não cobertos: 20%;
   - tempo desde o último estudo: 10%.
4. Distribuir os minutos restantes proporcionalmente à prioridade.
5. Respeitar bloco mínimo configurável, inicialmente 25 minutos.
6. Evitar duas ocorrências consecutivas da mesma disciplina quando houver alternativa.
7. Limitar uma única disciplina a 40% do tempo novo da semana, salvo se for a única ativa ou se o usuário sobrescrever.
8. Registrar entradas, pontuações e resultado em uma versão do planejamento.

O MVP não deve usar modelo generativo para montar o plano. Futuras recomendações adaptativas precisam ser comparadas com essa linha de base.

### 13.2 Tarefas

- Tarefa concluída nunca é recriada automaticamente.
- Tarefa bloqueada não é movida pelo replanejamento.
- Tarefa vencida permanece pendente até conclusão, reagendamento ou descarte.
- Uma sessão pode completar uma tarefa total ou parcialmente.
- O usuário pode estudar fora do plano sem afetar a integridade do histórico.

### 13.3 Sessões e tempo

- Tempo cronometrado é a soma dos segmentos entre iniciar/retomar e pausar/concluir.
- O servidor rejeita intervalos negativos ou absurdos; limite inicial por sessão: 24 horas.
- Registro manual é visualmente distinguível de registro cronometrado.
- Ajustes manuais após conclusão mantêm `updated_at` e origem da alteração.
- O cronômetro não deve escrever no banco a cada segundo.

### 13.4 Revisões

- A primeira revisão nasce da conclusão de uma sessão quando o usuário opta por revisar aquele conteúdo.
- Apenas uma revisão pendente pode existir por cadeia de revisão.
- Revisão atrasada continua atrasada; não deve ser duplicada diariamente.
- Concluir uma revisão encerra a ocorrência atual e cria a próxima em uma transação atômica.
- Datas são calculadas no fuso do usuário e persistidas em UTC.

### 13.5 Métricas

- Horas líquidas excluem pausas.
- Taxa de acerto = `questões corretas / questões respondidas`; quando não houver questões, mostrar “sem dados”.
- Cobertura considera apenas tópicos ativos.
- A sequência de dias usa dias civis no fuso do usuário.
- Sessões excluídas não participam das estatísticas.

## 14. Arquitetura proposta

```mermaid
flowchart LR
    U[Web / PWA<br/>Next.js + TypeScript] --> A[Supabase Auth]
    U --> API[Supabase Data API]
    API --> DB[(PostgreSQL)]
    U --> LOCAL[Armazenamento local<br/>rascunho do cronômetro]
```

### Frontend

- Next.js com App Router e TypeScript.
- Renderização híbrida, com rotas autenticadas protegidas no servidor.
- Cliente Supabase configurado para SSR/cookies e fluxo PKCE.
- PWA responsiva; cronômetro e rascunho local usando armazenamento do navegador.
- Estado do servidor obtido diretamente do Supabase ou por Server Actions/rotas quando houver lógica privilegiada.
- Node.js 22 ou superior e TypeScript 5 ou superior.

### Supabase

- **Auth:** contas privadas criadas por convite, sessão e recuperação de senha. Cadastro público permanece desativado.
- **Postgres:** fonte de verdade para planos, tarefas, sessões, revisões e métricas.
- **Data API:** acesso do cliente com grants mínimos e RLS.
- **Storage:** não é necessário enquanto o produto armazenar somente dados estruturados.
- **Edge Functions:** não são necessárias no MVP.
- **Cron:** somente se forem adicionados lembretes por e-mail no P1. A fila de revisões do MVP é consultada diretamente por `due_at`.
- **Realtime:** não é necessário no MVP; a sincronização acontece ao salvar.

### Decisões atuais do ecossistema Supabase

- Usar chaves `sb_publishable_...` no cliente e `sb_secret_...` apenas em ambientes de servidor.
- Não iniciar projeto novo com as chaves legadas `anon` e `service_role` como padrão.
- Tratar exposição à Data API como opt-in: grants e RLS entram na mesma migration.
- Não depender de GraphQL no MVP.
- Não criar nem alterar objetos no schema `realtime` além das políticas suportadas.
- Fixar versões dos pacotes Supabase e versionar o lockfile; `@supabase/ssr` ainda exige atenção a mudanças de API.

## 15. Modelo de dados proposto

### Estratégia de chaves e tipos

- `profiles.id` usa o UUID de `auth.users.id`.
- Tabelas de domínio usam `bigint generated always as identity` como chave primária.
- Todos os horários usam `timestamptz`.
- Identificadores são `lowercase_snake_case`.
- Toda foreign key usada em consulta ou cascata recebe índice.
- Tabelas filhas de alto tráfego carregam `user_id` para RLS simples e eficiente; constraints compostas garantem que o pai pertence ao mesmo usuário.

### Entidades do MVP

| Tabela | Responsabilidade | Campos principais |
| --- | --- | --- |
| `profiles` | Preferências do usuário | `id`, `display_name`, `timezone`, `week_starts_on`, `onboarding_completed_at`, timestamps |
| `study_plans` | Objetivo de estudo | `id`, `user_id`, `name`, `objective_type`, `exam_date`, `weekly_goal_minutes`, `planning_mode`, `status` |
| `plan_subjects` | Disciplinas do plano | `id`, `plan_id`, `user_id`, `name`, `color`, `importance`, `difficulty`, `sort_order`, `archived_at` |
| `plan_topics` | Conteúdo verticalizado | `id`, `subject_id`, `plan_id`, `user_id`, `name`, `status`, `sort_order`, `archived_at` |
| `availability_slots` | Capacidade semanal | `id`, `plan_id`, `user_id`, `day_of_week`, `available_minutes` |
| `review_profiles` | Regra de repetição | `id`, `plan_id`, `user_id`, `interval_days`, `difficult_factor`, `easy_factor` |
| `planning_versions` | Auditoria de geração | `id`, `plan_id`, `user_id`, `week_start`, `algorithm_version`, `input_snapshot`, `generated_at` |
| `study_tasks` | Ações planejadas | `id`, `plan_id`, `user_id`, `subject_id`, `topic_id`, `task_type`, `scheduled_for`, `planned_seconds`, `status`, `locked`, `planning_version_id` |
| `study_sessions` | Cabeçalho do registro | `id`, `plan_id`, `user_id`, `subject_id`, `topic_id`, `task_id`, `activity_type`, `source`, `status`, `notes`, métricas, timestamps |
| `study_session_segments` | Períodos ativos do cronômetro | `id`, `session_id`, `user_id`, `started_at`, `ended_at` |
| `review_occurrences` | Fila de revisões | `id`, `plan_id`, `user_id`, `subject_id`, `topic_id`, `source_session_id`, `chain_id`, `step`, `due_at`, `status`, `completed_session_id` |
| `weekly_goals` | Meta congelada da semana | `id`, `plan_id`, `user_id`, `week_start`, `target_minutes`, `target_questions` |

### Entidades opcionais do P1

- `personal_plan_templates` para reutilizar estruturas já montadas.
- `simulations` e `simulation_subject_results`.
- `notification_preferences`, `notification_jobs` e `notification_deliveries`.

### Relacionamentos principais

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : has
    AUTH_USERS ||--o{ STUDY_PLANS : owns
    STUDY_PLANS ||--o{ PLAN_SUBJECTS : contains
    PLAN_SUBJECTS ||--o{ PLAN_TOPICS : contains
    STUDY_PLANS ||--o{ STUDY_TASKS : schedules
    STUDY_PLANS ||--o{ STUDY_SESSIONS : records
    STUDY_SESSIONS ||--o{ STUDY_SESSION_SEGMENTS : measures
    STUDY_SESSIONS ||--o{ REVIEW_OCCURRENCES : creates
    PLAN_TOPICS ||--o{ REVIEW_OCCURRENCES : revisits
```

### Constraints essenciais

- `importance` e `difficulty` entre 1 e 5.
- `day_of_week` entre 0 e 6.
- `available_minutes` e `planned_seconds` maiores que zero.
- Métricas de sessão maiores ou iguais a zero.
- `questions_correct <= questions_total`.
- `ended_at > started_at` nos segmentos concluídos.
- Unique parcial garantindo no máximo um segmento aberto por usuário.
- Unique de revisão pendente por cadeia.
- Unique de meta por `(user_id, plan_id, week_start)`.
- Foreign keys compostas impedindo que uma linha filha referencie plano/disciplinas de outro usuário.

### Índices iniciais

```text
study_plans              (user_id, status)
plan_subjects            (user_id, plan_id, sort_order)
plan_topics              (user_id, subject_id, sort_order)
study_tasks              (user_id, scheduled_for) where status in ('pending', 'in_progress')
study_tasks              (user_id, plan_id, scheduled_for)
study_sessions           (user_id, started_at desc)
study_sessions           (user_id, subject_id, started_at desc)
review_occurrences       (user_id, due_at) where status = 'pending'
study_session_segments   (session_id, started_at)
```

Índices finais devem ser validados com queries reais e `EXPLAIN ANALYZE`; não criar índices redundantes por antecipação.

## 16. Segurança, autorização e RLS

### Política geral

- RLS habilitada em toda tabela exposta.
- `anon` não possui acesso aos dados pessoais do MVP.
- `authenticated` recebe somente os grants necessários.
- Cada operação possui policy explícita de `select`, `insert`, `update` e `delete`.
- Policies usam `to authenticated` e `(select auth.uid()) = user_id`.
- Updates usam `using` e `with check`; uma policy de `select` correspondente também existe.
- Toda coluna usada em RLS é indexada.
- `user_metadata` nunca é usado para autorização. O MVP não possui papéis administrativos dentro da aplicação.
- Views expostas usam `security_invoker = true`.
- Funções usam `security invoker` por padrão.
- Se `security definer` for inevitável, a função fica em schema privado, usa `search_path = ''`, valida `auth.uid()` internamente e tem `execute` revogado de papéis não autorizados.

### Exemplo canônico

```sql
alter table public.study_plans enable row level security;

revoke all on table public.study_plans from anon, authenticated;
grant select, insert, update, delete on table public.study_plans to authenticated;

create policy "users_select_own_study_plans"
on public.study_plans for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "users_insert_own_study_plans"
on public.study_plans for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "users_update_own_study_plans"
on public.study_plans for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "users_delete_own_study_plans"
on public.study_plans for delete
to authenticated
using ((select auth.uid()) = user_id);
```

Esse exemplo é uma referência; as migrations devem conter políticas e testes para cada tabela.

### Testes obrigatórios de autorização

Para cada tabela exposta, testar com pgTAP:

- usuário lê e altera seus próprios registros;
- usuário não lê nem altera registros de outro usuário;
- `anon` é recusado;
- insert não aceita `user_id` de terceiro;
- update não permite transferir propriedade;
- delete respeita propriedade;
- views e RPCs não contornam RLS.

Após mudanças de DDL, executar os advisors de segurança e performance do Supabase.

## 17. Consultas e agregações

O MVP calculará indicadores diretamente das tabelas normalizadas. Evitar tabelas de contadores até haver evidência de lentidão.

Consultas principais:

- snapshot da tela `Hoje`;
- sessões por período e disciplina;
- soma de duração por dia/semana;
- revisões com `due_at <= agora`;
- cobertura por status de tópicos;
- taxa de acerto por disciplina;
- sequência de dias com no mínimo 10 minutos.

Para evitar N+1, o dashboard deve usar uma RPC ou view agregada com `security_invoker`. Histórico usa paginação por cursor `(started_at, id)`, não `offset` em páginas profundas.

Quando o volume justificar, introduzir `daily_study_rollups` recalculáveis por usuário/dia. Esses agregados nunca serão a única fonte de verdade.

## 18. Requisitos não funcionais

### Desempenho

- LCP p75 abaixo de 2,5 segundos em conexão móvel adequada.
- Ações de salvar com resposta percebida abaixo de 1 segundo na maioria dos casos.
- Consultas principais do banco com p95 abaixo de 300 ms em volume de MVP.
- Histórico com paginação estável e sem degradação linear por página.
- Cronômetro atualiza visualmente no cliente sem escrever a cada segundo.

### Disponibilidade e resiliência

- Rascunho do cronômetro sobrevive a refresh e indisponibilidade curta.
- Escritas críticas exibem estado pendente, sucesso ou falha; nunca falham silenciosamente.
- Operações compostas de conclusão/revisão são transacionais.
- Webhooks futuros são idempotentes.

### Acessibilidade e experiência

- WCAG 2.2 AA como referência.
- Navegação completa por teclado.
- Contraste adequado e preferência de movimento reduzido.
- Formulários com rótulos e mensagens de erro claras.
- Interface responsiva a partir de 360 px.
- Datas e durações em formato brasileiro.

### Privacidade

- Coletar apenas dados necessários.
- Manter o cadastro público desativado e aceitar apenas contas convidadas.
- Exportação dos dados pelo próprio usuário.
- Exclusão de conta e dados mediante confirmação.
- Não criar perfil público nem compartilhar estatísticas.
- Segredos, tokens e chaves privilegiadas nunca enviados ao navegador.

### Observabilidade

- Erros de frontend e banco com correlação por request, sem conteúdo sensível.
- Logs de falha de autenticação, geração de plano e conclusão de sessão.
- Alertas básicos para aumento de erros e falhas de persistência.
- Supabase Advisors revisados antes de cada release relevante.

## 19. Indicadores de sucesso do uso privado

Não será criada uma plataforma de analytics, funil comercial ou rastreamento de comportamento no MVP. Os próprios dados funcionais serão suficientes para avaliar se a ferramenta está ajudando.

### Sinais de que o projeto funcionou

- O amigo consegue configurar o primeiro plano sem ajuda técnica.
- O cronômetro é usado sem perda de sessões.
- A tela `Hoje` responde claramente o que estudar em seguida.
- Tarefas atrasadas podem ser reorganizadas sem reconstruir a semana.
- Revisões aparecem e são concluídas nas datas esperadas.
- Histórico e estatísticas batem com os registros realizados.
- A ferramenta é usada de forma recorrente por pelo menos quatro semanas.

### Indicadores técnicos

- Zero acesso entre contas diferentes.
- Zero perda conhecida de sessão concluída.
- Erros de salvamento identificáveis nos logs.
- Tempo p95 de carregamento do dashboard.
- Falhas em políticas RLS detectadas em testes/advisors.

## 20. Estados vazios e erros importantes

- Sem plano: oferecer criar plano ou registrar sessão avulsa.
- Plano sem disciplina: mostrar CTA único para adicionar disciplina.
- Hoje sem tarefas: permitir estudar livremente ou gerar/reorganizar planejamento.
- Sem estatísticas: explicar que os gráficos aparecem depois dos primeiros registros.
- Cronômetro já ativo em outro dispositivo: oferecer retomar ou encerrar, sem criar segundo cronômetro.
- Sessão offline ainda não sincronizada: marcar claramente e tentar novamente.
- Revisões atrasadas em grande volume: sugerir limite diário e replanejamento, não colocar tudo no mesmo dia.
- Falha de geração: preservar planejamento anterior.

## 21. Qualidade e estratégia de testes

### Unitários

- cálculo de prioridade e distribuição de minutos;
- arredondamento e limites de blocos;
- intervalos de revisão;
- duração por segmentos;
- constância, cobertura e taxa de acerto;
- conversão de datas por fuso.

### Integração

- Auth e proteção de rotas.
- CRUD completo de planos.
- Geração e versionamento do planejamento.
- Conclusão de sessão atualizando tarefa e revisão.
- RLS de todas as tabelas.
- Exportação de dados.

### E2E

1. ativar convite → criar plano → gerar semana → concluir estudo;
2. pausar/recarregar/retomar cronômetro;
3. concluir sessão → aparecer revisão → concluir revisão;
4. perder uma tarefa → reorganizar semana;
5. usuário A não acessar dados do usuário B;
6. editar/excluir sessão e validar recálculo.

### Critérios de release do MVP

- Nenhum problema crítico dos advisors de segurança.
- Testes RLS aprovados.
- Fluxos E2E principais aprovados em desktop e celular.
- Nenhuma perda conhecida de estado do cronômetro.
- Backup e restauração testados no ambiente de desenvolvimento/homologação.
- Convite privado, exportação e exclusão de dados validados antes de entregar ao amigo.

## 22. Roadmap sugerido

Estimativa de referência para uma pessoa desenvolvedora experiente: 6 a 8 semanas para o MVP privado.

### Sprint 0 — Fundação (1 semana)

- Definição visual simples e fechamento do escopo.
- Projeto Next.js/PWA e Supabase local.
- CI, ambientes, migrations e geração de tipos.
- Auth por convite, perfil e base de RLS/pgTAP.

### Sprint 1 — Planos (2 semanas)

- Onboarding.
- CRUD de planos, disciplinas, tópicos e disponibilidade.
- Layout responsivo e navegação.

### Sprint 2 — Planejamento e cronômetro (2 semanas)

- Algoritmo v1 e versões de planejamento.
- Tarefas semanais e replanejamento.
- Sessões, segmentos, pausa/retomada e recuperação local.

### Sprint 3 — Revisões e indicadores (2 semanas)

- Cadeia de revisões.
- Tela `Hoje`.
- Histórico, metas e estatísticas básicas.

### Sprint 4 — Qualidade e lançamento pessoal (1 a 3 semanas)

- Exportação e exclusão.
- Acessibilidade, performance e estados de erro.
- Testes RLS, integração e E2E.
- Advisors, documentação e deploy.

## 23. Riscos e mitigação

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Escopo crescer para “clone completo” | Alto | Congelar P0 e manter recursos comerciais, sociais e catálogo massivo fora do projeto. |
| Usuário não registrar estudos | Alto | Registro em poucos cliques, cronômetro persistente e feedback imediato. |
| Planejamento perder credibilidade | Alto | Algoritmo explicável, preview, edição e versionamento. |
| Vazamento entre usuários | Crítico | RLS, grants mínimos, testes pgTAP e advisors em toda mudança. |
| Bugs de fuso e constância | Médio | UTC no banco, timezone no perfil e testes em limites de dia/horário de verão. |
| Perda do cronômetro | Alto | Segmentos, rascunho local e operações idempotentes. |
| Revisões acumularem demais | Médio | Limite de capacidade, priorização e opção de redistribuição. |
| Manutenção de catálogo virar operação editorial | Alto | Começar manual/CSV; criar catálogo somente após validar demanda. |
| Dependência de APIs instáveis | Médio | Fixar versões, lockfile e revisar changelog Supabase antes de upgrades. |

## 24. Questões abertas

Estas decisões não bloqueiam a preparação do MVP, mas devem ser fechadas antes do desenvolvimento de cada área:

1. Qual será o nome e a identidade visual definitivos?
2. Haverá apenas a conta do amigo ou também uma conta separada para desenvolvimento e testes?
3. A primeira versão precisa importar CSV ou o cadastro manual basta?
4. O plano será exclusivamente semanal, exclusivamente ciclo, ou ambos desde o MVP?
5. Qual regra de revisão deve ser padrão: D+1/7/30 ou outra?
6. Login deve começar com senha, magic link ou ambos?
7. Há necessidade real de funcionamento offline além do cronômetro?
8. O produto armazenará apenas métricas ou também arquivos/anotações longas?
9. Haverá integração com algum provedor de e-mail já escolhido?
10. Qual hospedagem será usada para o frontend?

## 25. Definition of Done do produto

O MVP estará concluído quando o amigo conseguir, sem ajuda técnica:

1. ativar a conta convidada e entrar;
2. criar um plano com disciplinas e tópicos;
3. informar disponibilidade e gerar uma semana válida;
4. iniciar, pausar, retomar e concluir um estudo;
5. recuperar um cronômetro após atualizar a página;
6. receber e concluir uma revisão;
7. consultar histórico e estatísticas coerentes;
8. reorganizar tarefas não realizadas;
9. exportar seus dados;
10. usar tudo em celular e desktop;
11. permanecer tecnicamente impedido de acessar dados de outro usuário.

## 26. Referências

### Referência funcional

- [Estudei — site oficial](https://estudei.com.br/)
- [Estudei — tour de funcionalidades](https://estudei.com.br/tutoriais)
- [Estudei — catálogo de editais](https://estudei.com.br/editais)

### Supabase

- [Changelog do Supabase](https://supabase.com/changelog)
- [Segurança da Data API](https://supabase.com/docs/guides/api/securing-your-api)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Auth com renderização no servidor](https://supabase.com/docs/guides/auth/server-side)
- [Chaves de API](https://supabase.com/docs/guides/getting-started/api-keys)
