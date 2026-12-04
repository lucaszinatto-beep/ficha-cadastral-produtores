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
