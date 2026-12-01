import { lazy, Suspense } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import ExecutiveAssessmentPreview from '@/pages/ExecutiveAssessmentPreview';

const InternalReview = import.meta.env.DEV ? lazy(() => import('../pages/InternalAssessmentReview')) : null;

const InternalBriefing = lazy(() => import('../pages/InternalBriefingDownload'));

function ExecutiveRoute() {
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('briefingInterno')) return <Suspense fallback={<p>Preparando briefing interno…</p>}><InternalBriefing /></Suspense>;
  if (import.meta.env.DEV && InternalReview && new URLSearchParams(window.location.search).get('revisao') === '1') {
    return <Suspense fallback={<p>Preparando prévia interna…</p>}><InternalReview /></Suspense>;
  }
  return <ExecutiveAssessmentPreview />;
}

const title = 'Diagnóstico Executivo | Concierge Security Assessment';
const description = 'Preview local de um diagnóstico executivo rápido de segurança para empresários, diretores e gestores.';

export const Route = createFileRoute('/executive')({
  ssr: false,
  head: () => ({
    meta: [
      { title },
      { name: 'description', content: description },
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: ExecutiveRoute,
});
