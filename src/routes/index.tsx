import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Presença de Estagiários — Vale-Transporte" },
      { name: "description", content: "Controle de dias de presença de estagiários para cálculo do vale-transporte." },
      { property: "og:title", content: "Presença de Estagiários — Vale-Transporte" },
      { property: "og:description", content: "Controle de dias de presença de estagiários para cálculo do vale-transporte." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/painel" });
  },
});
