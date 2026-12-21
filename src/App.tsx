import React, { useEffect, useId, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { ArrowDown, ArrowRight, BookOpen, Check, ChevronDown, CircleHelp, Eye, EyeOff, FileText, Languages, LogOut, Menu, MessageSquare, Moon, Network, LayoutDashboard, ScanText, Settings, Sun, ShieldCheck, Sparkles, UserRound, X } from 'lucide-react'
import { Button } from './components/ui/button'
import { Input } from './components/ui/input'
import { prompts, type AnswerMode } from './lib/chat'
import { useConversations } from './components/chat/useConversations'
import { useKnowledgeIdentity } from './components/knowledge/useKnowledgeIdentity'
import { CitationSource } from './components/knowledge/CitationSource'
import { WorkspaceDashboard } from './components/knowledge/WorkspaceDashboard'
import type { Citation } from './lib/knowledgeApi'
import { LANGUAGES, LANGUAGE_KEY, isLanguage, translate, type Language, type TranslationKey } from './lib/i18n'
import { ChatComposer, type ComposerHandle } from './components/chat/ChatComposer'
import { ChatHistory } from './components/chat/ChatHistory'
import { ConversationPanel } from './components/chat/ConversationPanel'
import { OcrWorkspace } from './components/OcrWorkspace'
import { DocumentLibrary } from './components/knowledge/DocumentLibrary'
import { AccessManagement } from './components/knowledge/AccessManagement'
import { KnowledgeGraphWorkspace } from './components/knowledge/KnowledgeGraphWorkspace'
import type { LibraryUpload } from './components/knowledge/DocumentUpload'
import { HoverGroup } from './components/HoverGroup'
import { QuickNavigation, type WorkspacePage } from './components/QuickNavigation'
import { AuthError, TOKEN_KEY, currentAccount, register, requestPasswordReset, resetPassword, signIn, signOut, type Account } from './lib/auth'
import './style.css'
import './studio.css'
import './galaxy.css'
import './light-text.css'
import './components/chat/chat.css'
import { Galaxy, MotionProvider, MotionToggle, useVisualEffects } from './components/Galaxy'
import { LoginRipple, loginOrigin, type RippleOrigin } from './components/LoginRipple'

type Translator = (key: TranslationKey) => string
function LanguageSwitch({ language, onChange }: { language: Language; onChange: (language: Language) => void }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const listId = useId()
  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) { if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false) }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])
  function choose(index: number) { onChange(LANGUAGES[index].code); setOpen(false) }
  return <div className="language-switch" ref={root}>
    <button type="button" className="language-trigger" role="combobox" aria-label="Language / Ngôn ngữ" aria-expanded={open} aria-controls={open ? listId : undefined} aria-activedescendant={open ? `${listId}-${active}` : undefined} aria-haspopup="listbox" onClick={() => { setActive(LANGUAGES.findIndex(item => item.code === language)); setOpen(value => !value) }} onKeyDown={event => {
      if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false) }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); const step = event.key === 'ArrowDown' ? 1 : -1; setActive(open ? (active + step + LANGUAGES.length) % LANGUAGES.length : LANGUAGES.findIndex(item => item.code === language)); setOpen(true) }
      else if (open && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); choose(active) }
      else if (event.key === 'Tab') setOpen(false)
    }}><span>{LANGUAGES.find(item => item.code === language)?.label}</span><ChevronDown size={14} aria-hidden="true"/></button>
    {open && <div id={listId} className="language-options" role="listbox" aria-label="Language / Ngôn ngữ">{LANGUAGES.map((option, index) => <div key={option.code} id={`${listId}-${index}`} className={'language-option' + (index === active ? ' language-option-active' : '')} role="option" aria-selected={option.code === language} lang={option.code} onPointerMove={() => setActive(index)} onMouseDown={event => event.preventDefault()} onClick={() => choose(index)}>{option.label}{option.code === language && <Check size={14} aria-hidden="true"/>}</div>)}</div>}
  </div>
}

function ThemeSwitch({ dark, onToggle, t }: { dark: boolean; onToggle: () => void; t: Translator }) {
  const label = t(dark ? 'Switch to light mode' : 'Switch to dark mode')
  return <button type="button" className="theme-toggle has-tooltip tooltip-right" aria-label={label} data-tooltip={label} onClick={onToggle}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
}

