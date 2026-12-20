import type { ReaderSnapshot } from '../StudioSplit'
import { useState, type FormEvent } from 'react'
import { knowledgeApi, splitList, type Identity, type Job } from '../../lib/knowledgeApi'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'
import type { TranslationKey } from '../../lib/i18n'

export type LibraryUpload = { file: File; engine?: string; runId?: string; openChat?: boolean; reviewMarkdown?: string; reader?: ReaderSnapshot }

export function DocumentUpload({ identity, initial, onCreated, t }: {
  identity: Identity; initial?: LibraryUpload | null; onCreated: (job: Job, reader?: ReaderSnapshot) => void; t: KnowledgeTranslator
}) {
  const [file, setFile] = useState<File | null>(initial?.file ?? null)
  const [runId, setRunId] = useState(initial?.runId)
  const [reviewMarkdown, setReviewMarkdown] = useState(initial?.reviewMarkdown)
  const [title, setTitle] = useState(initial?.file.name.replace(/\.[^.]+$/, '') ?? '')
  const [workspace, setWorkspace] = useState(identity.workspaces[0]?.id ?? '')
  const [classification, setClassification] = useState('internal')
  const [type, setType] = useState('document')
  const [tags, setTags] = useState('')
  const [departments, setDepartments] = useState('')
  const [projects, setProjects] = useState('')
  const [extract, setExtract] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<TranslationKey | null>(null)

  async function upload(event: FormEvent) {
    event.preventDefault()
    if (!file || busy) return
    setBusy(true); setError(null)
    try {
      const job = await knowledgeApi.create(file, {
        title, workspace_id: workspace, classification, document_type: type, tags: splitList(tags),
        departments: splitList(departments), projects: splitList(projects), extract_fields: extract,
        engine: initial?.engine ?? null,
        review_markdown: reviewMarkdown,
      }, runId)
      onCreated(job, file === initial?.file ? initial.reader : undefined)
    } catch (error) { setError(knowledgeError(error)) } finally { setBusy(false) }
  }

  return <form className="knowledge-form knowledge-card" onSubmit={upload}>
    <h2>{t('Upload document')}</h2>
    <label>{t('Choose a document')}<input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={event => {
      const next = event.target.files?.[0] ?? null
      setFile(next)
      setRunId(undefined)
      setReviewMarkdown(undefined)
      if (next && !title) setTitle(next.name.replace(/\.[^.]+$/, ''))
    }}/></label>
    {file && <small>{file.name}</small>}
    <label>{t('Title')}<input value={title} onChange={event => setTitle(event.target.value)} required maxLength={255}/></label>
    <label>{t('Workspace')}<select value={workspace} onChange={event => setWorkspace(event.target.value)} required>
      {identity.workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    <label>{t('Document type')}<input value={type} onChange={event => setType(event.target.value)} required/></label>
    <label>{t('Tags')}<input value={tags} onChange={event => setTags(event.target.value)} placeholder={t('Comma-separated values')}/></label>
    <label>{t('Classification')}<select value={classification} onChange={event => setClassification(event.target.value)}>
      <option value="internal">{t('Internal')}</option><option value="confidential">{t('Confidential')}</option>
    </select></label>
    <label>{t('Departments')}<input value={departments} onChange={event => setDepartments(event.target.value)} placeholder={identity.departments.join(', ')}/></label>
    <label>{t('Projects')}<input value={projects} onChange={event => setProjects(event.target.value)} placeholder={identity.projects.join(', ')}/></label>
    <label className="knowledge-check"><input type="checkbox" checked={extract} onChange={event => setExtract(event.target.checked)}/>{t('Extract structured data with SLM')}</label>
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    <button className="ocr-primary" disabled={busy || !file || !workspace || !title.trim()} type="submit">{t(busy ? 'Uploading…' : 'Queue document')}</button>
  </form>
}
