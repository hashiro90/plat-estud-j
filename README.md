# Atlas Estudos

Plataforma privada de planejamento, execução, revisão e acompanhamento de estudos. O front usa Next.js 16 e o backend usa Supabase Auth + Postgres com RLS.

## Projeto conectado

- Supabase project ref: `amphfzmqlnbxbrccuivd`
- Acesso: somente contas convidadas; cadastro público está desabilitado.
- Desenvolvimento local: [http://localhost:4317](http://localhost:4317)

## Executar

```bash
npm install
npm run dev -- -p 4317
```

Copie `.env.example` para `.env.local` quando configurar outro ambiente. O arquivo local não é versionado.

Variáveis obrigatórias:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://seu-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_sua_chave
NEXT_PUBLIC_SITE_URL=http://localhost:4317
```

Use somente a chave `sb_publishable_...` no aplicativo; nunca exponha uma chave secreta ou `service_role`.

## Banco de dados

As migrations versionadas estão em `supabase/migrations`. Para validar uma recriação completa localmente:

```bash
npm run db:start
npm run db:reset
npm run db:test
```

O teste pgTAP cobre 89 cenários de RLS, isolamento entre usuários, ciclo de vida dos planos e conteúdos, planejamento semanal ponderado ou em ciclo, geração apenas em dias disponíveis, rotação de tópicos, cronômetro segmentado, histórico paginado, sincronização agenda–revisões, prevenção de sessões duplicadas e RPCs transacionais.

## Criar o primeiro acesso

No Supabase Dashboard, abra **Authentication → Users → Invite user** e envie o convite ao e-mail autorizado. Não use cadastro público. No primeiro acesso, a tela **Meu plano** abre um onboarding vazio: o usuário informa o próprio objetivo e nenhum conteúdo demonstrativo é criado.

## Fluxos implementados

- criação, troca, edição, arquivamento e restauração de planos de estudos;
- matérias e tópicos com pesos, cores, status, ordenação, arquivamento reversível e histórico preservado;
- disponibilidade semanal, ciclo de revisão e geração determinística em modo ponderado ou ciclo sequencial;
- blocos manuais editáveis, protegidos do replanejamento ou descartados explicitamente;
- cronômetro único por conta, recuperável entre páginas/dispositivos, com pausas calculadas por segmentos e conclusão detalhada;
- revisão com classificação de lembrança, duração, reagendamento e descarte;
- histórico editável com filtros entre planos e paginação por cursor, estatísticas por períodos reais e exportação autenticada JSON/CSV;
- configurações de nome, fuso e início da semana, além de exclusão autenticada da própria conta e dos dados.

A exclusão de conta usa a Edge Function versionada em `supabase/functions/delete-account`. Ela já está publicada no projeto informado. Ao configurar outro projeto, publique-a com verificação JWT habilitada:

```bash
npx supabase functions deploy delete-account --project-ref seu-project-ref
```

## Deploy na Vercel

O projeto não precisa de `vercel.json`: a Vercel detecta o Next.js pelo `package.json`. Antes do deploy, rode:

```bash
npm run verify
```

Na configuração do projeto na Vercel, cadastre as três variáveis do `.env.example` nos ambientes **Production**, **Preview** e **Development**. Em `NEXT_PUBLIC_SITE_URL`, use a URL pública de produção, sem barra no final.

Depois que a URL pública estiver definida, atualize `site_url` e `additional_redirect_urls` em `supabase/config.toml` e execute:

```bash
npx supabase config push --project-ref amphfzmqlnbxbrccuivd
```

Inclua também a URL de produção e `/auth/callback` na lista de URLs permitidas do Supabase Auth. Isso garante que convite e recuperação de senha retornem ao aplicativo publicado.

## Verificação do app

```bash
npm run verify
```
