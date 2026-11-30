import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { legalConfig } from '@/config/legal';
import PrivacyPage from './page';

describe('PrivacyPage', () => {
  it('mostra o título e a data de vigência da última versão', () => {
    render(<PrivacyPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Política de privacidade' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Em vigor desde 30 de novembro de 2026.')).toBeInTheDocument();
  });

  it('diz que as imagens vêm da IGDB e que o YouTube só carrega no clique', () => {
    render(<PrivacyPage />);

    const thirdParties = screen.getByRole('region', {
      name: 'O que o seu navegador busca em outros sites',
    });
    expect(thirdParties).toHaveTextContent('as capturas de tela e as artes dos jogos');
    expect(thirdParties).toHaveTextContent(
      'o player só aparece depois que você clica para assistir',
    );
  });

  it('nas métricas de uso, cita os cliques da página inicial e a página de cada lista', () => {
    render(<PrivacyPage />);

    const metrics = screen.getByRole('region', { name: 'Que dados guardamos' });
    expect(metrics).toHaveTextContent('a página em que a lista apareceu');
    expect(metrics).toHaveTextContent(
      'os cliques nas chamadas e nas prévias da página inicial, só com o destino do clique',
    );
  });

  it('diz que as escolhas do experimentar não são gravadas e limita as prévias por IP', () => {
    render(<PrivacyPage />);

    const data = screen.getByRole('region', { name: 'Que dados guardamos' });
    expect(data).toHaveTextContent('Não são gravadas no banco.');
    expect(data).toHaveTextContent('a 20 prévias por minuto vindos do mesmo endereço');
    expect(data).toHaveTextContent('cada prévia mostrada com o modo e só a quantidade de jogos');
    expect(screen.getByRole('region', { name: 'Cookies' })).toHaveTextContent(
      'na página de experimentar, as suas escolhas',
    );
  });

  it('identifica o controlador e dá o contato', () => {
    render(<PrivacyPage />);

    expect(screen.getByText(new RegExp(legalConfig.controllerName))).toBeInTheDocument();
    for (const link of screen.getAllByRole('link', { name: legalConfig.contactEmail })) {
      expect(link).toHaveAttribute('href', `mailto:${legalConfig.contactEmail}`);
    }
  });

  it('descreve cada grupo de dados com o quê, para quê, base legal e prazo', () => {
    render(<PrivacyPage />);

    for (const id of [
      'conta',
      'biblioteca',
      'sessao',
      'links-por-email',
      'experimentar',
      'metricas-de-uso',
      'limite-das-metricas',
      'pedidos-ao-contato',
    ]) {
      expect(document.getElementById(id)).not.toBeNull();
    }
    expect(screen.getAllByText('Base legal')).toHaveLength(9);
    expect(screen.getAllByText('Por quanto tempo')).toHaveLength(9);
  });

  it('cobre provedores, transferência internacional, direitos e as capas da IGDB', () => {
    render(<PrivacyPage />);

    for (const name of [
      'Com quem os dados são compartilhados',
      'Transferência para fora do Brasil',
      'Seus direitos',
      'O que o seu navegador busca em outros sites',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByText(/images\.igdb\.com/)).toBeInTheDocument();
    expect(screen.getByText(/art\. 33, IX/)).toBeInTheDocument();
  });
});
