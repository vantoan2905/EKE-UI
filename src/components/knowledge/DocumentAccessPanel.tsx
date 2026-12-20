import { useEffect, useState, type FormEvent } from 'react'
import { knowledgeApi, splitList, type AccessSettings, type Identity, type Membership } from '../../lib/knowledgeApi'
import type { TranslationKey } from '../../lib/i18n'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

export function DocumentAccessPanel({ documentId, title, identity, t, onSaved }: {
  documentId: string; title: string; identity: Identity; t: KnowledgeTranslator; onSaved: () => void
}) {
  const [settings, setSettings] = useState<AccessSettings | null>(null)
  const [members, setMembers] = useState<Membership[]>([])
  const [departments, setDepartments] = useState('')
  const [projects, setProjects] = useState('')
  const [grants, setGrants] = useState('')
  const [error, setError] = useState<TranslationKey | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    knowledgeApi.access(documentId, controller.signal).then(access => {
      if (!controller.signal.aborted) {
        setSettings(access); setDepartments(access.departments.join(', ')); setProjects(access.projects.join(', '))
        setGrants(access.granted_users.join(', '))
      }
    }).catch(error => { if (!controller.signal.aborted) setError(knowledgeError(error)) })
    if (identity.capabilities.includes('identity:membership:manage')) {
      knowledgeApi.members(identity.organization_id, controller.signal).then(result => {
        if (!controller.signal.aborted) setMembers(result)
      }).catch(() => {})
    }
    return () => controller.abort()
  }, [documentId, identity])
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!settings || busy) return
    setBusy(true); setError(null)
    try {
      const updated = await knowledgeApi.updateAccess(documentId, {
        ...settings, departments: splitList(departments), projects: splitList(projects), granted_users: splitList(grants),
      })
      setSettings(updated); onSaved()
    } catch (error) { setError(knowledgeError(error)) } finally { setBusy(false) }
  }
  return <section className="knowledge-card">
    <h2>{t('Document permissions')}</h2>
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    {settings ? <form className="knowledge-form" onSubmit={save}>
      <label>{t('Classification')}<select value={settings.classification} onChange={event => setSettings({ ...settings, classification: event.target.value })}><option value="internal">{t('Internal')}</option><option value="confidential">{t('Confidential')}</option></select></label>
      <label>{t('Departments')}<input value={departments} onChange={event => setDepartments(event.target.value)}/></label>
      <label>{t('Projects')}<input value={projects} onChange={event => setProjects(event.target.value)}/></label>
      <label className="knowledge-check"><input type="checkbox" checked={settings.restricted_access} onChange={event => setSettings({ ...settings, restricted_access: event.target.checked })}/>{t('Restrict access to granted members')}</label>
      {settings.restricted_access && <>
        <label>{t('Granted user IDs')}<input value={grants} onChange={event => setGrants(event.target.value)}/></label>
        {members.map(member => <label className="knowledge-check" key={member.user_id}>
          <input type="checkbox" checked={splitList(grants).includes(member.user_id)} onChange={event => setGrants(
            (event.target.checked ? [...splitList(grants), member.user_id] : splitList(grants).filter(id => id !== member.user_id)).join(', ')
          )}/>{member.name} ({member.role})
        </label>)}
      </>}
      <div className="knowledge-controls studio-confirm">
        <div><strong>{title}</strong> · {t(settings.classification === 'internal' ? 'Internal' : 'Confidential')}
          <small>{t('Departments')} · {departments || '—'} / {t('Projects')} · {projects || '—'}</small>
          {settings.restricted_access && <small>{t('Account')} · {splitList(grants).map(id =>
            members.find(member => member.user_id === id)?.name ?? id).join(', ') || '—'}</small>}
        </div>
        <button type="submit" className="ocr-primary" disabled={busy}>{t('Save permissions')}</button>
      </div>
    </form> : !error && <p role="status">{t('Loading document…')}</p>}
  </section>
}
