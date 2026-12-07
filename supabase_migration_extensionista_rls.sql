-- ==============================================================================
-- MIGRAÇÃO DEFINITIVA: PERMISSÕES DE EXTENSIONISTAS E SEGURANÇA RLS
-- PAINEL: Ficha Cadastral & Setup de Aviários (painel_id = 'ficha_cadastral')
-- ==============================================================================
-- Garante:
-- 1. Criação/atualização da tabela setups_aviarios_historico e colunas de autoria.
-- 2. Função SECURITY DEFINER get_my_ficha_cadastral_level(empresa_id, unidade)
--    sem recursão infinita, respeitando super_admin, usuario_empresa_painel e
--    fallback seguro para usuarios_empresas.
-- 3. Políticas RLS granulares:
--    - SELECT: level >= 10 (Viewer, Extensionista, Admin, Super Admin) no escopo
--    - INSERT / UPDATE: level >= 50 (Extensionista, Admin, Super Admin) no escopo
--    - DELETE: level >= 80 (Admin, Super Admin APENAS) no escopo
-- 4. Preserva integralmente demais painéis (central_frango_forte, etc.).
-- ==============================================================================

-- 1. Garantir colunas de autoria em setups_aviarios
ALTER TABLE public.setups_aviarios
    ADD COLUMN IF NOT EXISTS created_by_id UUID,
    ADD COLUMN IF NOT EXISTS created_by_name TEXT,
    ADD COLUMN IF NOT EXISTS updated_by_id UUID,
    ADD COLUMN IF NOT EXISTS updated_by_name TEXT,
    ADD COLUMN IF NOT EXISTS observacoes TEXT,
    ADD COLUMN IF NOT EXISTS fotos JSONB DEFAULT '[]'::jsonb;

