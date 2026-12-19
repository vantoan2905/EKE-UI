import React, { useEffect, useId, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { ArrowDown, ArrowRight, ArrowUp, BarChart3, Bell, BookOpen, Check, ClipboardCheck, ClipboardList, ChevronDown, CircleHelp, Eye, EyeOff, FileText, Languages, Lightbulb, LogOut, Menu, MessageSquare, Moon, LayoutDashboard, Plus, ScanText, Settings, Sun, ShieldCheck, Sparkles, UserRound, X } from 'lucide-react'
import { Button } from './components/ui/button'
import { Input } from './components/ui/input'
import { CHAT_KEY, SESSION_KEY, demoReply, isChartQuestion, newConversation, prompts, readConversations, type Conversation, type Message } from './lib/demo'
import { LANGUAGES, LANGUAGE_KEY, isLanguage, translate, type Language, type TranslationKey } from './lib/i18n'
import { WorkWorkspace, type WorkView } from './components/WorkWorkspace'
import { DemoChartView } from './components/DemoChart'
import { OcrWorkspace } from './components/OcrWorkspace'
import { DocumentLibrary } from './components/knowledge/DocumentLibrary'
import { AccessManagement } from './components/knowledge/AccessManagement'
import { KnowledgeGraphWorkspace } from './components/knowledge/KnowledgeGraphWorkspace'
import { KnowledgeChatWorkspace } from './components/knowledge/KnowledgeChatWorkspace'
import type { DocumentSelection } from './components/knowledge/DocumentDetails'
import type { LibraryUpload } from './components/knowledge/DocumentUpload'
import { HoverGroup } from './components/HoverGroup'
import { QuickNavigation, type WorkspacePage } from './components/QuickNavigation'
import { AuthError, TOKEN_KEY, currentAccount, register, requestPasswordReset, resetPassword, signIn, signOut, type Account } from './lib/auth'
import './style.css'

type Translator = (key: TranslationKey) => string
type DemoRole = 'employee' | 'manager' | 'developer'
const ROLE_KEY = 'eke-ops-demo-role-v1'
const roleLabel: Record<DemoRole, TranslationKey> = { employee: 'Employee', manager: 'Manager', developer: 'Developer' }
const dashboardContent: Record<DemoRole, { title: TranslationKey; eyebrow: TranslationKey; description: TranslationKey; metrics: [TranslationKey, string][]; activities: TranslationKey[] }> = {
  employee: { title: 'Employee workspace', eyebrow: 'PERSONAL WORKSPACE', description: 'A sample overview for employees.', metrics: [['Questions asked', '8'], ['Documents explored', '12'], ['Saved conversations', '3']], activities: ['Asked a question about Atlas', 'Viewed a project document'] },
  manager: { title: 'Manager workspace', eyebrow: 'MANAGEMENT', description: 'A sample overview for managers.', metrics: [['Team members', '12'], ['Documents reviewed', '38'], ['Pending reviews', '4']], activities: ['Reviewed a project document', 'Checked the review queue'] },
  developer: { title: 'Developer workspace', eyebrow: 'DEVELOPMENT', description: 'A sample overview for developers.', metrics: [['API requests', '1,280'], ['Successful tests', '24'], ['Active integrations', '3']], activities: ['Ran the API test suite', 'Reviewed an integration'] },
}
type ProfileDetails = { jobTitle: string; department: string; bio: string }
const PROFILE_KEY = 'eke-ops-demo-profile-v1'
const emptyProfile: ProfileDetails = { jobTitle: '', department: '', bio: '' }
function readProfile(): ProfileDetails {
  try {
    const value = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}')
    return { jobTitle: typeof value?.jobTitle === 'string' ? value.jobTitle : '', department: typeof value?.department === 'string' ? value.department : '', bio: typeof value?.bio === 'string' ? value.bio : '' }
  } catch { return { ...emptyProfile } }
}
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
const ACCOUNT_EMAIL_KEY = 'eke-ops-demo-email-v1'
const ROLE_BY_EMAIL_KEY = 'eke-ops-demo-roles-v1'
function readRoles(): Record<string, DemoRole> {
  try { return JSON.parse(localStorage.getItem(ROLE_BY_EMAIL_KEY) || '{}') } catch { return {} }
}
function Login({ onLogin, t, language, onLanguageChange, dark, onToggleTheme }: { onLogin: (account: Account, token: string, role: DemoRole) => void; t: Translator; language: Language; onLanguageChange: (language: Language) => void; dark: boolean; onToggleTheme: () => void }) {
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('reset-password') || '')
  const [mode, setMode] = useState<'signin' | 'register' | 'setup' | 'forgot' | 'reset'>(() => resetToken ? 'reset' : 'signin')
  const [notice, setNotice] = useState<TranslationKey | null>(null)
  useEffect(() => { if (resetToken && window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search) }, [])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [name, setName] = useState('')
  const [role, setRole] = useState<DemoRole>('employee')
  const [error, setError] = useState<TranslationKey | null>(null)
  const [busy, setBusy] = useState(false)
  const [registered, setRegistered] = useState(false)
  function errorMessage(cause: unknown): TranslationKey {
    if (cause instanceof AuthError && cause.status === 409) return 'This demo account already exists. Please sign in.'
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
    setBusy(true); setError(null)
    try {
      const result = await signIn(email.trim().toLowerCase(), password)
      setPassword(''); setConfirmation('')
      const savedRole = readRoles()[result.user.email]
      onLogin(result.user, result.access_token, savedRole === 'manager' || savedRole === 'developer' ? savedRole : 'employee')
    } catch (cause) { setError(errorMessage(cause)) } finally { setBusy(false) }
  }
  async function handleSetup(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true); setError(null)
    const normalized = email.trim().toLowerCase()
    try {
      if (!registered) { await register(normalized, password, name.trim()); setRegistered(true) }
      const result = await signIn(normalized, password)
      try { localStorage.setItem(ROLE_BY_EMAIL_KEY, JSON.stringify({ ...readRoles(), [result.user.email]: role })) } catch { /* Role is an optional UI preference. */ }
      setPassword(''); setConfirmation('')
      onLogin(result.user, result.access_token, role)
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
  return <main className="login-page"><div className="login-top"><Brand t={t}/><div className="login-controls"><ThemeSwitch dark={dark} onToggle={onToggleTheme} t={t}/><LanguageSwitch language={language} onChange={onLanguageChange}/></div><span className="login-top-tag"><span className="status-dot"/> {t('DEMO WORKSPACE')}</span></div><div className="login-layout"><section className="login-story"><div className="eyebrow"><span className="tiny-line"/> {t('KNOWLEDGE, WITHIN REACH')}</div><h1>{t('The information you need.')}<br/><em>{t('The moment you ask.')}</em></h1><p>{t('A place to explore knowledge, find answers, and spark new ideas.')}</p><div className="login-quote"><div className="quote-icon"><Sparkles size={20}/></div><div><strong>{t('Less searching. More understanding.')}</strong><span>{t('A knowledge assistant for everyday questions.')}</span></div></div></section><section className="login-panel"><div className="login-card"><span className="login-icon"><Sparkles size={21}/></span><div className="auth-mode-panel" key={mode}><div className="eyebrow">{t('START HERE')}</div><h2>{t(mode === 'forgot' ? 'Forgot password' : mode === 'reset' ? 'Reset password' : mode === 'setup' ? 'Set up your profile' : mode === 'signin' ? 'Welcome back' : 'Create account')}<span>.</span></h2><p>{t(mode === 'forgot' ? 'Enter your email to request a reset link.' : mode === 'reset' ? 'Choose a new password for your account.' : mode === 'setup' ? 'Choose your display name and demo role.' : mode === 'signin' ? 'Sign in to your demo account.' : 'Create your demo account.')}</p>
  {notice && <p className="auth-notice" role="status">{t(notice)}</p>}{mode === 'forgot' || mode === 'reset' ? <form onSubmit={handleRecovery}>{mode === 'forgot' ? <><label htmlFor="reset-email">{t('Email address')}</label><Input id="reset-email" type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} required autoFocus/></> : <><label htmlFor="reset-password">{t('New password')}</label><Input id="reset-password" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} minLength={8} maxLength={128} required autoFocus/><label className="auth-password-label" htmlFor="reset-confirm">{t('Confirm password')}</label><Input id="reset-confirm" type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required/></>}{error && <p className="auth-error" role="alert">{t(error)}</p>}<Button className="login-submit" type="submit" disabled={busy}>{t(mode === 'forgot' ? 'Request reset link' : 'Save new password')} <ArrowRight size={16}/></Button><button className="auth-back" type="button" onClick={() => { setMode('signin'); setNotice(null); setError(null); setPassword(''); setConfirmation(''); setResetToken('') }}>{t('Back to sign in')}</button></form> : mode !== 'setup' ? <><div className="auth-tabs" role="group" aria-label={t('Account')}><button type="button" aria-pressed={mode === 'signin'} onClick={() => { setMode('signin'); setError(null); setPassword(''); setConfirmation('') }}>{t('Sign in')}</button><button type="button" aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setError(null); setPassword(''); setConfirmation('') }}>{t('Create account')}</button></div><form onSubmit={handleAuth}><label htmlFor="auth-email">{t('Email address')}</label><Input id="auth-email" type="email" maxLength={254} value={email} onChange={event => { setEmail(event.target.value); setError(null) }} required/><label className="auth-password-label" htmlFor="auth-password">{t('Password')}</label><div className="password-input"><Input id="auth-password" type={showPassword ? 'text' : 'password'} value={password} onChange={event => { setPassword(event.target.value); setError(null) }} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required/><button type="button" aria-label={t(showPassword ? 'Hide password' : 'Show password')} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>{mode === 'register' && <><label className="auth-password-label" htmlFor="auth-confirm">{t('Confirm password')}</label><Input id="auth-confirm" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmation} onChange={event => { setConfirmation(event.target.value); setError(null) }} required/></>}{mode === 'signin' && <button className="forgot-password-link" type="button" onClick={() => { setMode('forgot'); setError(null); setNotice(null); setPassword(''); setConfirmation('') }}>{t('Forgot password?')}</button>}<p className="password-demo-note">{t('Demo account: use a password of at least 8 characters.')}</p>{error && <p className="auth-error" role="alert">{t(error)}</p>}<Button className="login-submit" type="submit" disabled={busy}>{t(mode === 'signin' ? 'Sign in' : 'Continue')} <ArrowRight size={16}/></Button></form><div className="login-social"><div className="login-social-divider"><span>{t('Or continue with')}</span></div><div className="login-social-buttons"><button type="button" disabled aria-describedby="social-auth-note"><span className="google-mark" aria-hidden="true">G</span><span>{t('Continue with Google')}</span><small>{t('Coming soon')}</small></button><button type="button" disabled aria-describedby="social-auth-note"><span className="microsoft-mark" aria-hidden="true"><i/><i/><i/><i/></span><span>{t('Continue with Microsoft')}</span><small>{t('Coming soon')}</small></button></div><p id="social-auth-note">{t('Google and Microsoft sign-in are not connected yet.')}</p></div></> : <form onSubmit={handleSetup}><label htmlFor="name">{t('Display name')}</label><Input id="name" placeholder={t('e.g. Alex Morgan')} value={name} onChange={event => setName(event.target.value)} maxLength={60} required autoFocus/><label htmlFor="demo-role" className="login-role-label">{t('Demo role')}</label><select id="demo-role" className="login-role-select" value={role} onChange={event => setRole(event.target.value as DemoRole)}><option value="employee">{t('Employee')}</option><option value="manager">{t('Manager')}</option><option value="developer">{t('Developer')}</option></select><span className="login-role-note">{t('Demo role selection only changes this interface.')}</span>{error && <p className="auth-error" role="alert">{t(error)}</p>}<Button className="login-submit" type="submit" disabled={busy}>{t('Finish setup')} <ArrowRight size={16}/></Button><button className="auth-back" type="button" onClick={() => setMode('register')}>{t('Back')}</button></form>}</div>
  <div className="demo-note"><ShieldCheck size={17}/><span><strong>{t('Demo mode')}</strong><br/>{t('Demo accounts are stored on the server; email is not verified.')}</span></div></div><p className="login-footer">{t('Designed to keep knowledge within reach.')} <span className="decorative-spark"><Sparkles size={10} aria-hidden="true"/></span></p></section></div><div className="login-bottom"><span>© EKE OPS · KNOWLEDGE ASSISTANT</span><span>{t('DESIGNED FOR BETTER IDEAS')}</span></div></main>
}

