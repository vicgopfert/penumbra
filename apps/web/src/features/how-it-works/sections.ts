export const HOW_IT_WORKS_PATH = '/como-funciona';

// As seções da página, na ordem; o sumário e os títulos usam a mesma lista.
export const HOW_IT_WORKS_SECTIONS = [
  { id: 'criterio', title: 'O que entra no catálogo' },
  { id: 'grandes-empresas', title: 'Grandes empresas' },
  { id: 'estudios-controlados', title: 'Estúdios controlados' },
  { id: 'excecoes', title: 'Exceções' },
  { id: 'neutralidade', title: 'Neutralidade' },
  { id: 'recomendacoes', title: 'Como a lista é montada' },
  { id: 'semelhantes', title: 'Jogos semelhantes' },
  { id: 'dados', title: 'De onde vêm os dados' },
] as const;

export type HowItWorksSectionId = (typeof HOW_IT_WORKS_SECTIONS)[number]['id'];

export const sectionTitle = (id: HowItWorksSectionId) =>
  HOW_IT_WORKS_SECTIONS.find((section) => section.id === id)!.title;
