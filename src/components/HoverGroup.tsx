import { useRef, useState, type FocusEvent, type HTMLAttributes, type PointerEvent, type ReactNode } from 'react'

type Highlight = { x: number; y: number; width: number; height: number; radius: string }
type Props = HTMLAttributes<HTMLElement> & { as?: 'nav' | 'div'; children: ReactNode }

export function HoverGroup({ as: Tag = 'div', className = '', children, ...props }: Props) {
  const group = useRef<HTMLElement>(null)
  const [highlight, setHighlight] = useState<Highlight | null>(null)
  const [visible, setVisible] = useState(false)

  function highlightTarget(target: EventTarget | null) {
    if (!(target instanceof Element) || !group.current) return
    const item = target.closest<HTMLElement>('button:not(:disabled), select:not(:disabled), [data-hover-highlight]')
    if (!item || !group.current.contains(item)) return
    const bounds = item.getBoundingClientRect()
    const parent = group.current.getBoundingClientRect()
    setHighlight({ x: bounds.left - parent.left, y: bounds.top - parent.top, width: bounds.width, height: bounds.height, radius: getComputedStyle(item).borderRadius })
    setVisible(true)
  }
  function onPointerOver(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'touch') highlightTarget(event.target)
  }
  function onFocus(event: FocusEvent<HTMLElement>) { highlightTarget(event.target) }
  function onBlur(event: FocusEvent<HTMLElement>) {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setVisible(false)
  }

  return <Tag ref={node => { group.current = node }} className={`hover-group ${className}`} {...props} onPointerOver={onPointerOver} onPointerLeave={() => setVisible(false)} onFocus={onFocus} onBlur={onBlur}>
    <span aria-hidden="true" className="hover-group-indicator" style={highlight ? { transform: `translate(${highlight.x}px, ${highlight.y}px)`, width: highlight.width, height: highlight.height, borderRadius: highlight.radius, opacity: visible ? 1 : 0 } : undefined}/>
    {children}
  </Tag>
}