-- 2. Criar tabela setups_aviarios_historico (caso ainda não exista no banco)
CREATE TABLE IF NOT EXISTS public.setups_aviarios_historico (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    aviario_id UUID NOT NULL REFERENCES public.cadastro_aviarios(id) ON DELETE CASCADE,
    setup_id UUID REFERENCES public.setups_aviarios(id) ON DELETE CASCADE,
    empresa_id UUID REFERENCES public.empresas(id) ON DELETE CASCADE,
    unidade TEXT,
    versao INTEGER NOT NULL DEFAULT 1,
    tipo_acao TEXT NOT NULL DEFAULT 'EDICAO',
    usuario_id UUID,
    usuario_nome TEXT NOT NULL,
    usuario_email TEXT,
    dados_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    alteracoes JSONB DEFAULT '[]'::jsonb,
    resumo_alteracoes TEXT,
    fotos JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.setups_aviarios_historico
    ADD COLUMN IF NOT EXISTS empresa_id UUID REFERENCES public.empresas(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS unidade TEXT,
    ADD COLUMN IF NOT EXISTS fotos JSONB DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_setups_historico_aviario
    ON public.setups_aviarios_historico(aviario_id, versao DESC);

CREATE INDEX IF NOT EXISTS idx_setups_historico_empresa
    ON public.setups_aviarios_historico(empresa_id);

CREATE INDEX IF NOT EXISTS idx_setups_historico_created_at
    ON public.setups_aviarios_historico(created_at DESC);

ALTER TABLE public.setups_aviarios_historico ENABLE ROW LEVEL SECURITY;

-- 3. Função centralizada para resolver o nível efetivo no painel 'ficha_cadastral'
CREATE OR REPLACE FUNCTION public.get_my_ficha_cadastral_level(
    p_empresa_id UUID,
    p_unidade TEXT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'auth'
SET row_security TO 'off'
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_is_super BOOLEAN := false;
    v_has_uep BOOLEAN := false;
    v_level INTEGER := 0;
BEGIN
    IF v_uid IS NULL THEN
        RETURN 0;
    END IF;

    -- Super Admin global sempre possui nível 100
    SELECT COALESCE(p.level >= 100 OR p.role = 'super_admin', false)
      INTO v_is_super
      FROM public.profiles p
     WHERE p.id = v_uid;

    IF COALESCE(v_is_super, false) THEN
        RETURN 100;
    END IF;

    IF p_empresa_id IS NULL THEN
        RETURN 0;
    END IF;

    -- Verifica se o usuário possui registros no novo controle multi-painel (ficha_cadastral)
    SELECT EXISTS (
        SELECT 1
          FROM public.usuario_empresa_painel uep
         WHERE uep.user_id = v_uid
           AND uep.painel_id = 'ficha_cadastral'
    ) INTO v_has_uep;

    IF v_has_uep THEN
        SELECT COALESCE(MAX(
            GREATEST(
                COALESCE(uep.level, 0),
                CASE uep.role
                    WHEN 'super_admin' THEN 100
                    WHEN 'admin' THEN 80
                    WHEN 'extensionista' THEN 50
                    WHEN 'viewer' THEN 10
                    ELSE 10
                END
            )
        ), 0)
        INTO v_level
        FROM public.usuario_empresa_painel uep
        WHERE uep.user_id = v_uid
          AND uep.painel_id = 'ficha_cadastral'
          AND uep.ativo = true
          AND uep.empresa_id = p_empresa_id
          AND (
              uep.unidade IS NULL
              OR p_unidade IS NULL
              OR uep.unidade = p_unidade
          );

        RETURN COALESCE(v_level, 0);
    END IF;

    -- Fallback retroativo para usuários legados apenas em usuarios_empresas
    SELECT COALESCE(MAX(
        GREATEST(
            COALESCE(ue.level, 0),
            CASE ue.role
                WHEN 'super_admin' THEN 100
                WHEN 'admin' THEN 80
                WHEN 'extensionista' THEN 50
                WHEN 'viewer' THEN 10
                ELSE 10
            END
        )
    ), 0)
    INTO v_level
    FROM public.usuarios_empresas ue
    WHERE (ue.user_id::text = v_uid::text OR ue.usuario_id::text = v_uid::text)
      AND COALESCE(ue.ativo, true) = true
      AND ue.empresa_id = p_empresa_id
      AND (
          ue.unidade IS NULL
          OR p_unidade IS NULL
          OR ue.unidade = p_unidade
      );

    RETURN COALESCE(v_level, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_ficha_cadastral_level(UUID, TEXT) TO authenticated, service_role;

-- 4. Políticas RLS para setups_aviarios
ALTER TABLE public.setups_aviarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "setups_all_policy" ON public.setups_aviarios;
DROP POLICY IF EXISTS "setups_select_policy" ON public.setups_aviarios;
DROP POLICY IF EXISTS "setups_insert_policy" ON public.setups_aviarios;
DROP POLICY IF EXISTS "setups_update_policy" ON public.setups_aviarios;
DROP POLICY IF EXISTS "setups_delete_policy" ON public.setups_aviarios;

CREATE POLICY "setups_select_policy"
ON public.setups_aviarios FOR SELECT TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 10
    OR EXISTS (
        SELECT 1 FROM public.cadastro_aviarios ca
         WHERE ca.id = setups_aviarios.aviario_id
           AND public.get_my_ficha_cadastral_level(ca.empresa_id, ca.unidade) >= 10
    )
);

CREATE POLICY "setups_insert_policy"
ON public.setups_aviarios FOR INSERT TO authenticated
WITH CHECK (
    (
        empresa_id IS NOT NULL
        AND public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
    )
    OR EXISTS (
        SELECT 1 FROM public.cadastro_aviarios ca
         WHERE ca.id = setups_aviarios.aviario_id
           AND public.get_my_ficha_cadastral_level(ca.empresa_id, ca.unidade) >= 50
    )
);

CREATE POLICY "setups_update_policy"
ON public.setups_aviarios FOR UPDATE TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
    OR EXISTS (
        SELECT 1 FROM public.cadastro_aviarios ca
         WHERE ca.id = setups_aviarios.aviario_id
           AND public.get_my_ficha_cadastral_level(ca.empresa_id, ca.unidade) >= 50
    )
)
WITH CHECK (
    (
        empresa_id IS NOT NULL
        AND public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
    )
    OR EXISTS (
        SELECT 1 FROM public.cadastro_aviarios ca
         WHERE ca.id = setups_aviarios.aviario_id
           AND public.get_my_ficha_cadastral_level(ca.empresa_id, ca.unidade) >= 50
    )
);

CREATE POLICY "setups_delete_policy"
ON public.setups_aviarios FOR DELETE TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 80
);

-- 5. Políticas RLS para setups_aviarios_historico
DROP POLICY IF EXISTS "historico_select" ON public.setups_aviarios_historico;
DROP POLICY IF EXISTS "historico_insert" ON public.setups_aviarios_historico;
DROP POLICY IF EXISTS "historico_delete" ON public.setups_aviarios_historico;
DROP POLICY IF EXISTS "historico_select_policy" ON public.setups_aviarios_historico;
DROP POLICY IF EXISTS "historico_insert_policy" ON public.setups_aviarios_historico;
DROP POLICY IF EXISTS "historico_delete_policy" ON public.setups_aviarios_historico;

CREATE POLICY "historico_select_policy"
ON public.setups_aviarios_historico FOR SELECT TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 10
    OR EXISTS (
        SELECT 1 FROM public.cadastro_aviarios ca
         WHERE ca.id = setups_aviarios_historico.aviario_id
           AND public.get_my_ficha_cadastral_level(ca.empresa_id, ca.unidade) >= 10
    )
);

