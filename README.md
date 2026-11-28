# Cota

*Seu dinheiro na medida.* App de finanças pessoais (PWA). Cada pessoa cria a própria conta e só vê os próprios dados.

- **App:** HTML, CSS e JavaScript puros, hospedados no GitHub Pages. Instala no iPhone pelo Safari → Compartilhar → Adicionar à Tela de Início.
- **Dados:** Supabase (Postgres) com Row Level Security. Cada usuário só vê os próprios dados.
- **Captura automática:** Atalho do iPhone (automação "Transação") chama a função `registrar_gasto`.

## Arquivos
| Arquivo | O que é |
|---|---|
| `index.html`, `styles.css`, `app.js` | o app |
| `api.js` | cliente mínimo do Supabase (login e banco), sem bibliotecas |
| `config.js` | URL e chave **pública** (publishable) do Supabase |
| `sw.js`, `manifest.webmanifest`, `icons/` | instalação no iPhone e funcionamento offline |
| `supabase/schema.sql` | tabelas, segurança e funções do banco |

## Configuração (uma vez)
1. Supabase → **SQL Editor** → cole `supabase/schema.sql` → **Run**.
2. Supabase → **Authentication → URL Configuration** → *Site URL* = `https://arthmcv.github.io/cota/`.
3. GitHub → **Settings → Pages** → *Deploy from a branch* → `main` / `(root)`.
4. Abra `https://arthmcv.github.io/cota/`, crie a conta, confirme o e-mail e entre.
5. Para controlar quem entra: Supabase → **Authentication → Sign In / Providers** → *Allow new users to sign up*. Com ele desligado, convide pessoas em **Authentication → Users → Invite user** (o convite cai na tela de criar senha do app).

Nunca coloque a chave `sb_secret_…` neste repositório.