export function App() {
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
  const t: Translator = key => translate(language, key)
  useEffect(() => { document.documentElement.lang = language; try { localStorage.setItem(LANGUAGE_KEY, language) } catch { /* Language still works for this session. */ } }, [language])
  const [role, setRole] = useState<DemoRole>(() => { try { const value = localStorage.getItem(ROLE_KEY); return value === 'manager' || value === 'developer' ? value : 'employee' } catch { return 'employee' } })
  const [user, setUser] = useState('')
  const [restoring, setRestoring] = useState(() => !recoveryMode && !!sessionStorage.getItem(TOKEN_KEY))
  const [sessionError, setSessionError] = useState(false)
  useEffect(() => {
    if (recoveryMode) return
    const token = sessionStorage.getItem(TOKEN_KEY)
    if (!token) return
    let active = true
    currentAccount(token).then(account => { if (active) { setUser(account.display_name); setPage(localStorage.getItem(ROLE_KEY) === 'manager' || localStorage.getItem(ROLE_KEY) === 'developer' ? 'dashboard' : 'chat') } }).catch(cause => { if (!active) return; if (cause instanceof AuthError && cause.status === 401) sessionStorage.removeItem(TOKEN_KEY); else setSessionError(true) }).finally(() => { if (active) setRestoring(false) })
    return () => { active = false }
  }, [])
  const [chats, setChats] = useState<Conversation[]>(() => readConversations())
  const [page, setPage] = useState<WorkspacePage>(() => { try { const value = localStorage.getItem(ROLE_KEY); return localStorage.getItem(SESSION_KEY) && (value === 'manager' || value === 'developer') ? 'dashboard' : 'chat' } catch { return 'chat' } })
  const [documentSelection, setDocumentSelection] = useState<DocumentSelection | null>(null)
  const [libraryUpload, setLibraryUpload] = useState<LibraryUpload | null>(null)
  const [workView, setWorkView] = useState<WorkView>('tasks')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [input, setInput] = useState('')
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

  const [storageError, setStorageError] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<'profile' | 'language'>('profile')
  const [profile, setProfile] = useState<ProfileDetails>(readProfile)
  const [draftProfile, setDraftProfile] = useState<ProfileDetails>(profile)
  const [draftName, setDraftName] = useState('')
  const [nameError, setNameError] = useState(false)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const settingsDialogRef = useRef<HTMLElement>(null)
  const settingsCloseRef = useRef<HTMLButtonElement>(null)
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const helpCloseRef = useRef<HTMLButtonElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const active = chats.find(c => c.id === activeId)
  useEffect(() => { try { localStorage.setItem(CHAT_KEY, JSON.stringify(chats)); setStorageError(false) } catch { setStorageError(true) } }, [chats])
  useEffect(() => { endRef.current?.scrollIntoView?.({ behavior: 'smooth' }) }, [active?.messages])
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
  function openSettings() { setDraftName(user); setDraftProfile({ ...profile }); setNameError(false); setSettingsTab('profile'); setSettingsOpen(true) }
  function saveSettings(event: React.FormEvent) {
    event.preventDefault()
    const name = draftName.trim()
    if (!name) { setNameError(true); return }
    const details = { jobTitle: draftProfile.jobTitle.trim(), department: draftProfile.department.trim(), bio: draftProfile.bio.trim() }
    try { localStorage.setItem(SESSION_KEY, name); localStorage.setItem(PROFILE_KEY, JSON.stringify(details)) } catch { setStorageError(true) }
    setUser(name); setProfile(details); setSettingsOpen(false)
  }
  function login(account: Account, token: string, selectedRole: DemoRole) {
    try { sessionStorage.setItem(TOKEN_KEY, token); localStorage.setItem(ACCOUNT_EMAIL_KEY, account.email); localStorage.setItem(SESSION_KEY, account.display_name); localStorage.setItem(ROLE_KEY, selectedRole) } catch { setStorageError(true); return }
    setRecoveryKey(''); setRole(selectedRole); setUser(account.display_name); setPage(selectedRole === 'employee' ? 'chat' : 'dashboard')
  }
  async function logout() {
    const token = sessionStorage.getItem(TOKEN_KEY)
    try { if (token) await signOut(token) } catch (cause) { if (!(cause instanceof AuthError && cause.status === 401)) { setSessionError(true); return } }
    setSettingsOpen(false)
    try { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(SESSION_KEY); localStorage.removeItem(ROLE_KEY); localStorage.removeItem(ACCOUNT_EMAIL_KEY) } catch { setStorageError(true) }
    setSessionError(false); setUser(''); setActiveId(null); setSidebarOpen(false); setDocumentSelection(null); setLibraryUpload(null)
  }
  function createChat() { setPage('chat'); setActiveId(null); setInput(''); setSidebarOpen(false) }
  function deleteConversation(id: string) { setChats(previous => previous.filter(chat => chat.id !== id)); if (activeId === id) { setActiveId(null); setInput('') } }
  function send(text: string) {
    const question = text.trim(); if (!question) return
    const current = active || newConversation()
    const messages: Message[] = [...current.messages, { id: crypto.randomUUID(), role: 'user', content: question }, { id: crypto.randomUUID(), role: 'assistant', content: demoReply(question, language), ...(isChartQuestion(question) ? { chart: { type: 'documents-by-department' as const } } : {}) }]
    const updated = { ...current, title: current.messages.length ? current.title : question.slice(0, 42) + (question.length > 42 ? '…' : ''), messages, updatedAt: Date.now() }
    setChats(previous => [updated, ...previous.filter(chat => chat.id !== current.id)])
    setActiveId(current.id); setInput('')
  }
  if (restoring) return <p role="status">{t('Checking your session...')}</p>
  if (sessionError && !user) return <main><p role="alert">{t('Unable to connect to the authentication service.')}</p><button onClick={() => window.location.reload()}>{t('Try again')}</button></main>
  if (!user || recoveryMode) return <Login key={recoveryKey || 'signin'} onLogin={login} t={t} language={language} onLanguageChange={setLanguage} dark={dark} onToggleTheme={toggleTheme}/>
  return <div className={'app-shell ' + (page === 'ocr' ? 'ocr-active ' : '') + (settingsOpen || helpOpen ? 'dialog-open' : '')}>{sessionError && <p role="alert">{t('Unable to sign out. Please try again.')}</p>}
    {settingsOpen && createPortal(<div className="help-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSettingsOpen(false) }}>
      <section ref={settingsDialogRef} className="help-dialog settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title" aria-describedby="settings-intro">
        <header className="settings-header"><div><h2 id="settings-title">{t('Account settings')}</h2><p id="settings-intro">{t('Manage your demo profile and preferences.')}</p></div><button ref={settingsCloseRef} className="help-close" type="button" aria-label={t('Close settings')} onClick={() => setSettingsOpen(false)}><X size={18}/></button></header>
        <div className="settings-layout"><nav className="settings-nav" aria-label={t('Account settings')}><button type="button" className={settingsTab === 'profile' ? 'settings-nav-active' : ''} aria-current={settingsTab === 'profile' ? 'page' : undefined} onClick={() => setSettingsTab('profile')}><UserRound size={16}/><span>{t('Profile')}</span></button><button type="button" className={settingsTab === 'language' ? 'settings-nav-active' : ''} aria-current={settingsTab === 'language' ? 'page' : undefined} onClick={() => setSettingsTab('language')}><Languages size={16}/><span>{t('Language')}</span></button><button type="button" className="settings-nav-logout" onClick={logout}><LogOut size={16}/><span>{t('Sign out')}</span></button></nav>
          <div className="settings-content">{settingsTab === 'profile' ? <form onSubmit={saveSettings} className="settings-panel"><h3>{t('Profile')}</h3><p>{t('Settings are stored only in this browser.')}</p><div className="settings-field"><label htmlFor="settings-name">{t('Display name')}</label><Input id="settings-name" value={draftName} maxLength={60} onChange={event => { setDraftName(event.target.value); setNameError(false) }} aria-invalid={nameError} aria-describedby={nameError ? 'name-error' : undefined}/>{nameError && <p id="name-error" className="settings-error" role="alert">{t('Enter a display name.')}</p>}</div><div className="profile-fields"><div className="settings-field"><label htmlFor="settings-job">{t('Job title')} <span className="optional-label">({t('Optional')})</span></label><Input id="settings-job" maxLength={80} placeholder={t('Your role or job title')} value={draftProfile.jobTitle} onChange={event => setDraftProfile({ ...draftProfile, jobTitle: event.target.value })}/></div><div className="settings-field"><label htmlFor="settings-department">{t('Department')} <span className="optional-label">({t('Optional')})</span></label><Input id="settings-department" maxLength={80} placeholder={t('Your department')} value={draftProfile.department} onChange={event => setDraftProfile({ ...draftProfile, department: event.target.value })}/></div><div className="settings-field profile-bio"><label htmlFor="settings-bio">{t('About you')} <span className="optional-label">({t('Optional')})</span></label><textarea id="settings-bio" maxLength={240} rows={3} placeholder={t('A short introduction')} value={draftProfile.bio} onChange={event => setDraftProfile({ ...draftProfile, bio: event.target.value })}/><span className="profile-count">{draftProfile.bio.length}/240</span></div></div><div className="settings-panel-actions"><Button type="submit">{t('Save changes')}</Button></div></form> : <div className="settings-panel"><h3>{t('Language')}</h3><p>{t('Settings are stored only in this browser.')}</p><div className="settings-language-control"><span>{t('Language')}</span><LanguageSwitch language={language} onChange={setLanguage}/></div></div>}</div>
        </div>
      </section>
    </div>, document.body)}
    {helpOpen && createPortal(<div className="help-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setHelpOpen(false) }}>
      <section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" aria-describedby="help-intro">
        <div className="help-dialog-header"><div className="help-dialog-icon"><CircleHelp size={22}/></div><button ref={helpCloseRef} className="help-close" type="button" aria-label={t('Close help')} onClick={() => setHelpOpen(false)}><X size={20}/></button></div>
        <div className="help-eyebrow">EKE OPS</div><h2 id="help-title">{t('About this demo')}</h2><p id="help-intro">{t('Explore the knowledge assistant')}</p>
        <div className="help-items"><div><MessageSquare size={18}/><span>{t('Ask a question or choose a suggestion to start a conversation.')}</span></div><div><BookOpen size={18}/><span>{t('Your conversations are saved in this browser.')}</span></div><div><ShieldCheck size={18}/><span>{t('This demo uses sample replies and is not connected to AI or enterprise data.')}</span></div></div>
      </section>
    </div>, document.body)}
    <header className="app-header"><div className="header-brand"><Brand t={t}/></div><QuickNavigation page={page} t={t} onNavigate={next => { setPage(next); setSidebarOpen(false); setDocumentSelection(null); setLibraryUpload(null) }} onOpenSettings={openSettings} onOpenHelp={() => setHelpOpen(true)}/><button className="menu-toggle has-tooltip" data-tooltip={t('Open the navigation menu')} aria-label={t('Open menu')} onClick={() => setSidebarOpen(true)}><Menu size={21}/></button><div className="breadcrumb"><span className="has-tooltip" tabIndex={0} data-tooltip={t('Current workspace')}>{t('WORKSPACE')}</span><span className="breadcrumb-slash">/</span><strong className="has-tooltip" tabIndex={0} data-tooltip={t('Open the knowledge assistant')}>{t(page === 'chat' ? 'Knowledge assistant' : page === 'documents' ? 'Document management' : page === 'work' ? 'Work management' : page === 'ocr' ? 'OCR workspace' : page === 'access' ? 'Access Management' : page === 'graph' ? 'Knowledge Graph' : page === 'knowledge-chat' ? 'Knowledge chat' : dashboardContent[role].title)}</strong></div><HoverGroup className="header-right"><ThemeSwitch dark={dark} onToggle={toggleTheme} t={t}/><LanguageSwitch language={language} onChange={setLanguage}/><span className="demo-badge has-tooltip tooltip-right" data-hover-highlight tabIndex={0} data-tooltip={t('Demo mode: sample data and responses')}><span className="status-dot"/> {t('Demo mode')}</span><span className="header-divider"/><button type="button" ref={helpButtonRef} className="header-help has-tooltip tooltip-right" aria-label={t('Help')} data-tooltip={t('Help')} onClick={() => setHelpOpen(true)}><CircleHelp size={18}/></button><button type="button" ref={settingsButtonRef} className="header-account-button has-tooltip" data-tooltip={t('Account settings')} aria-label={t('Account settings')} onClick={openSettings}><Settings size={18}/></button><button type="button" className="header-account-button has-tooltip" data-tooltip={t('Sign out of the demo')} aria-label={t('Sign out')} onClick={logout}><LogOut size={18}/></button><div className="avatar avatar-small has-tooltip tooltip-right" data-hover-highlight tabIndex={0} aria-label={t('Your demo profile')} data-tooltip={t('Your demo profile')}>{user.charAt(0).toLocaleUpperCase('en')}</div></HoverGroup></header>
    {sidebarOpen && <button className="mobile-overlay" aria-label={t('Close menu')} onClick={() => setSidebarOpen(false)}/>}
    <aside id="workspace-sidebar" hidden={page === 'ocr'} style={{ '--sidebar-width': `${dragWidth ?? sidebarWidth}px`, '--sidebar-drag-width': `${dragWidth ?? 64}px` } as React.CSSProperties} className={'sidebar ' + (sidebarOpen ? 'sidebar-open ' : '') + (sidebarCollapsed ? 'sidebar-collapsed ' : '') + (sidebarResizing ? 'sidebar-resizing' : '')}><div className="sidebar-brand"><button className="close-menu has-tooltip" data-tooltip={t('Close the navigation menu')} aria-label={t('Close menu')} onClick={() => setSidebarOpen(false)}><X size={20}/></button></div>{page === 'chat' ? <><Button className="new-chat has-tooltip" aria-label={t('New conversation')} data-tooltip={t('Start a new conversation')} onClick={createChat}><Plus size={17}/><span className="new-chat-label">{t('New conversation')}</span></Button><div className="sidebar-label">{t('YOUR WORKSPACE')}</div><div className="nav-current"><MessageSquare size={17}/><span>{t('Knowledge assistant')}</span><span className="nav-dot"/></div><div className="history-heading"><span>{t('RECENT')}</span><span>{chats.length || ''}</span></div><nav className="history" aria-label={t('Conversation history')}>{chats.length === 0 && <p className="history-empty">{t('Your conversations will appear here.')}</p>}{chats.map(chat => <div key={chat.id} className={'history-row ' + (chat.id === activeId ? 'history-active' : '')}><button className="history-item" onClick={() => { setPage('chat'); setActiveId(chat.id); setSidebarOpen(false) }} aria-label={chat.title}><MessageSquare size={15}/><span>{chat.title}</span></button><button type="button" className="history-delete" aria-label={`${t('Delete conversation')}: ${chat.title}`} title={t('Delete conversation')} onClick={() => deleteConversation(chat.id)}><X size={13}/></button></div>)}</nav><div className="sidebar-bottom"><div className="sidebar-tip"><Sparkles size={16}/><div><strong>{t('A little inspiration')}</strong><p>{t('Good questions open up new perspectives.')}</p></div></div></div></> : page === 'dashboard' ? <div className="document-sidebar"><div className="sidebar-label">{t(dashboardContent[role].eyebrow)}</div><div className="nav-current"><LayoutDashboard size={17}/><span>{t('Overview')}</span><span className="nav-dot"/></div></div> : page === 'work' ? <nav className="document-sidebar work-sidebar" aria-label={t('Work management')}><div className="sidebar-label">{t('WORK')}</div>{([['tasks', 'Tasks', ClipboardList], ['approvals', 'Approvals', ClipboardCheck], ['notifications', 'Notifications', Bell]] as const).map(([view, label, Icon]) => <button key={view} type="button" className={'work-sidebar-item ' + (workView === view ? 'work-sidebar-active' : '')} aria-label={t(label)} aria-current={workView === view ? 'page' : undefined} onClick={() => { setWorkView(view); setSidebarOpen(false) }}><Icon size={17}/><span>{t(label)}</span></button>)}</nav> : <div className="document-sidebar"><div className="sidebar-label">{t('DOCUMENTS')}</div><div className="nav-current" aria-label={t('Document library')}><FileText size={17}/><span>{t('Document library')}</span><span className="nav-dot"/></div><nav className="document-sidebar-status" aria-label={t('Document management')}><button className="work-sidebar-item" onClick={() => { setPage('documents'); setDocumentSelection(null); setLibraryUpload(null) }}>{t('Document Library')}</button><button className="work-sidebar-item" onClick={() => setPage('knowledge-chat')}>{t('Knowledge chat')}</button><button className="work-sidebar-item" onClick={() => setPage('graph')}>{t('Knowledge Graph')}</button><button className="work-sidebar-item" onClick={() => setPage('access')}>{t('Access Management')}</button></nav></div>}<div className="sidebar-resize" role="separator" tabIndex={0} aria-label={t('Resize sidebar')} aria-orientation="vertical" aria-valuemin={64} aria-valuemax={420} aria-valuenow={sidebarCollapsed ? 64 : sidebarWidth}
      onPointerDown={event => { if (event.button !== 0) return; const width = sidebarCollapsed ? 64 : sidebarWidth; resizeStart.current = { x: event.clientX, width, current: width }; setDragWidth(width); setSidebarResizing(true); event.currentTarget.setPointerCapture(event.pointerId) }}
      onPointerMove={event => { if (resizeStart.current) { const width = Math.max(64, Math.min(420, resizeStart.current.width + event.clientX - resizeStart.current.x)); resizeStart.current.current = width; setDragWidth(width); setSidebarCollapsed(width <= 150) } }}
      onPointerUp={finishSidebarResize} onPointerCancel={finishSidebarResize} onLostPointerCapture={finishSidebarResize}
      onKeyDown={event => { if (event.key === 'ArrowLeft') { event.preventDefault(); if (sidebarWidth <= 220 || sidebarCollapsed) setSidebarCollapsed(true); else setClampedSidebarWidth(sidebarWidth - 10) } else if (event.key === 'ArrowRight') { event.preventDefault(); if (sidebarCollapsed) setSidebarCollapsed(false); else setClampedSidebarWidth(sidebarWidth + 10) } else if (event.key === 'Home') { event.preventDefault(); setSidebarCollapsed(true) } else if (event.key === 'End') { event.preventDefault(); setSidebarCollapsed(false); setClampedSidebarWidth(420) } }}/></aside>
    <main className="main-area">
      <div className="page-panel" hidden={page !== 'chat'}><div className="chat-scroll"><div className={'chat-content ' + (!active?.messages.length ? 'chat-empty' : '')}>
      {!active?.messages.length ? <section className="welcome"><div className="welcome-icon"><Sparkles size={26}/><span><Sparkles size={10} aria-hidden="true"/></span></div><div className="welcome-kicker">{t('YOUR KNOWLEDGE ASSISTANT')} <span className="decorative-spark"><Sparkles size={10} aria-hidden="true"/></span></div><h1>{t('Hello,')} {user}<span>.</span><br/><em>{t('What would you like to explore today?')}</em></h1><p>{t('Ask questions, find ideas, or explore knowledge.')}<br/>{t('Everything starts with a conversation.')}</p><div className="suggestions-label"><span>{t('TRY ASKING')}</span><span className="suggestions-line"/></div><div className="suggestions">{prompts.map((prompt, i) => { const Icon = [FileText, BookOpen, ShieldCheck, BarChart3][i]; return <button className="has-tooltip" data-tooltip={t('Ask a suggested question')} key={prompt} onClick={() => send(t(prompt))}><span className="suggestion-icon"><Icon size={18}/></span><span>{t(prompt)}</span><ArrowRight size={15} className="suggestion-arrow"/></button> })}</div></section> : <section className="messages" aria-label={t('Conversation messages')}><div className="conversation-title"><span>{t('CONVERSATION')}</span><h1>{active.title}</h1><p>{t('The responses below are examples only.')}</p></div>{active.messages.map(message => <div className={'message ' + message.role} key={message.id}><div className={'message-avatar ' + message.role}>{message.role === 'assistant' ? <Sparkles size={17}/> : user.charAt(0).toLocaleUpperCase('en')}</div><div className="message-body"><strong>{message.role === 'assistant' ? 'EKE Assistant' : user}</strong><div className="message-text">{message.content}</div>{message.chart?.type === 'documents-by-department' && <DemoChartView t={t}/>}{message.role === 'assistant' && <span className="message-caption"><Check size={13}/> {t('Demo response')}</span>}</div></div>)}<div ref={endRef}/></section>}
      </div></div><div className="composer-area">{storageError && <p className="storage-warning" role="status">{t('Unable to save in your browser; data may be lost on reload.')}</p>}<form className="composer" onSubmit={e => { e.preventDefault(); send(input) }}><textarea aria-label={t('Enter your question')} placeholder={t('Ask anything you would like to know...')} rows={1} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input) } }}/><div className="composer-bottom"><span><Sparkles size={14}/> {t('Knowledge assistant')} <ChevronDown size={13}/></span><div><span className="enter-hint">{t('Press Enter to send')}</span><Button className="has-tooltip tooltip-right" data-tooltip={t('Send your message')} type="submit" size="icon" aria-label={t('Send message')} disabled={!input.trim()}><ArrowUp size={19}/></Button></div></div></form><p className="composer-disclaimer"><Lightbulb size={13}/> {t('Demo mode')} · {t('Responses are examples and do not use real data.')}</p></div></div>{page === 'dashboard' && <div className="page-panel"><section className="role-dashboard"><div className="welcome-kicker">{t(dashboardContent[role].eyebrow)}</div><h1>{t(dashboardContent[role].title)}</h1><p>{t(dashboardContent[role].description)}</p><div className="role-demo-notice">{t('All values are fictional and do not reflect backend data.')}</div><div className="role-metrics">{dashboardContent[role].metrics.map(([label, value]) => <article key={label}><span>{t(label)}</span><strong>{value}</strong><small>{t('Sample data')}</small></article>)}</div><div className="role-panels"><section className="role-activity"><h2>{t('Recent activity')}</h2><p>{t('Example activity')}</p>{dashboardContent[role].activities.map(activity => <div className="role-activity-item" key={activity}><span className="role-activity-dot"/><span>{t(activity)}</span></div>)}</section><section className="role-quick"><h2>{t('Quick actions')}</h2><button type="button" onClick={() => setPage('chat')}><MessageSquare size={17}/>{t('Open chat')}<ArrowRight size={15}/></button><button type="button" onClick={() => setPage('documents')}><FileText size={17}/>{t('Open documents')}<ArrowRight size={15}/></button></section></div></section></div>}{page === 'work' && <div className="page-panel"><WorkWorkspace view={workView} t={t}/></div>}{page === 'ocr' && <OcrWorkspace t={t} onSave={(file, engine, runId, openChat, reviewMarkdown) => { setLibraryUpload({ file, engine, runId, openChat, reviewMarkdown }); setDocumentSelection(null); setPage('documents') }}/>}
      {page === 'documents' && <div className="page-panel"><DocumentLibrary initialUpload={libraryUpload} initialSelection={documentSelection} onBackToChat={() => setPage('chat')} t={t}/></div>}
      {page === 'access' && <div className="page-panel"><AccessManagement t={t}/></div>}
      {page === 'knowledge-chat' && <div className="page-panel"><KnowledgeChatWorkspace t={t} onOpenDocument={selection => { setDocumentSelection(selection); setLibraryUpload(null); setPage('documents') }}/></div>}
      {page === 'graph' && <div className="page-panel"><KnowledgeGraphWorkspace t={t} onOpenDocument={selection => { setDocumentSelection(selection); setLibraryUpload(null); setPage('documents') }}/></div>}<footer className="app-footer"><span>EKE OPS <span className="decorative-spark"><Sparkles size={10} aria-hidden="true"/></span> KNOWLEDGE ASSISTANT</span><span>{t('KNOWLEDGE STARTS WITH A QUESTION')} <ArrowDown size={12}/></span></footer></main></div>
}

