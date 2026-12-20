import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import { createElement, memo, type HTMLAttributes } from 'react'
import type { Components, ExtraProps } from 'react-markdown'
import type { TranslationKey } from '../lib/i18n'
import { findSourceLocation, type OcrSourceLocation } from './ocrSourceLocation'
import { OcrResultImage } from './OcrResultImage'

const MARKDOWN_SCHEMA = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-./, 'math-inline', 'math-display']],
  },
}

type SourceTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'li' | 'pre' | 'table' | 'small'

function sourceBlock(
  Tag: SourceTag,
  locations: OcrSourceLocation[] | undefined,
  locate: (location: OcrSourceLocation) => void,
  label: string,
) {
  return function SourceBlock({ node, ...props }: HTMLAttributes<HTMLElement> & ExtraProps) {
    const start = node?.position?.start.offset
    const end = node?.position?.end.offset
    const location = locations && start !== undefined && end !== undefined
      ? findSourceLocation(locations, start, end) : undefined
    if (!location) return createElement(Tag, props)
    const interactive: HTMLAttributes<HTMLElement> & { 'data-ocr-source': string } = {
      ...props,
      'data-ocr-source': '',
      'aria-description': label,
      tabIndex: 0,
      title: label,
      onClick: event => {
        if (event.target instanceof Element && event.target.closest('a, button')) return
        if (window.getSelection()?.toString().trim()) return
        event.stopPropagation()
        locate(location)
      },
      onKeyDown: event => {
        if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        event.stopPropagation()
        locate(location)
      },
    }
    return createElement(Tag, interactive)
  }
}

function ocrMarkdownComponents(
  locations: OcrSourceLocation[] | undefined,
  imageUrls: Record<string, string> | undefined,
  locate: (location: OcrSourceLocation) => void,
  t: (key: TranslationKey) => string,
): Components {
  const block = (tag: SourceTag) => sourceBlock(tag, locations, locate, t('Show this text in the original PDF'))
  return {
    h1: block('h1'), h2: block('h2'), h3: block('h3'), h4: block('h4'),
    h5: block('h5'), h6: block('h6'), p: block('p'), li: block('li'),
    pre: block('pre'), table: block('table'), small: block('small'),
    img: ({ alt, src }) => {
      const name = typeof src === 'string' ? src.replace(/^\.\//, '') : ''
      return <OcrResultImage alt={alt || t('OCR image')} path={imageUrls?.[name]} />
    },
    a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
  }
}

type PreviewProps = {
  content: string
  locations?: OcrSourceLocation[]
  imageUrls?: Record<string, string>
  locate: (location: OcrSourceLocation) => void
  t: (key: TranslationKey) => string
}

export default memo(function OcrMarkdown({ content, locations, imageUrls, locate, t }: PreviewProps) {
  return <Markdown remarkPlugins={[remarkGfm, remarkMath]}
    rehypePlugins={[rehypeRaw, [rehypeSanitize, MARKDOWN_SCHEMA], rehypeKatex]}
    components={ocrMarkdownComponents(locations, imageUrls, locate, t)}>{content}</Markdown>
})
