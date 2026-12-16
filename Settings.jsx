import React, { useState } from 'react'
import { Download, LogOut } from 'lucide-react'
import { supabase } from '../supabase'
import { today } from '../lib/data.js'
import { PageHead, ErrorNote } from '../lib/ui.jsx'

const TABLES = ['scripts', 'content_ideas', 'stories', 'video_analytics', 'daily_account_analytics', 'channel_settings']

export default function Settings({ settings, setSettings, email }) {
  const [form, setForm] = useState(settings)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setStatus('') }

  const save = async e => {
    e.preventDefault()
    setError(''); setStatus('กำลังบันทึก...')
    const row = {
      id: 1, display_name: form.display_name.trim() || 'Bird', channel_dna: form.channel_dna.trim().slice(0, 2000),
      target_seconds: Number(form.target_seconds), weekly_goal: Number(form.weekly_goal), updated_at: new Date().toISOString()
    }
    const { data, error } = await supabase.from('channel_settings').upsert(row).select().single()
    if (error) { setStatus(''); return setError(`บันทึกไม่สำเร็จ: ${error.message}`) }
    setSettings(data); setForm(data); setStatus('บันทึกแล้ว')
  }

  const backup = async () => {
    setError('')
    const out = {}
    for (const table of TABLES) {
      const { data, error } = await supabase.from(table).select('*').limit(1000)
      if (error) return setError(`สำรอง ${table} ไม่สำเร็จ: ${error.message}`)
      out[table] = data
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `babiebixd-backup-${today()}.json` })
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageHead title="Settings" sub="ค่าที่นี่ถูกส่งให้ AI ตอนวิเคราะห์ไอเดียและเขียนสคริปต์" />
      <ErrorNote>{error}</ErrorNote>
      <form className="card settings-card" onSubmit={save}>
        <label>ชื่อที่ใช้ทักทาย<input className="field" maxLength={40} value={form.display_name} onChange={e => set('display_name', e.target.value)} /></label>
        <label>Channel DNA<textarea className="field" rows={5} maxLength={2000} placeholder="เช่น พูดเหมือนคุยกับเพื่อน ไม่สอน ไม่ขายของ" value={form.channel_dna} onChange={e => set('channel_dna', e.target.value)} /></label>
        <label>ความยาวคลิปเป้าหมาย (วินาที)<input className="field" type="number" min="15" max="180" required value={form.target_seconds} onChange={e => set('target_seconds', e.target.value)} /></label>
        <label>เป้าจำนวนคลิปต่อสัปดาห์<input className="field" type="number" min="1" max="21" required value={form.weekly_goal} onChange={e => set('weekly_goal', e.target.value)} /></label>
        <div className="row-actions"><button className="primary">บันทึก</button><span className="muted-note">{status}</span></div>
      </form>
      <section className="card settings-card spaced">
        <div><h2>บัญชี</h2><p>{email}</p></div>
        <div className="row-actions">
          <button className="ghost" onClick={backup}><Download size={14} />สำรองข้อมูลเป็น JSON</button>
          <button className="ghost" onClick={() => supabase.auth.signOut()}><LogOut size={14} />ออกจากระบบ</button>
        </div>
      </section>
    </>
  )
}
