import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { BrandDefs } from '@/components/brand/eclipse';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { displayFont, sansFont } from '@/config/fonts';
import { siteConfig } from '@/config/site';
import { EmailConfirmationBanner } from '@/features/auth/email-confirmation-banner';
import { ConsentUpdateBanner } from '@/features/metrics/consent-update-banner';
import { cn } from '@/lib/utils';
import { Providers } from './providers';
import './globals.css';

// Sem canonical aqui: a página que não define o seu herdaria o da raiz.
export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: siteConfig.name, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
};

// A barra do navegador no celular acompanha o fundo do site.
export const viewport: Viewport = {
  themeColor: '#0d0d14',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={cn(displayFont.variable, sansFont.variable)}>
      <body className="flex min-h-dvh flex-col">
        <BrandDefs />
        <Providers>
          <SiteHeader />
          <EmailConfirmationBanner />
          <ConsentUpdateBanner />
          {children}
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
