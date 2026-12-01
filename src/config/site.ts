/**
 * CONTEÚDO DO SITE — tudo que está como [PREENCHER] são marcadores provisórios.
 * Troque aqui e o site inteiro atualiza (landing, rodapé, mensagens).
 */
export const SITE = {
  name: "Arena Jungle",
  tagline: "Treino • Foco • Evolução",
  legalName: "Arena Jungle",
  cnpj: "69.225.000/0001-96",
  address: "Rua B-5 - Novo Aleixo, Manaus - AM",
  /** somente dígitos com DDI. Ex.: 5592999999999 */
  whatsapp: "5592985949927",
  whatsappLabel: "(92) 9 8594-9927",
  email: "Arena.junglecross@gmail.com",
  lgpdEmail: "Arena.junglecross@gmail.com",
  instagram: "https://instagram.com/arenajunglee",
  instagramHandle: "@arenajunglee",
  mapsUrl: "https://share.google/elDz40Uk3QH1dUtgf",
  /** ponto exato do mapa incorporado: "latitude,longitude" */
  mapsCoords: "-3.0510372709940397, -59.98284889547484",
  trialMessage: "Olá! Quero agendar uma aula experimental na Arena Jungle.",
} as const;

export const WA = (text: string = SITE.trialMessage) => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;

/**
 * Mapa incorporado na landing. O link de compartilhamento (mapsUrl) não pode ser exibido dentro do site,
 * por isso o mapa é montado a partir das coordenadas (SITE.mapsCoords).
 */
export const MAP_EMBED_URL = `https://www.google.com/maps?q=${encodeURIComponent(SITE.mapsCoords)}&z=17&hl=pt-BR&output=embed`;

/** MODELO do aviso do plano semestral, exibido no cadastro. Revisar com advogado(a) antes de usar. */
export const SEMESTRAL_NOTICE =
  "O plano semestral tem desconto em relação ao plano mensal, e a cobrança continua sendo mês a mês. " +
  "Se você deixar de pagar ou desistir antes de completar os 6 meses, será necessário ressarcir o desconto recebido " +
  "e pagar proporcionalmente o tempo utilizado pelo valor cheio. Dúvidas? Fale com a equipe pelo WhatsApp.";

export const BENEFITS = [
  "Crosstraining", "Treino adaptado", "Comunidade que puxa você", "Ambiente acolhedor",
  "Evolução individual", "+ Energia e disposição",
];

export const MODALITIES = [
  { title: "Crostraining", tags: ["Funcional", "Força", "Condicionamento"], text: "Treinamento dinâmico que combina força, resistência e condicionamento,  respeitando o nível e a evolução de cada pessoa. 3x ou 5x por semana .", plan: "MENSAL 3X" },
  { title: "Kids", tags: ["De 04 à 10 anos", "Ter e Qui"], text: "Atividades que estimulam a coordenação, a força e as habilidades motoras, respeitando cada fase da infância.", plan: "KIDS" },
  { title: "Adapt+", tags: ["Lesão", "Retorno ao treino", "Seg e Qua"], text: "Treinamento com atenção mais individualizada e adaptações específicas respeitando as necessidades, limitações e particularidades de cada pessoa.", plan: "ADAPT+" },
];

/** Código de cada célula da grade: 0 sem aula · 1 Cross Training · 2 Cross Kids · 3 Adapt+ · 4 Jungle Aulão */
export type SlotCode = 0 | 1 | 2 | 3 | 4;

export const SCHEDULE: {
  note: string;
  days: string[];
  slots: { time: string; period?: "Manhã" | "Tarde" | "Noite"; days: SlotCode[] }[];
} = {
  note: "Horários sujeitos a alteração. Confirme com a recepção.",
  days: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  slots: [
    { time: "06:15", period: "Manhã", days: [1, 1, 1, 1, 1, 0] },
    { time: "07:15", days: [1, 1, 1, 1, 1, 0] },
    { time: "08:15", days: [1, 1, 1, 1, 1, 0] },
    { time: "09:15", days: [3, 2, 3, 2, 0, 4] },
    { time: "15:00", period: "Tarde", days: [3, 2, 3, 2, 0, 0] },
    { time: "16:00", days: [1, 1, 1, 1, 1, 0] },
    { time: "17:00", days: [1, 1, 1, 1, 1, 0] },
    { time: "18:00", period: "Noite", days: [1, 1, 1, 1, 1, 0] },
    { time: "19:00", days: [1, 1, 1, 1, 1, 0] },
    { time: "20:00", days: [1, 1, 1, 1, 1, 0] },
  ],
};

export const TESTIMONIALS = [
  { name: "[PREENCHER: nome do aluno]", text: "[PREENCHER: depoimento real. Peça autorização por escrito antes de publicar.]" },
  { name: "[PREENCHER: nome do aluno]", text: "[PREENCHER: depoimento real.]" },
  { name: "[PREENCHER: nome do aluno]", text: "[PREENCHER: depoimento real.]" },
];

export const FAQ = [
  { q: "Preciso ter experiência para começar?", a: "Não. Todo treino tem escala para o seu nível, e o coach acompanha a sua evolução desde a primeira aula." },
  { q: "Tenho uma lesão. Posso treinar?", a: "Pode. O plano Adapt+ foi criado para quem tem dificuldade ou lesão. Conte tudo na ficha de matrícula para montarmos o melhor caminho." },
  { q: "Menores de idade podem treinar?", a: "Sim, na turma Kids (terça e quinta). O responsável preenche a ficha e cadastra o menor como dependente." },
  { q: "Como funciona o pagamento?", a: "Por Pix, dinheiro, crédito ou débito na recepção. O vencimento é sempre no mesmo dia do mês em que você entrou, e você acompanha tudo na sua área do aluno." },
  { q: "O que é a taxa de matrícula?", a: "Uma taxa única cobrada apenas no primeiro pagamento." },
];

export const NUMBERS = [
  { value: "[0]", label: "[PREENCHER: vidas impactadas]" },
  { value: "[0]", label: "[PREENCHER: anos de experiência]" },
  { value: "[0]", label: "[PREENCHER: alunos ativos]" },
];
