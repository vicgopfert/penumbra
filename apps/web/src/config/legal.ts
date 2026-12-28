export type LegalChange = { date: string; change: string };

// Da versão mais recente para a mais antiga: a data da primeira é a de vigência.
export type LegalHistory = [LegalChange, ...LegalChange[]];

export const legalConfig = {
  controllerName: 'Victor Gopfert Ferreira Figueiredo',
  contactEmail: 'penumbraindie@gmail.com',
  privacyHistory: [
    {
      date: '2026-12-28',
      change:
        'Ações nos cards das recomendações: os jogos ocultados com "Não me interessa" na biblioteca e, nas métricas de uso, o "Já joguei" (sem a nota), o "Não me interessa" e o "Desfazer". A permissão das métricas de uso passou a guardar a versão do texto aceito; quem aceitou o texto anterior vê a pergunta de novo, e até responder vale o texto anterior, sem essas ações.',
    },
    {
      date: '2026-11-30',
      change:
        'Experimentar sem conta: as escolhas, que não são gravadas, o limite de prévias por IP e as métricas da página.',
    },
    {
      date: '2026-11-30',
      change:
        'Métricas de uso: os cliques nas chamadas e nas prévias da página inicial e a página em que cada lista de recomendações apareceu.',
    },
    {
      date: '2026-11-30',
      change:
        'Capturas de tela e artes da IGDB nas fichas e os vídeos do YouTube, que só carregam no clique.',
    },
    {
      date: '2026-11-26',
      change:
        'Exclusão da conta no perfil, com o aviso por e-mail e a contagem das exclusões só pela data.',
    },
    {
      date: '2026-11-25',
      change:
        'Métricas de uso: registros anônimos sem conta, ligados à conta só com a sua permissão, e o limite de envio por IP.',
    },
    { date: '2026-11-24', change: 'Primeira versão.' },
  ] as LegalHistory,
  termsHistory: [
    { date: '2026-11-26', change: 'Exclusão da conta no perfil.' },
    { date: '2026-11-24', change: 'Primeira versão.' },
  ] as LegalHistory,
};