function Brand({ compact = false, t }: { compact?: boolean; t: Translator }) {
  return <div className="brand has-tooltip" tabIndex={0} aria-label={t('EKE Ops knowledge assistant')} data-tooltip={t('EKE Ops knowledge assistant')}><div className="brand-mark"><span>E</span><span className="brand-spark"><Sparkles size={9} aria-hidden="true"/></span></div>{!compact && <div><div className="brand-name">eke<span>ops</span><span className="brand-dot">.</span></div><div className="brand-sub">KNOWLEDGE ASSISTANT</div></div>}</div>
}
function Login({ onLogin, t, language, onLanguageChange, dark, onToggleTheme }: { onLogin: (account: Account, token: string, origin?: HTMLElement | null) => void; t: Translator; language: Language; onLanguageChange: (language: Language) => void; dark: boolean; onToggleTheme: () => void }) {
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('reset-password') || '')
  const [mode, setMode] = useState<'signin' | 'register' | 'setup' | 'forgot' | 'reset'>(() => resetToken ? 'reset' : 'signin')
  const [notice, setNotice] = useState<TranslationKey | null>(null)
  useEffect(() => { if (resetToken && window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search) }, [])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<TranslationKey | null>(null)
  const [busy, setBusy] = useState(false)
  const [registered, setRegistered] = useState(false)
  function errorMessage(cause: unknown): TranslationKey {
    if (cause instanceof AuthError && cause.status === 409) return 'This account already exists. Please sign in.'
    if (cause instanceof AuthError && cause.status === 401) return 'Invalid email or password.'
    if (cause instanceof AuthError && cause.status === 422) return 'Check your email and use at least 8 characters for the password.'
    return 'Unable to connect to the authentication service.'
  }
  async function handleAuth(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    if (mode === 'register') {
      if (password !== confirmation) { setError('Passwords do not match.'); return }
      if (password.length < 8) { setError('Check your email and use at least 8 characters for the password.'); return }
      setError(null); setRegistered(false); setMode('setup'); return
    }
    const submit = event.currentTarget.querySelector<HTMLButtonElement>('button[type="submit"]')
    setBusy(true); setError(null)
    try {
      const result = await signIn(email.trim().toLowerCase(), password)
      setPassword(''); setConfirmation('')
      onLogin(result.user, result.access_token, submit)
    } catch (cause) { setError(errorMessage(cause)) } finally { setBusy(false) }
  }
  async function handleSetup(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true); setError(null)
    const normalized = email.trim().toLowerCase()
    const submit = event.currentTarget.querySelector<HTMLButtonElement>('button[type="submit"]')
    try {
      if (!registered) { await register(normalized, password, name.trim()); setRegistered(true) }
      const result = await signIn(normalized, password)
      setPassword(''); setConfirmation('')
      onLogin(result.user, result.access_token, submit)
    } catch (cause) { setError(errorMessage(cause)) } finally { setBusy(false) }
  }
  async function handleRecovery(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    setError(null)
    if (mode === 'reset') {
      if (password !== confirmation) { setError('Passwords do not match.'); return }
      if (password.length < 8) { setError('Check your email and use at least 8 characters for the password.'); return }
    }
    setBusy(true)
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(email.trim().toLowerCase())
        setNotice('If the account exists, check the local API log for the reset link.')
      } else {
        await resetPassword(resetToken, password)
        setResetToken(''); setPassword(''); setConfirmation(''); setMode('signin')
        setNotice('Your password has been updated. You can sign in now.')
      }
    } catch (cause) {
      setError(mode === 'reset' && cause instanceof AuthError && (cause.status === 400 || cause.status === 422) ? 'This reset link is invalid or has expired.' : 'Unable to connect to the authentication service.')
    } finally { setBusy(false) }
  }
  return <main className="login-page"><Galaxy/><div className="login-top"><Brand t={t}/><div className="login-controls"><MotionToggle t={t}/><ThemeSwitch dark={dark} onToggle={onToggleTheme} t={t}/><LanguageSwitch language={language} onChange={onLanguageChange}/></div><span className="login-top-tag"><span className="status-dot"/> {t('KNOWLEDGE WORKSPACE')}</span></div><div className="login-layout"><section className="login-story"><div className="eyebrow"><span className="tiny-line"/> {t('KNOWLEDGE, WITHIN REACH')}</div><h1>{t('The information you need.')}<br/><em>{t('The moment you ask.')}</em></h1><p>{t('A place to explore knowledge, find answers, and spark new ideas.')}</p><div className="login-quote"><div className="quote-icon"><Sparkles size={20}/></div><div><strong>{t('Less searching. More understanding.')}</strong><span>{t('A knowledge assistant for everyday questions.')}</span></div></div></section><section className="login-panel"><div className="login-card"><span className="login-icon"><Sparkles size={21}/></span><div className="auth-mode-panel" key={mode}><div className="eyebrow">{t('START HERE')}</div><h2>{t(mode === 'forgot' ? 'Forgot password' : mode === 'reset' ? 'Reset password' : mode === 'setup' ? 'Set up your profile' : mode === 'signin' ? 'Welcome back' : 'Create account')}<span>.</span></h2><p>{t(mode === 'forgot' ? 'Enter your email to request a reset link.' : mode === 'reset' ? 'Choose a new password for your account.' : mode === 'setup' ? 'Choose your display name.' : mode === 'signin' ? 'Sign in to your account.' : 'Create your account.')}</p>
  {notice && <p className="auth-notice" role="status">{t(notice)}</p>}{mode === 'forgot' || mode === 'reset' ? <form onSubmit={handleRecovery}>{mode === 'forgot' ? <><label htmlFor="reset-email">{t('Email address')}</label><Input id="reset-email" type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} required autoFocus/></> : <><label htmlFor="reset-password">{t('New password')}</label><Input id="reset-password" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} minLength={8} maxLength={128} required autoFocus/><label className="auth-password-label" htmlFor="reset-confirm">{t('Confirm password')}</label><Input id="reset-confirm" type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required/></>}{error && <p className="auth-error" role="alert">{t(error)}</p>}<Button className="login-submit" type="submit" disabled={busy}>{t(mode === 'forgot' ? 'Request reset link' : 'Save new password')} <ArrowRight size={16}/></Button><button className="auth-back" type="button" onClick={() => { setMode('signin'); setNotice(null); setError(null); setPassword(''); setConfirmation(''); setResetToken('') }}>{t('Back to sign in')}</button></form> : mode !== 'setup' ? <><div className="auth-tabs" role="group" aria-label={t('Account')}><button type="button" aria-pressed={mode === 'signin'} onClick={() => { setMode('signin'); setError(null); setPassword(''); setConfirmation('') }}>{t('Sign in')}</button><button type="button" aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setError(null); setPassword(''); setConfirmation('') }}>{t('Create account')}</button></div><form onSubmit={handleAuth}><label htmlFor="auth-email">{t('Email address')}</label><Input id="auth-email" type="email" maxLength={254} value={email} onChange={event => { setEmail(event.target.value); setError(null) }} required/><label className="auth-password-label" htmlFor="auth-password">{t('Password')}</label><div className="password-input"><Input id="auth-password" type={showPassword ? 'text' : 'password'} value={password} onChange={event => { setPassword(event.target.value); setError(null) }} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required/><button type="button" aria-label={t(showPassword ? 'Hide password' : 'Show password')} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>{mode === 'register' && <><label className="auth-password-label" htmlFor="auth-confirm">{t('Confirm password')}</label><Input id="auth-confirm" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmation} onChange={event => { setConfirmation(event.target.value); setError(null) }} required/></>}{mode === 'signin' && <button className="forgot-password-link" type="button" onClick={() => { setMode('forgot'); setError(null); setNotice(null); setPassword(''); setConfirmation('') }}>{t('Forgot password?')}</button>}<p className="password-demo-note">{t('Use a password of at least 8 characters.')}</p>{error && <p className="auth-error" role="alert">{t(error)}</p>}<Button className="login-submit" type="submit" disabled={busy}>{t(mode === 'signin' ? 'Sign in' : 'Continue')} <ArrowRight size={16}/></Button></form></> : <form onSubmit={handleSetup}><label htmlFor="name">{t('Display name')}</label><Input id="name" placeholder={t('e.g. Alex Morgan')} value={name} onChange={event => setName(event.target.value)} maxLength={60} required autoFocus/>{error && <p className="auth-error" role="alert">{t(error)}</p>}<Button className="login-submit" type="submit" disabled={busy}>{t('Finish setup')} <ArrowRight size={16}/></Button><button className="auth-back" type="button" onClick={() => setMode('register')}>{t('Back')}</button></form>}</div>
