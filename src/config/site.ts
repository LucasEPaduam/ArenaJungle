/**
 * CONTEÚDO DO SITE — tudo que está como [PREENCHER] são marcadores provisórios.
 * Troque aqui e o site inteiro atualiza (landing, rodapé, mensagens).
 */
export const SITE = {
  name: "Arena Jungle",
  tagline: "Treino • Foco • Evolução",
  legalName: "[PREENCHER: razão social]",
  cnpj: "[PREENCHER: CNPJ]",
  address: "[PREENCHER: endereço da Arena e cidade]",
  /** somente dígitos com DDI. Ex.: 5592999999999 */
  whatsapp: "5592000000000",
  whatsappLabel: "(92) 0 0000-0000",
  email: "[PREENCHER: e-mail de contato]",
  lgpdEmail: "[PREENCHER: e-mail do encarregado de dados (LGPD)]",
  instagram: "https://instagram.com/",
  instagramHandle: "@arenajungle",
  mapsUrl: "",
  trialMessage: "Olá! Quero agendar uma aula experimental na Arena Jungle.",
} as const;

export const WA = (text: string = SITE.trialMessage) => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;

export const BENEFITS = [
  "Fortalecimento corporal", "Força e potência", "Redução de gordura", "Condicionamento cardiorrespiratório",
  "Menos estresse", "Mais energia e disposição", "Treino com acompanhamento", "Comunidade que puxa você pra frente",
];

export const MODALITIES = [
  { title: "Treino em grupo", tags: ["Funcional", "Força", "Condicionamento"], text: "Aulas conduzidas por coaches, com escala para cada nível. 3x ou 5x por semana.", plan: "MENSAL 3X" },
  { title: "Kids", tags: ["Menores de 18", "Ter e Qui"], text: "Movimento, coordenação e diversão em turma própria, com acompanhamento de perto.", plan: "KIDS" },
  { title: "Adapt+", tags: ["Lesão", "Retorno ao treino", "Seg e Qua"], text: "Para quem tem dificuldade ou lesão: treino adaptado, seguro e progressivo.", plan: "ADAPT+" },
];

export const SCHEDULE = {
  note: "[PREENCHER: grade real de horários]",
  days: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  slots: [
    { time: "06:00", days: [1, 1, 1, 1, 1, 0] },
    { time: "07:00", days: [1, 1, 1, 1, 1, 1] },
    { time: "12:00", days: [1, 0, 1, 0, 1, 0] },
    { time: "17:30", days: [0, 2, 0, 2, 0, 0] }, // 2 = Kids
    { time: "18:30", days: [1, 1, 1, 1, 1, 0] },
    { time: "19:30", days: [1, 1, 1, 1, 1, 0] },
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
  { q: "Menores de idade podem treinar?", a: "Sim, na turma Kids (terça e quinta). O cadastro é feito com os dados do responsável legal." },
  { q: "Como funciona o pagamento?", a: "Por Pix, dinheiro, crédito ou débito na recepção. O vencimento é sempre no mesmo dia do mês em que você entrou, e você acompanha tudo na sua área do aluno." },
  { q: "O que é a taxa de matrícula?", a: "Uma taxa única cobrada apenas no primeiro pagamento." },
];

export const NUMBERS = [
  { value: "[0]", label: "[PREENCHER: vidas impactadas]" },
  { value: "[0]", label: "[PREENCHER: anos de experiência]" },
  { value: "[0]", label: "[PREENCHER: alunos ativos]" },
];
