# Registro de implantação — R1 (separação da gestão de usuários por painel)

Documento de registro para auditoria: só recebe acréscimos. Registro principal, evidências e rollback ficam no repositório do Central Frango Forte, em `docs/seguranca/REGISTRO_IMPLANTACAO_R1.md`. Horários no fuso -04:00; dados pessoais omitidos.

## O que mudou na Ficha Cadastral

| Item | Antes | Depois |
|---|---|---|
| `admin-reset-password` | Qualquer perfil nível ≥ 80 redefinia a senha de usuários de nível menor, inclusive usuários do Central Frango Forte | Nega usuários do Central (vínculo no Central, superadmin do Central, perfil nível 100 ou usuário aprovado do Central) e superadmins do Central, salvo se o chamador for superadmin do Central |
| `admin-create-user` | Podia vincular a qualquer painel, sobrescrever senha e perfil de uma conta existente do Central e gravar perfil nível 100 | Vincula só ao painel `ficha_cadastral`; não altera contas do Central nem o próprio cadastro; nível limitado ao do chamador; admin da Ficha nunca grava perfil 100/super_admin |
| `admin-delete-user` | Já restrita (remove só vínculos da Ficha) | Inalterada |
| RPC `admin_reset_user_password` (alternativa usada por `profileService`) | Mesmo defeito | Admin da Ficha só redefine usuários exclusivos da Ficha, de nível menor (alterada no banco pela migration do Central) |

Os administradores da Ficha continuam administrando os usuários exclusivos da Ficha.

## Linha do tempo

| Data/hora | Evento |
|---|---|
| 03/12/2026 21:49 | Commit `46c04a9` na branch `seguranca/r1-separacao-paineis` |
| 03/12/2026 | Testes locais (dados sintéticos, Edge Runtime): matriz entre painéis 33/33; `tsc && vite build` OK |
| 04/12/2026 | Implantação autorizada pelo responsável |
| 04/12/2026 | Migration do Central aplicada (pré-requisito: as funções novas falham fechadas sem ela) |
| 04/12/2026 06:51:22 | Publicadas `admin-reset-password` v3 e `admin-create-user` v2 (`verify_jwt=false` mantido). Cópia do código anterior (versões de 13/10/2026) guardada em `C:\Projetos\backup_r1_edge_functions_2026-12-04` |
| 04/12/2026 | `main` avançada por fast-forward `1f5d1fd → 46c04a9` |

Publicada junto a marcação `force_password_change` (commit de 15/10/2026 que ainda não estava publicado): usuário criado ou com senha redefinida por administrador troca a senha no primeiro acesso.

md5 publicado: `admin-reset-password/index.ts` `4e066fc4f2efb2bc7f512d7b8730e3a2`; `admin-create-user/index.ts` `ef13667848d775129730b40473de6a2b`.

## Rollback (não executado)

Republicar a cópia de `C:\Projetos\backup_r1_edge_functions_2026-12-04` com `supabase functions deploy admin-reset-password admin-create-user --no-verify-jwt`. Coordenar com o rollback do Central (registro principal). Só com autorização expressa.

## Histórico

Sem push forçado, rebase, amend ou squash. Tags anotadas: `seguranca/r1-antes-2026-12-04` (`1f5d1fd`) e `seguranca/r1-producao-2026-12-04` (`46c04a9`).

## Cópia selada — Cópia selada do histórico (04/12/2026 09:06)

Os repositórios privados não têm bloqueio de push forçado no plano atual do GitHub (rulesets não são aplicados em repositório privado), por isso foi gerada uma cópia local selada do histórico completo, para análise e para comprovar o estado original caso o histórico remoto seja alterado.

| Arquivo (em `C:\Projetos\backup_historico_2026-12-04`, somente leitura) | Conteúdo | SHA-256 |
|---|---|---|
| `central-frango-forte_projetos-teste.bundle` | Central: 322 commits, todas as branches e tags, `main` em `c3bd7cf` | `4a6eb03382073105d84f3ade9b335d18e7451ab3825f4107fdc546c78232c1ed` |
| `ficha-cadastral-produtores.bundle` | Ficha: 35 commits, todas as branches e tags, `main` em `b9d5aef` | `e4a1ca49822daed01ff58594587bf17795ad351c8f9f32b935a2765c21871727` |
| `edge_functions_antes_r1/admin-create-user/index.ts` | Código publicado antes do R1 | `bc09a8d6006fca4ef8d9c7d2e7112824c6347108c09ce8b5ee5a9e743f5bf33e` |
| `edge_functions_antes_r1/admin-reset-password/index.ts` | Código publicado antes do R1 | `eccefc36c3eb6a50acca7ff5b1e029cfdf4e746ca3ddf5c3128b43b37aaa4f91` |
| `LEIA-ME.txt` | Lista de refs, hashes e instruções de conferência/restauração | `7514eb7a11207a3e7e23bbf55d17bb1a128fa407154d5da4dbdc3af4f53dccf1` |

Verificação feita na geração: `git bundle verify` OK nos dois; restauração de teste (`git clone --mirror`) com o mesmo número de commits, `git fsck` sem avisos e as tags `seguranca/*` presentes.

Conferir: `certutil -hashfile <arquivo> SHA256` (Windows) e `git bundle verify <arquivo>.bundle`. Restaurar: `git clone --mirror <arquivo>.bundle restaurado.git`. Recomenda-se manter uma segunda cópia fora desta máquina. O commit que registra esta seção é posterior à cópia e, por isso, não está dentro dela.
