import React, { useState } from 'react'
import { PenLine, Pencil, Trash2 } from 'lucide-react'
import { useTable, PILLARS, thDate } from '../lib/data.js'
import { PageHead, ErrorNote } from '../lib/ui.jsx'

const EMPTY = { title: '', body: '', pillar: 'Personal story' }

export default function Stories({ useIdea }) {
  const stories = useTable('stories')
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState(null)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const reset = () => { setForm(EMPTY); setEditing(null) }

  const submit = async e => {
    e.preventDefault()
    if (!form.title.trim()) return
    const ok = editing ? await stories.update(editing, form) : await stories.add(form)
    if (ok) reset()
  }

  return (
    <>
      <PageHead title="Story Bank" sub="จดเรื่องที่เจอจริง ไว้หยิบมาเล่าทีหลัง" />
      <ErrorNote>{stories.error}</ErrorNote>
      <form className="card idea-input" onSubmit={submit}>
        <input className="field" aria-label="ชื่อเรื่อง" placeholder="ชื่อเรื่อง" maxLength={200} required value={form.title} onChange={e => set('title', e.target.value)} />
        <textarea aria-label="รายละเอียด" placeholder="เกิดอะไรขึ้น รู้สึกยังไง จำรายละเอียดอะไรได้" value={form.body} onChange={e => set('body', e.target.value)} />
        <div className="input-foot">
          <select className="status-select" aria-label="Pillar" value={form.pillar} onChange={e => set('pillar', e.target.value)}>{PILLARS.map(p => <option key={p}>{p}</option>)}</select>
          <span className="row-actions">
            {editing && <button type="button" className="ghost" onClick={reset}>ยกเลิก</button>}
            <button className="primary">{editing ? 'บันทึกการแก้ไข' : 'เก็บเรื่องนี้'}</button>
          </span>
        </div>
      </form>

      {stories.loading ? <p className="muted-note">กำลังโหลด...</p> : (
        <div className="story-grid">
          {stories.rows.map(s => (
            <article className="card story-card" key={s.id}>
              <small>{s.pillar} · {thDate(s.created_at)}</small>
              <p><b>{s.title}</b>{'\n'}{s.body}</p>
              <span className="row-actions">
                <button className="ghost" onClick={() => useIdea(`${s.title}\n${s.body}`.slice(0, 500))}><PenLine size={13} />เขียนสคริปต์</button>
                <button className="icon-btn" aria-label="แก้ไข" onClick={() => { setEditing(s.id); setForm({ title: s.title, body: s.body, pillar: s.pillar }); window.scrollTo(0, 0) }}><Pencil size={15} /></button>
                <button className="icon-btn" aria-label="ลบ" onClick={() => window.confirm('ลบเรื่องนี้?') && stories.remove(s.id)}><Trash2 size={15} /></button>
              </span>
            </article>
          ))}
        </div>
      )}
    </>
  )
}
