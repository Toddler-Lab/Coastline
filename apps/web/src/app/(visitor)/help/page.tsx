import type { Metadata } from 'next';
import { HelpHub } from '@/components/help/help-hub';
import { PageHeader } from '@/components/shell/page-header';
import { Container } from '@/components/ui/container';
import { getI18n } from '@/lib/i18n-server';
import { translate } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'help.title') };
}

/** The national help centre; destination and spot help render the same hub, scoped. */
export default async function HelpPage() {
  const { lang, m } = await getI18n();
  return (
    <Container className="max-w-3xl pb-24">
      <PageHeader title={m('help.title')} subtitle={m('help.subtitle')} />
      <HelpHub lang={lang} />
    </Container>
  );
}