CREATE POLICY "historico_insert_policy"
ON public.setups_aviarios_historico FOR INSERT TO authenticated
WITH CHECK (
    (
        empresa_id IS NOT NULL
        AND public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
    )
    OR EXISTS (
        SELECT 1 FROM public.cadastro_aviarios ca
         WHERE ca.id = setups_aviarios_historico.aviario_id
           AND public.get_my_ficha_cadastral_level(ca.empresa_id, ca.unidade) >= 50
    )
);

CREATE POLICY "historico_delete_policy"
ON public.setups_aviarios_historico FOR DELETE TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 80
    OR EXISTS (
        SELECT 1 FROM public.cadastro_aviarios ca
         WHERE ca.id = setups_aviarios_historico.aviario_id
           AND public.get_my_ficha_cadastral_level(ca.empresa_id, ca.unidade) >= 80
    )
);

GRANT ALL ON public.setups_aviarios_historico TO authenticated, service_role;

-- 6. Políticas RLS para produtores (Extensionista pode SELECT/INSERT/UPDATE no escopo; DELETE apenas Admin >= 80)
ALTER TABLE public.produtores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "produtores_select_policy" ON public.produtores;
DROP POLICY IF EXISTS "produtores_insert_policy" ON public.produtores;
DROP POLICY IF EXISTS "produtores_update_policy" ON public.produtores;
DROP POLICY IF EXISTS "produtores_delete_policy" ON public.produtores;

CREATE POLICY "produtores_select_policy"
ON public.produtores FOR SELECT TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 10
);

CREATE POLICY "produtores_insert_policy"
ON public.produtores FOR INSERT TO authenticated
WITH CHECK (
    empresa_id IS NOT NULL
    AND public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
);

CREATE POLICY "produtores_update_policy"
ON public.produtores FOR UPDATE TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
)
WITH CHECK (
    empresa_id IS NOT NULL
    AND public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
);

CREATE POLICY "produtores_delete_policy"
ON public.produtores FOR DELETE TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 80
);

-- 7. Políticas RLS para cadastro_aviarios (SELECT >= 10, INSERT/UPDATE >= 50, DELETE >= 80)
ALTER TABLE public.cadastro_aviarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "aviarios_all_policy" ON public.cadastro_aviarios;
DROP POLICY IF EXISTS "aviarios_select_policy" ON public.cadastro_aviarios;
DROP POLICY IF EXISTS "aviarios_insert_policy" ON public.cadastro_aviarios;
DROP POLICY IF EXISTS "aviarios_update_policy" ON public.cadastro_aviarios;
DROP POLICY IF EXISTS "aviarios_delete_policy" ON public.cadastro_aviarios;

CREATE POLICY "aviarios_select_policy"
ON public.cadastro_aviarios FOR SELECT TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 10
);

CREATE POLICY "aviarios_insert_policy"
ON public.cadastro_aviarios FOR INSERT TO authenticated
WITH CHECK (
    empresa_id IS NOT NULL
    AND public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
);

CREATE POLICY "aviarios_update_policy"
ON public.cadastro_aviarios FOR UPDATE TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
)
WITH CHECK (
    empresa_id IS NOT NULL
    AND public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
);

CREATE POLICY "aviarios_delete_policy"
ON public.cadastro_aviarios FOR DELETE TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 80
);

-- 8. Políticas RLS para tecnicos (SELECT >= 10, INSERT/UPDATE >= 50, DELETE >= 80)
ALTER TABLE public.tecnicos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tecnicos_all_policy" ON public.tecnicos;
DROP POLICY IF EXISTS "tecnicos_select_policy" ON public.tecnicos;
DROP POLICY IF EXISTS "tecnicos_insert_policy" ON public.tecnicos;
DROP POLICY IF EXISTS "tecnicos_update_policy" ON public.tecnicos;
DROP POLICY IF EXISTS "tecnicos_delete_policy" ON public.tecnicos;

CREATE POLICY "tecnicos_select_policy"
ON public.tecnicos FOR SELECT TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 10
);

CREATE POLICY "tecnicos_insert_policy"
ON public.tecnicos FOR INSERT TO authenticated
WITH CHECK (
    empresa_id IS NOT NULL
    AND public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
);

CREATE POLICY "tecnicos_update_policy"
ON public.tecnicos FOR UPDATE TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
)
WITH CHECK (
    empresa_id IS NOT NULL
    AND public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 50
);

CREATE POLICY "tecnicos_delete_policy"
ON public.tecnicos FOR DELETE TO authenticated
USING (
    public.get_my_ficha_cadastral_level(empresa_id, unidade) >= 80
);
