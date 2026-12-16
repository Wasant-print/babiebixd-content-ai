import React, { useState } from 'react'
import { PenLine, Plus, Sparkles, Trash2 } from 'lucide-react'
import { supabase } from '../supabase'
import { useTable, PILLARS, IDEA_STATUS, thDate, today } from '../lib/data.js'
import { PageHead, ErrorNote } from '../lib/ui.jsx'

export default function Ideas({ settings, useIdea }) {
  const ideas = useTable('content_ideas')
  const [form, setForm] = useState({ title: '', pillar: 'Travel', planned_date: '' })
  const [filter, setFilter] = useState('all')
  const [suggestions, setSuggestions] = useState([])
  const [busy, setBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const submit = async e => {
    e.preventDefault()
    if (!form.title.trim()) return
    const ok = await ideas.add({ ...form, title: form.title.trim(), planned_date: form.planned_date || null })
    if (ok) setForm({ title: '', pillar: form.pillar, planned_date: '' })
  }

  const suggest = async () => {
    setBusy(true); setAiError('')
    try {
      const { data: top } = await supabase.from('video_analytics').select('title,views').order('views', { ascending: false }).limit(10)
      const { data, error } = await supabase.functions.invoke('suggest-ideas', {
        body: { channelStyle: settings.channel_dna, existing: ideas.rows.map(i => i.title), top: (top || []).map(v => `${v.title} (${v.views} views)`) }
      })
      if (error || !data?.ideas) throw new Error()
      setSuggestions(data.ideas)
    } catch {
      setAiError('ให้ AI คิดไอเดียไม่สำเร็จ ลองอีกครั้ง')
    }
    setBusy(false)
  }

  const keep = async s => {
    const ok = await ideas.add({ title: String(s.title).slice(0, 500), note: s.note, pillar: PILLARS.includes(s.pillar) ? s.pillar : 'Other' })
    if (ok) setSuggestions(list => list.filter(x => x !== s))
  }

  const shown = ideas.rows.filter(i => filter === 'all' || i.status === filter)

  return (
    <>
      <PageHead title="Content Ideas" sub="เก็บไอเดีย วางวันถ่าย แล้วส่งเข้า Script Studio">
        <button className="primary" onClick={suggest} disabled={busy}><Sparkles size={16} />{busy ? 'กำลังคิด...' : 'ให้ AI คิด 5 ไอเดีย'}</button>
      </PageHead>
      <ErrorNote>{ideas.error || aiError}</ErrorNote>

      {suggestions.length > 0 && (
        <div className="idea-bank-grid spaced">
          {suggestions.map(s => (
            <article className="card idea-bank-card" key={s.title}>
              <small>AI · {s.pillar}</small><p><b>{s.title}</b><br />{s.note}</p>
              <div><button className="primary small" onClick={() => keep(s)}><Plus size={14} />เก็บไว้</button></div>
            </article>
          ))}
        </div>
      )}

      <form className="card idea-input calendar-form" onSubmit={submit}>
        <input className="field" aria-label="ไอเดีย" placeholder="ไอเดียใหม่..." maxLength={500} value={form.title} onChange={e => set('title', e.target.value)} />
        <select className="field" aria-label="Pillar" value={form.pillar} onChange={e => set('pillar', e.target.value)}>{PILLARS.map(p => <option key={p}>{p}</option>)}</select>
        <input className="field" aria-label="วันที่วางแผน" type="date" value={form.planned_date} onChange={e => set('planned_date', e.target.value)} />
        <button className="primary"><Plus size={16} />เพิ่ม</button>
      </form>

      <div className="filter-row">
        {[['all', 'ทั้งหมด'], ...Object.entries(IDEA_STATUS)].map(([v, l]) => (
          <button key={v} className={'filter-chip ' + (filter === v ? 'active' : '')} onClick={() => setFilter(v)}>{l}</button>
        ))}
      </div>

      {ideas.loading ? <p className="muted-note">กำลังโหลด...</p> : shown.length === 0 ? <p className="muted-note">ยังไม่มีไอเดียในหมวดนี้</p> : (
        <div className="idea-bank-grid">
          {shown.map(i => (
            <article className="card idea-bank-card" key={i.id}>
              <small>{i.pillar}{i.planned_date ? ` · ${thDate(i.planned_date)}` : ''}{i.planned_date && i.planned_date < today() && i.status !== 'published' ? ' · เลยกำหนด' : ''}</small>
              <p><b>{i.title}</b>{i.note && <><br />{i.note}</>}</p>
              <div>
                <select className="status-select" aria-label="สถานะ" value={i.status} onChange={e => ideas.update(i.id, { status: e.target.value })}>
                  {Object.entries(IDEA_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <span className="row-actions">
                  <button className="ghost" onClick={() => useIdea(i.title)}><PenLine size={13} />เขียนสคริปต์</button>
                  <button className="icon-btn" aria-label="ลบ" onClick={() => window.confirm('ลบไอเดียนี้?') && ideas.remove(i.id)}><Trash2 size={15} /></button>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  )
}