</div><p className="login-footer">{t('Designed to keep knowledge within reach.')} <span className="decorative-spark"><Sparkles size={10} aria-hidden="true"/></span></p></section></div><div className="login-bottom"><span>© EKE OPS · KNOWLEDGE ASSISTANT</span><span>{t('DESIGNED FOR BETTER IDEAS')}</span></div></main>
}

export function App() {
  return <MotionProvider><WorkspaceApp/></MotionProvider>
}

function WorkspaceApp() {
  const effectsEnabled = useVisualEffects()
  const [ripple, setRipple] = useState<RippleOrigin | null>(null)
  const [recoveryKey, setRecoveryKey] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('reset-password') || '')
  const recoveryMode = !!recoveryKey
  useEffect(() => {
    function openResetLink() {
      const token = new URLSearchParams(window.location.hash.slice(1)).get('reset-password')
      if (token) setRecoveryKey(token)
    }
    window.addEventListener('hashchange', openResetLink)
    return () => window.removeEventListener('hashchange', openResetLink)
  }, [])
  const [dark, setDark] = useState(() => { try { return localStorage.getItem('eke-theme') === 'dark' } catch { return false } })
  const themeTransition = useRef(false)
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); try { localStorage.setItem('eke-theme', dark ? 'dark' : 'light') } catch { /* Theme still works for this session. */ } }, [dark])
  const toggleTheme = () => {
    if (themeTransition.current) return
    const change = () => flushSync(() => { document.documentElement.classList.toggle('dark', !dark); setDark(!dark) })
    if (typeof document.startViewTransition === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      themeTransition.current = true
      document.documentElement.classList.add('theme-revealing')
      document.documentElement.classList.toggle('theme-closing', !dark)
      document.startViewTransition(change).finished.catch(() => {}).finally(() => {
        document.documentElement.classList.remove('theme-revealing', 'theme-closing')
        themeTransition.current = false
      })
    } else change()
  }
  const [language, setLanguage] = useState<Language>(() => { try { const saved = localStorage.getItem(LANGUAGE_KEY); return isLanguage(saved) ? saved : 'en' } catch { return 'en' } })
  const t = React.useCallback<Translator>(key => translate(language, key), [language])
  useEffect(() => { document.documentElement.lang = language; try { localStorage.setItem(LANGUAGE_KEY, language) } catch { /* Language still works for this session. */ } }, [language])
  const [account, setAccount] = useState<Account | null>(null)
  const user = account?.display_name ?? ''
  const { identity, error: identityError, refresh: refreshIdentity } = useKnowledgeIdentity(account?.id ?? null)
  const canAsk = !!identity?.capabilities.includes('document:read')
  const [restoring, setRestoring] = useState(() => !recoveryMode && !!sessionStorage.getItem(TOKEN_KEY))
  const [sessionError, setSessionError] = useState(false)
  useEffect(() => {
    if (recoveryMode) return
    const token = sessionStorage.getItem(TOKEN_KEY)
    if (!token) return
    let active = true
    currentAccount(token).then(account => { if (active) { setAccount(account); setPage('chat') } }).catch(cause => { if (!active) return; if (cause instanceof AuthError && cause.status === 401) sessionStorage.removeItem(TOKEN_KEY); else setSessionError(true) }).finally(() => { if (active) setRestoring(false) })
    return () => { active = false }
  }, [])
  const { chats, ask, remove: removeChat, clear: clearChats } = useConversations()
  const [page, setPage] = useState<WorkspacePage>('chat')
  const [libraryUpload, setLibraryUpload] = useState<LibraryUpload | null>(null)
  const [source, setSource] = useState<Citation | null>(null)
  const [mode, setMode] = useState<AnswerMode>('automatic')
  const [activeId, setActiveId] = useState<string | null>(null)
  const composer = useRef<ComposerHandle>(null)
  const [initialDraft, setInitialDraft] = useState('')
  const drafts = useRef(new Map<string, string>())
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => { try { return localStorage.getItem('eke-sidebar-collapsed') === 'true' } catch { return false } })
  const [sidebarWidth, setSidebarWidth] = useState(() => { try { const value = Number(localStorage.getItem('eke-sidebar-width')); return value >= 220 && value <= 420 ? value : 250 } catch { return 250 } })
  const resizeStart = useRef<{ x: number; width: number; current: number } | null>(null)
  const [dragWidth, setDragWidth] = useState<number | null>(null)
  const [sidebarResizing, setSidebarResizing] = useState(false)
  useEffect(() => { try { localStorage.setItem('eke-sidebar-collapsed', String(sidebarCollapsed)); localStorage.setItem('eke-sidebar-width', String(sidebarWidth)) } catch { /* Sidebar remains usable for this session. */ } }, [sidebarCollapsed, sidebarWidth])
  function setClampedSidebarWidth(width: number) { setSidebarWidth(Math.max(220, Math.min(420, Math.round(width)))) }
  function finishSidebarResize() {
    if (resizeStart.current) {
      const width = resizeStart.current.current
      setSidebarCollapsed(width <= 150)
      if (width > 150) setClampedSidebarWidth(width)
    }
    resizeStart.current = null; setDragWidth(null); setSidebarResizing(false)
  }

  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<'profile' | 'language'>('profile')
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const settingsDialogRef = useRef<HTMLElement>(null)
  const settingsCloseRef = useRef<HTMLButtonElement>(null)
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const helpCloseRef = useRef<HTMLButtonElement>(null)
  const active = chats.find(c => c.id === activeId)
  useEffect(() => {
    if (!helpOpen) return
    helpCloseRef.current?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); setHelpOpen(false) }
      if (event.key === 'Tab') { event.preventDefault(); helpCloseRef.current?.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown); helpButtonRef.current?.focus() }
  }, [helpOpen])
  useEffect(() => {
    if (!settingsOpen) return
    settingsCloseRef.current?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); setSettingsOpen(false); return }
      if (event.key !== 'Tab') return
      const items = settingsDialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled)')
      if (!items?.length) return
      const first = items[0], last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown); settingsButtonRef.current?.focus() }
  }, [settingsOpen])
  function openSettings() {
    setSettingsTab('profile')
    setSettingsOpen(true)
  }
  function login(account: Account, token: string, origin?: HTMLElement | null) {
    sessionStorage.setItem(TOKEN_KEY, token)
    clearChats()
    setActiveId(null)
    setSource(null)
    drafts.current.clear()
    setInitialDraft('')
    setMode('automatic')
    if (effectsEnabled && origin) setRipple(loginOrigin(origin))
    setRecoveryKey('')
    setSessionError(false)
    setAccount(account)
    setPage('chat')
  }
  async function logout() {
    const token = sessionStorage.getItem(TOKEN_KEY)
    try { if (token) await signOut(token) } catch (cause) { if (!(cause instanceof AuthError && cause.status === 401)) { setSessionError(true); return } }
    setSettingsOpen(false)
    sessionStorage.removeItem(TOKEN_KEY)
    clearChats()
    setSource(null)
    setRipple(null)
    drafts.current.clear()
    setInitialDraft('')
    setSessionError(false); setAccount(null); setActiveId(null); setSidebarOpen(false); setLibraryUpload(null)
  }
  function switchChat(id: string | null) {
    if (id && id === activeId) { setSource(null); setSidebarOpen(false); return }
    setSource(null)
    const input = composer.current?.value
    if (activeId && input) drafts.current.set(activeId, input)
    setActiveId(id)
    setInitialDraft(id ? drafts.current.get(id) ?? '' : '')
    if (!id) composer.current?.clear()
    if (id) drafts.current.delete(id)
    setSidebarOpen(false)
  }
  function createChat() { setPage('chat'); switchChat(null) }
  function deleteConversation(id: string) {
    drafts.current.delete(id)
    removeChat(id)
    if (activeId === id) { setSource(null); setActiveId(null); setInitialDraft('') }
  }
  function send(text: string) {
    const question = text.trim()
    if (!canAsk || !question) return
    const id = ask(active, question, mode)
    if (!id) return
    setActiveId(id)
    const draft = composer.current?.value ?? ''
    if (!active) setInitialDraft(question === draft.trim() ? '' : draft)
    if (question === draft.trim()) composer.current?.clear()
  }
  const openCitation = React.useCallback((citation: Citation) => setSource(citation), [])
  if (restoring) return <p role="status">{t('Checking your session...')}</p>
  if (sessionError && !account) return <main><p role="alert">{t('Unable to connect to the authentication service.')}</p><button onClick={() => window.location.reload()}>{t('Try again')}</button></main>
  const loginLayer = (!account || recoveryMode || ripple) && (
    <div key="login" className="login-layer" inert={!!ripple} style={ripple ? { top: -ripple.scroll } : undefined}>
      <Login key={recoveryKey || 'signin'} onLogin={login} t={t} language={language} onLanguageChange={setLanguage} dark={dark} onToggleTheme={toggleTheme}/>
    </div>
  )
  if (!account || recoveryMode) return <>{loginLayer}</>
  const showWelcome = page === 'chat' && !active?.messages.length && !source
  return <>
    {loginLayer}
    {ripple && <LoginRipple origin={ripple} finish={setRipple}/>}
    <div className={'app-shell ' + (page === 'ocr' ? 'ocr-active ' : '') + (settingsOpen || helpOpen ? 'dialog-open' : '')}>{sessionError && <p role="alert">{t('Unable to sign out. Please try again.')}</p>}
    {settingsOpen && createPortal(<div className="help-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSettingsOpen(false) }}>
      <section ref={settingsDialogRef} className="help-dialog settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title" aria-describedby="settings-intro">
        <header className="settings-header"><div><h2 id="settings-title">{t('Account settings')}</h2><p id="settings-intro">{t('View your account and workspace preferences.')}</p></div><button ref={settingsCloseRef} className="help-close" type="button" aria-label={t('Close settings')} onClick={() => setSettingsOpen(false)}><X size={18}/></button></header>
        <div className="settings-layout"><nav className="settings-nav" aria-label={t('Account settings')}><button type="button" className={settingsTab === 'profile' ? 'settings-nav-active' : ''} aria-current={settingsTab === 'profile' ? 'page' : undefined} onClick={() => setSettingsTab('profile')}><UserRound size={16}/><span>{t('Profile')}</span></button><button type="button" className={settingsTab === 'language' ? 'settings-nav-active' : ''} aria-current={settingsTab === 'language' ? 'page' : undefined} onClick={() => setSettingsTab('language')}><Languages size={16}/><span>{t('Language')}</span></button><button type="button" className="settings-nav-logout" onClick={logout}><LogOut size={16}/><span>{t('Sign out')}</span></button></nav>
          <div className="settings-content">
            {settingsTab === 'profile' ? <section className="settings-panel">
              <h3>{t('Profile')}</h3>
              <dl className="account-details">
                <dt>{t('Display name')}</dt><dd>{account.display_name}</dd>
                <dt>{t('Email address')}</dt><dd>{account.email}</dd>
                {identity && <>
                  <dt>{t('Role')}</dt><dd>{t(identity.role as TranslationKey)}</dd>
                  <dt>{t('Departments')}</dt><dd>{identity.departments.join(', ') || '—'}</dd>
                  <dt>{t('Projects')}</dt><dd>{identity.projects.join(', ') || '—'}</dd>
                </>}
              </dl>
              {identityError && <p role="alert">{t(identityError === 'denied' ? 'Your account needs an organization membership.' : 'Unable to complete the request. Try again.')}</p>}
              <button className="knowledge-button" type="button" onClick={refreshIdentity}>{t('Refresh membership')}</button>
            </section> : <div className="settings-panel"><h3>{t('Language')}</h3><p>{t('Settings are stored only in this browser.')}</p><div className="settings-language-control"><span>{t('Language')}</span><LanguageSwitch language={language} onChange={setLanguage}/></div></div>}
          </div>
        </div>
      </section>
    </div>, document.body)}
    {helpOpen && createPortal(<div className="help-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setHelpOpen(false) }}>
      <section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" aria-describedby="help-intro">
        <div className="help-dialog-header"><div className="help-dialog-icon"><CircleHelp size={22}/></div><button ref={helpCloseRef} className="help-close" type="button" aria-label={t('Close help')} onClick={() => setHelpOpen(false)}><X size={20}/></button></div>
        <div className="help-eyebrow">EKE OPS</div><h2 id="help-title">{t('About EKE Ops')}</h2><p id="help-intro">{t('Explore the knowledge assistant')}</p>
        <div className="help-items"><div><MessageSquare size={18}/><span>{t('Ask a question or choose a suggestion to start a conversation.')}</span></div><div><BookOpen size={18}/><span>{t('Conversation history stays in the current session.')}</span></div><div><ShieldCheck size={18}/><span>{t('Answers are retrieved from documents your account can access.')}</span></div></div>
      </section>
    </div>, document.body)}
    <header className="app-header"><div className="header-brand"><Brand t={t}/></div><QuickNavigation page={page} t={t} onNavigate={next => { setPage(next); setSidebarOpen(false); setLibraryUpload(null); setSource(null) }} onOpenSettings={openSettings} onOpenHelp={() => setHelpOpen(true)}/><button className="menu-toggle has-tooltip" data-tooltip={t('Open the navigation menu')} aria-label={t('Open menu')} onClick={() => setSidebarOpen(true)}><Menu size={21}/></button><div className="breadcrumb"><span className="has-tooltip" tabIndex={0} data-tooltip={t('Current workspace')}>{t('WORKSPACE')}</span><span className="breadcrumb-slash">/</span><strong>{t(page === 'chat' ? 'Knowledge assistant' : page === 'documents' ? 'Document management' : page === 'ocr' ? 'OCR workspace' : page === 'access' ? 'Access Management' : page === 'graph' ? 'Knowledge Graph' : 'Workspace overview')}</strong></div><HoverGroup className="header-right"><MotionToggle t={t}/><ThemeSwitch dark={dark} onToggle={toggleTheme} t={t}/><LanguageSwitch language={language} onChange={setLanguage}/>{identity && <span className="workspace-role" title={identity.role}>{t(identity.role as TranslationKey)}</span>}<span className="header-divider"/><button type="button" ref={helpButtonRef} className="header-help has-tooltip tooltip-right" aria-label={t('Help')} data-tooltip={t('Help')} onClick={() => setHelpOpen(true)}><CircleHelp size={18}/></button><button type="button" ref={settingsButtonRef} className="header-account-button has-tooltip" data-tooltip={t('Account settings')} aria-label={t('Account settings')} onClick={openSettings}><Settings size={18}/></button><button type="button" className="header-account-button has-tooltip" data-tooltip={t('Sign out')} aria-label={t('Sign out')} onClick={logout}><LogOut size={18}/></button><div className="avatar avatar-small has-tooltip tooltip-right" data-hover-highlight tabIndex={0} aria-label={t('Your account')} data-tooltip={t('Your account')}>{user.charAt(0).toLocaleUpperCase('en')}</div></HoverGroup></header>
    {sidebarOpen && <button className="mobile-overlay" aria-label={t('Close menu')} onClick={() => setSidebarOpen(false)}/>}
    <aside id="workspace-sidebar" hidden={page === 'ocr'} style={{ '--sidebar-width': `${dragWidth ?? sidebarWidth}px`, '--sidebar-drag-width': `${dragWidth ?? 64}px` } as React.CSSProperties} className={'sidebar ' + (sidebarOpen ? 'sidebar-open ' : '') + (sidebarCollapsed ? 'sidebar-collapsed ' : '') + (sidebarResizing ? 'sidebar-resizing' : '')}><div className="sidebar-brand"><button className="close-menu has-tooltip" data-tooltip={t('Close the navigation menu')} aria-label={t('Close menu')} onClick={() => setSidebarOpen(false)}><X size={20}/></button></div>{page === 'chat' ? <ChatHistory chats={chats} activeId={activeId} t={t} language={language}
      onCreate={createChat} onDelete={deleteConversation}
      onOpen={switchChat}/> : <nav className="document-sidebar work-sidebar studio-sidebar" aria-label={t('Document management')}>
      <div className="sidebar-label">{t('DOCUMENTS')}</div>
      {([['dashboard', 'Workspace overview', LayoutDashboard], ['documents', 'Document library', FileText], ['chat', 'Knowledge chat', MessageSquare],
        ['graph', 'Knowledge Graph', Network], ['access', 'Access Management', ShieldCheck]] as const)
        .map(([target, label, Icon]) => <button key={target} type="button"
          className={'work-sidebar-item ' + (page === target ? 'work-sidebar-active' : '')}
          aria-label={t(label)} aria-current={page === target ? 'page' : undefined}
          onClick={() => { setPage(target); setSidebarOpen(false); setLibraryUpload(null) }}>
          <Icon size={17}/><span>{t(label)}</span>
        </button>)}
    </nav>}<div className="sidebar-resize" role="separator" tabIndex={0} aria-label={t('Resize sidebar')} aria-orientation="vertical" aria-valuemin={64} aria-valuemax={420} aria-valuenow={sidebarCollapsed ? 64 : sidebarWidth}
      onPointerDown={event => { if (event.button !== 0) return; const width = sidebarCollapsed ? 64 : sidebarWidth; resizeStart.current = { x: event.clientX, width, current: width }; setDragWidth(width); setSidebarResizing(true); event.currentTarget.setPointerCapture(event.pointerId) }}
      onPointerMove={event => { if (resizeStart.current) { const width = Math.max(64, Math.min(420, resizeStart.current.width + event.clientX - resizeStart.current.x)); resizeStart.current.current = width; setDragWidth(width); setSidebarCollapsed(width <= 150) } }}
      onPointerUp={finishSidebarResize} onPointerCancel={finishSidebarResize} onLostPointerCapture={finishSidebarResize}
      onKeyDown={event => { if (event.key === 'ArrowLeft') { event.preventDefault(); if (sidebarWidth <= 220 || sidebarCollapsed) setSidebarCollapsed(true); else setClampedSidebarWidth(sidebarWidth - 10) } else if (event.key === 'ArrowRight') { event.preventDefault(); if (sidebarCollapsed) setSidebarCollapsed(false); else setClampedSidebarWidth(sidebarWidth + 10) } else if (event.key === 'Home') { event.preventDefault(); setSidebarCollapsed(true) } else if (event.key === 'End') { event.preventDefault(); setSidebarCollapsed(false); setClampedSidebarWidth(420) } }}/></aside>
    <main className={showWelcome ? 'main-area assistant-welcome' : 'main-area'}>
      {showWelcome && <Galaxy/>}
      <div className={active?.messages.length ? 'page-panel chat-stage' : 'page-panel'} hidden={page !== 'chat' || !!(source && identity)}>
        {active?.messages.length ? <ConversationPanel key={active.id} conversation={active} user={user} t={t}
          language={language} composer={composer} initialDraft={initialDraft} onSend={send} mode={mode} onModeChange={setMode} disabled={!canAsk} onCitation={openCitation}/> : <>
        <div className="chat-scroll"><div className="chat-content chat-empty">
        <section className="welcome"><h1>{t('Hello,')} {user}<span>.</span><br/><em>{t('What would you like to explore today?')}</em></h1><p>{t('Ask questions about accessible documents.')}</p>
          {!identity ? <div className="welcome-access" role={identityError ? 'alert' : 'status'}>
            {t(identityError === 'denied' ? 'Your account needs an organization membership.' : identityError ? 'Unable to complete the request. Try again.' : 'Loading workspace…')}
            {identityError && <button type="button" className="knowledge-button" onClick={refreshIdentity}>{t('Try again')}</button>}
          </div> : !canAsk ? <p role="alert">{t('Document access denied or unavailable.')}</p> : <div className="suggestions">{prompts.map((prompt, i) => {
            const Icon = [FileText, BookOpen, ShieldCheck, Network][i]
            return <button className="has-tooltip" data-tooltip={t('Ask a suggested question')} key={prompt} onClick={() => send(t(prompt))}><span className="suggestion-icon"><Icon size={18}/></span><span>{t(prompt)}</span><ArrowRight size={15} className="suggestion-arrow"/></button>
          })}</div>}</section>
      </div></div>
        <ChatComposer ref={composer} initialDraft={initialDraft} t={t} onSend={send} mode={mode} onModeChange={setMode} disabled={!canAsk}/>
        </>}
      </div>
      {page === 'chat' && source && identity && <div className="page-panel"><CitationSource key={source.document_id + ':' + source.chunk_id} citation={source} identity={identity} onBack={() => setSource(null)} t={t}/></div>}
      {page === 'dashboard' && <div className="page-panel"><WorkspaceDashboard identity={identity} error={identityError} onNavigate={setPage} t={t}/></div>}
      {page === 'ocr' && <OcrWorkspace t={t} onSave={(file, engine, runId, openChat, reviewMarkdown, reader) => { setLibraryUpload({ file, engine, runId, openChat, reviewMarkdown, reader }); setPage('documents') }}/>}
      {page === 'documents' && <div className="page-panel"><DocumentLibrary initialUpload={libraryUpload} onBackToChat={() => setPage('chat')} t={t}/></div>}
      {page === 'access' && <div className="page-panel"><AccessManagement t={t}/></div>}
      {page === 'graph' && <div className="page-panel"><KnowledgeGraphWorkspace t={t}/></div>}
      {page !== 'chat' && <footer className="app-footer"><span>EKE OPS <span className="decorative-spark"><Sparkles size={10} aria-hidden="true"/></span> KNOWLEDGE ASSISTANT</span><span>{t('KNOWLEDGE STARTS WITH A QUESTION')} <ArrowDown size={12}/></span></footer>}</main></div>
  </>
}
