CREATE TABLE public.business_day_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  year_month text NOT NULL CHECK (year_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  submitted_text text,
  submitted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, year_month)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_day_links TO authenticated;
GRANT ALL ON public.business_day_links TO service_role;

ALTER TABLE public.business_day_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read text links" ON public.business_day_links
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Owners create text links" ON public.business_day_links
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Owners update text links" ON public.business_day_links
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Owners delete text links" ON public.business_day_links
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.read_business_day_link(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE l public.business_day_links;
BEGIN
  SELECT * INTO l FROM public.business_day_links WHERE token = p_token;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('yearMonth', l.year_month, 'text', l.submitted_text);
END; $function$;

CREATE OR REPLACE FUNCTION public.write_business_day_text(p_token uuid, p_text text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE l public.business_day_links; body text;
BEGIN
  SELECT * INTO l FROM public.business_day_links WHERE token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Link inválido ou revogado.' USING ERRCODE = '22023'; END IF;
  body := btrim(coalesce(p_text, ''));
  IF length(body) < 3 OR length(body) > 4000 THEN RAISE EXCEPTION 'Texto inválido.' USING ERRCODE = '22023'; END IF;
  UPDATE public.business_day_links SET submitted_text = body, submitted_at = now() WHERE id = l.id;
END; $function$;

REVOKE EXECUTE ON FUNCTION public.read_business_day_link(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.read_business_day_link(uuid) TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.write_business_day_text(uuid, text) FROM public;
GRANT EXECUTE ON FUNCTION public.write_business_day_text(uuid, text) TO anon, authenticated, service_role;