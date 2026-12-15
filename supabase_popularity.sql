-- ============================================================================
-- LUNA VIVA BEAUTY - ALGORITMO "FAVORITOS DE LUNA" (POPULARIDAD EN VIVO)
-- Ejecutar una vez en: Supabase Dashboard > SQL Editor > New query > Run
-- ============================================================================

-- 1. Tabla liviana de popularidad por producto
CREATE TABLE IF NOT EXISTS public.product_popularity (
  "product_id" TEXT PRIMARY KEY,
  "clicks" INTEGER NOT NULL DEFAULT 0,
  "cart_adds" INTEGER NOT NULL DEFAULT 0,
  "purchases" INTEGER NOT NULL DEFAULT 0,
  "score" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice para consultar el Top al instante
CREATE INDEX IF NOT EXISTS idx_product_popularity_score
  ON public.product_popularity ("score" DESC);

-- 2. Seguridad RLS: lectura pública para mostrar Favoritos, escritura solo por RPC
ALTER TABLE public.product_popularity ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura publica product_popularity" ON public.product_popularity;
CREATE POLICY "Lectura publica product_popularity"
  ON public.product_popularity
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 3. Función RPC atómica para sumar puntos por clic (+1), carrito (+4) o compra (+6)
CREATE OR REPLACE FUNCTION public.track_product_event(
  p_product_id TEXT,
  p_event_type TEXT DEFAULT 'click'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clicks INTEGER := 0;
  v_carts  INTEGER := 0;
  v_buys   INTEGER := 0;
  v_points INTEGER := 0;
BEGIN
  IF p_product_id IS NULL OR length(trim(p_product_id)) = 0 THEN
    RETURN;
  END IF;

  IF p_event_type = 'click' THEN
    v_clicks := 1;
    v_points := 1;
  ELSIF p_event_type = 'cart_add' THEN
    v_carts := 1;
    v_points := 4;
  ELSIF p_event_type = 'purchase' THEN
    v_buys := 1;
    v_points := 6;
  ELSE
    RETURN;
  END IF;

  INSERT INTO public.product_popularity ("product_id", "clicks", "cart_adds", "purchases", "score", "updated_at")
  VALUES (trim(p_product_id), v_clicks, v_carts, v_buys, v_points, NOW())
  ON CONFLICT ("product_id") DO UPDATE
  SET
    "clicks"     = public.product_popularity."clicks" + EXCLUDED."clicks",
    "cart_adds"  = public.product_popularity."cart_adds" + EXCLUDED."cart_adds",
    "purchases"  = public.product_popularity."purchases" + EXCLUDED."purchases",
    "score"      = public.product_popularity."score" + EXCLUDED."score",
    "updated_at" = NOW();
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_product_event(TEXT, TEXT) TO anon, authenticated;

-- 4. Semilla inicial con las ventas reales ya registradas en el inventario/POS
INSERT INTO public.product_popularity ("product_id", "purchases", "score", "updated_at")
SELECT
  pid,
  SUM(qty)::INTEGER AS purchases,
  (SUM(qty) * 3)::INTEGER AS score,
  NOW()
FROM (
  SELECT
    COALESCE(NULLIF(trim(item->>'productId'), ''), NULLIF(trim(item->>'id'), '')) AS pid,
    GREATEST(1, COALESCE((item->>'quantity')::INTEGER, 1)) AS qty
  FROM public.sales s,
       LATERAL jsonb_array_elements(COALESCE(s."items", '[]'::jsonb)) AS item
) sub
WHERE pid IS NOT NULL
GROUP BY pid
ON CONFLICT ("product_id") DO NOTHING;
