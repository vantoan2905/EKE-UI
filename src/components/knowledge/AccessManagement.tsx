import { useEffect, useRef, useState, type FormEvent } from 'react'
import { knowledgeApi, splitList, type Membership, type MembershipSettings } from '../../lib/knowledgeApi'
import type { TranslationKey } from '../../lib/i18n'
import { useKnowledgeIdentity } from './useKnowledgeIdentity'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

const roles = ['Employee', 'Evaluator', 'AI Engineer', 'Knowledge Manager', 'Sales Manager', 'Purchase Manager', 'Stock Manager', 'Accounts Manager', 'Organization Admin', 'Platform Admin']

export function AccessManagement({ t }: { t: KnowledgeTranslator }) {
  const { identity, error: identityError } = useKnowledgeIdentity()
  const [members, setMembers] = useState<Membership[]>([])
  const [selected, setSelected] = useState<Membership | null>(null)
  const [email, setEmail] = useState('')
  const roleInput = useRef<HTMLSelectElement>(null)
  const [role, setRole] = useState('Employee')
  const [departments, setDepartments] = useState('')
  const [projects, setProjects] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<TranslationKey | null>(null)
  const canManage = identity?.capabilities.includes('identity:membership:manage')
  const organization = identity?.organization_id
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!canManage || !organization) return
    const controller = new AbortController()
    knowledgeApi.members(organization, controller.signal).then(result => {
      if (!controller.signal.aborted) setMembers(result)
    }).catch(error => { if (!controller.signal.aborted) setError(knowledgeError(error)) })
    return () => controller.abort()
  }, [organization, canManage, tick])
  function choose(member: Membership | null) {
    setSelected(member); setRole(member?.role ?? 'Employee')
    setDepartments(member?.departments.join(', ') ?? ''); setProjects(member?.projects.join(', ') ?? '')
    setEmail(''); setError(null)
    if (member) roleInput.current?.focus()
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!organization || busy) return
    setBusy(true); setError(null)
    const body: MembershipSettings = { role, departments: splitList(departments), projects: splitList(projects) }
    try {
      if (selected) await knowledgeApi.updateMember(organization, selected.user_id, body)
      else await knowledgeApi.assign(organization, email, body)
      choose(null); setTick(value => value + 1)
    } catch (error) { setError(knowledgeError(error)) } finally { setBusy(false) }
  }
  return <section className="knowledge-workspace">
    <div className="knowledge-heading"><h1>{t('Access Management')}</h1>{identity && <small>{identity.organization_id} · {identity.role}</small>}</div>
    {identityError && <p role="alert" className="knowledge-error">{t('Your account needs an organization membership.')}</p>}
    {identity && !canManage && <p role="alert">{t('Membership administration is restricted.')}</p>}
    {canManage && <>
      {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
      <div className="knowledge-table-wrap"><table className="knowledge-table"><thead><tr>
        <th>{t('Account')}</th><th>{t('Role')}</th><th>{t('Departments')}</th><th>{t('Projects')}</th><th>{t('Edit')}</th>
      </tr></thead><tbody>{members.map(member => <tr key={member.user_id}>
        <td><strong>{member.name}</strong><small className="studio-account">{member.email}</small></td><td>{member.role}</td>
        <td>{member.departments.join(', ')}</td><td>{member.projects.join(', ')}</td>
        <td><button type="button" className="knowledge-button" disabled={member.user_id === identity?.user_id || (member.role === 'Platform Admin' && identity?.role !== 'Platform Admin')} onClick={() => choose(member)}>{t('Edit')}</button></td>
      </tr>)}</tbody></table></div>
      <form className="knowledge-card knowledge-form" onSubmit={save}>
        <h2>{t(selected ? 'Edit member' : 'Assign registered account')}</h2>
        {selected ? <p>{selected.name}</p> : <label>{t('Email')}<input type="email" required value={email} onChange={event => setEmail(event.target.value)}/></label>}
        <label>{t('Role')}<select ref={roleInput} value={role} onChange={event => setRole(event.target.value)}>
          {roles.filter(item => item !== 'Platform Admin' || identity?.role === 'Platform Admin').map(item => <option key={item}>{item}</option>)}
        </select></label>
        <label>{t('Departments')}<input value={departments} onChange={event => setDepartments(event.target.value)} placeholder={identity?.departments.join(', ')}/></label>
        <label>{t('Projects')}<input value={projects} onChange={event => setProjects(event.target.value)} placeholder={identity?.projects.join(', ')}/></label>
        <div className="knowledge-controls studio-confirm">
          <div><strong>{selected?.name || email || t('Account')}</strong> · {role}
            <small>{t('Departments')} · {departments || '—'} / {t('Projects')} · {projects || '—'}</small>
          </div>
          <button className="ocr-primary" type="submit" disabled={busy}>{t('Save membership')}</button>
          {selected && <button className="knowledge-button" type="button" onClick={() => choose(null)}>{t('Cancel')}</button>}
        </div>
      </form>
    </>}
  </section>
}
