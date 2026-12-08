COMMENT ON TABLE public.business_day_links IS 'DEPRECATED: tela de link público para receber o texto do mês não será usada; entradas passam a ser pelo painel.';
REVOKE EXECUTE ON FUNCTION public.read_business_day_link(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.read_business_day_link(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.write_business_day_text(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.write_business_day_text(uuid, text) TO authenticated, service_role;