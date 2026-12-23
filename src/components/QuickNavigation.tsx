import { useEffect, useRef, useState, type ElementType, type PointerEvent as ReactPointerEvent } from 'react'
import { Boxes, Check, ChevronLeft, ChevronRight, CircleHelp, FileText, FlaskConical, LayoutDashboard, LayoutGrid, MessageSquare, Network, Pin, ScanText, Settings, ShieldCheck } from 'lucide-react'
import type { TranslationKey } from '../lib/i18n'
import { HoverGroup } from './HoverGroup'

export type WorkspacePage = 'chat' | 'documents' | 'dashboard' | 'ocr' | 'access' | 'graph' | 'erp' | 'evaluation'
type FeatureId = WorkspacePage | 'settings' | 'help'
type Feature = { id: FeatureId; label: TranslationKey; icon: ElementType }
type Translator = (key: TranslationKey) => string

const FEATURES: readonly Feature[] = [
  { id: 'dashboard', label: 'Workspace overview', icon: LayoutDashboard },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'documents', label: 'Document management', icon: FileText },
  { id: 'ocr', label: 'OCR workspace', icon: ScanText },
  { id: 'access', label: 'Access Management', icon: ShieldCheck },
  { id: 'graph', label: 'Knowledge Graph', icon: Network },
  { id: 'erp', label: 'ERP', icon: Boxes },
  { id: 'evaluation', label: 'Evaluation', icon: FlaskConical },
  { id: 'settings', label: 'Account settings', icon: Settings },
  { id: 'help', label: 'Help', icon: CircleHelp },
]
const DEFAULT_PINNED: FeatureId[] = ['dashboard', 'chat', 'documents', 'ocr', 'graph']
const STORAGE_KEY = 'eke-ops-quick-features-v2'

function readPinned(): FeatureId[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('eke-ops-quick-features-v1')
    if (raw === null) return DEFAULT_PINNED
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return DEFAULT_PINNED
    const known = new Set<string>(FEATURES.map(feature => feature.id))
    return [...new Set(value.map(id => id === 'knowledge-chat' ? 'chat' : id).filter((id): id is FeatureId => typeof id === 'string' && known.has(id)))]
  } catch { return DEFAULT_PINNED }
}

export function QuickNavigation({ page, t, onNavigate, onOpenSettings, onOpenHelp }: {
  page: WorkspacePage
  t: Translator
  onNavigate: (page: WorkspacePage) => void
  onOpenSettings: () => void
  onOpenHelp: () => void
}) {
  const [pinned, setPinned] = useState<FeatureId[]>(readPinned)
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const drag = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const [scrollState, setScrollState] = useState({ overflow: false, left: false, right: false })
  const [dragging, setDragging] = useState(false)
  function updateScroll() {
    const el = scroller.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setScrollState({ overflow: max > 1, left: el.scrollLeft > 1, right: el.scrollLeft < max - 1 })
  }
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    updateScroll()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateScroll)
    observer?.observe(el)
    if (el.firstElementChild) observer?.observe(el.firstElementChild)
    window.addEventListener('resize', updateScroll)
    return () => { observer?.disconnect(); window.removeEventListener('resize', updateScroll) }
  }, [pinned])
  function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !scroller.current) return
    suppressClick.current = false
    drag.current = { startX: event.clientX, scrollLeft: scroller.current.scrollLeft, moved: false }
  }
  function moveDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const state = drag.current
    const el = scroller.current
    if (!state || !el) return
    const distance = event.clientX - state.startX
    if (!state.moved && Math.abs(distance) > 5) {
      state.moved = true
      el.setPointerCapture(event.pointerId)
      setDragging(true)
    }
    if (state.moved) { event.preventDefault(); el.scrollLeft = state.scrollLeft - distance }
  }
  function endDrag() {
    if (drag.current?.moved) suppressClick.current = true
    drag.current = null
    setDragging(false)
  }
  function scrollBy(direction: number) {
    scroller.current?.scrollBy({ left: direction * 120, behavior: 'smooth' })
  }
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(pinned)) } catch { /* Navigation still works for this session. */ } }, [pinned])
  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) { if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false) }
    function escape(event: KeyboardEvent) { if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus() } }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', escape) }
  }, [open])
  function activate(id: FeatureId) {
    setOpen(false)
    if (id === 'settings') onOpenSettings()
    else if (id === 'help') onOpenHelp()
    else onNavigate(id)
  }
  function togglePin(id: FeatureId) { setPinned(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]) }

  return <nav ref={root} className="top-navigation quick-navigation" aria-label={t('Main navigation')}>
    <button ref={trigger} type="button" className={'quick-menu-trigger ' + (open ? 'quick-menu-trigger-active' : '')} aria-label={t('All features')} aria-expanded={open} aria-haspopup="dialog" aria-controls="quick-features-menu" onClick={() => setOpen(value => !value)}><LayoutGrid size={19}/></button>
    <span className="quick-divider" aria-hidden="true"/>
    <div className="quick-scroll-wrap">
    {scrollState.overflow && scrollState.left && <button type="button" className="quick-arrow quick-arrow-left" aria-label={t('Scroll shortcuts left')} onClick={() => scrollBy(-1)}><ChevronLeft size={14}/></button>}
    <div ref={scroller} className={'quick-scroll' + (dragging ? ' quick-scroll-dragging' : '')} tabIndex={0} aria-label={t('Quick access shortcuts')} onScroll={updateScroll} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onDragStart={event => event.preventDefault()} onClickCapture={event => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false } }}>
      <HoverGroup className="quick-icons">
        {pinned.map(id => {
          const feature = FEATURES.find(item => item.id === id)
          if (!feature) return null
          const Icon = feature.icon
          return <button key={id} type="button" className={'feature-button has-tooltip ' + (id === page ? 'feature-active' : '')} title={t(feature.label)} aria-label={t(feature.label)} aria-current={id === page ? 'page' : undefined} onClick={() => activate(id)}><Icon size={20}/><span>{t(feature.label)}</span></button>
        })}
      </HoverGroup>
    </div>
    {scrollState.overflow && scrollState.right && <button type="button" className="quick-arrow quick-arrow-right" aria-label={t('Scroll shortcuts right')} onClick={() => scrollBy(1)}><ChevronRight size={14}/></button>}
    </div>
    {open && <div id="quick-features-menu" className="quick-menu" role="dialog" aria-label={t('All features')}>
      <div className="quick-menu-heading"><strong>{t('All features')}</strong></div>
      <div className="quick-menu-list">{FEATURES.map(feature => {
        const Icon = feature.icon
        const isPinned = pinned.includes(feature.id)
        return <div className="quick-menu-row" key={feature.id}><button type="button" className="quick-menu-open" onClick={() => activate(feature.id)}><span className="quick-menu-icon"><Icon size={16}/></span><span>{t(feature.label)}</span>{feature.id === page && <Check className="quick-current" size={15}/>}</button><button type="button" className={'quick-pin ' + (isPinned ? 'quick-pin-active' : '')} aria-label={`${t(isPinned ? 'Remove shortcut' : 'Add shortcut')}: ${t(feature.label)}`} aria-pressed={isPinned} title={t(isPinned ? 'Remove shortcut' : 'Add shortcut')} onClick={() => togglePin(feature.id)}><Pin size={15}/></button></div>
      })}</div>
    </div>}
  </nav>
}
