import { lazy, Suspense, type ComponentProps } from 'react'

const OcrMarkdown = lazy(() => import('./ocrMarkdown'))

export function MarkdownPreview(props: ComponentProps<typeof OcrMarkdown>) {
  return <Suspense fallback={<p role="status">{props.t('Loading preview…')}</p>}>
    <OcrMarkdown {...props}/>
  </Suspense>
}
