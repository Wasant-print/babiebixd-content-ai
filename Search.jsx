import React, { useEffect, useState } from 'react'
import { supabase } from './supabase'

const SOURCES = [
  ['scripts', 'library', 'สคริปต์', r => r.idea],
  ['content_ideas', 'ideas', 'ไอเดีย', r => r.title],
  ['stories', 'stories', 'เรื่องเล่า', r => `${r.title} ${r.body}`],
  ['video_analytics', 'analytics', 'คลิป', r => r.title]
]

export default function Search({ onClose, open }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all(SOURCES.map(async ([table, page, label, text]) => {
      const { data } = await supabase.from(table).select('*').limit(500)
      return (data || []).map(r => ({ id: r.id, page, label, text: text(r) || '' }))
    })).then(all => { setItems(all.flat()); setLoading(false) })
  }, [])

  const word = q.trim().toLowerCase()
  const found = word ? items.filter(i => i.text.toLowerCase().includes(word)).slice(0, 12) : []

  return (
    <div className="search-layer" onClick={onClose}>
      <div className="card search-box" role="dialog" aria-modal="true" aria-label="ค้นหา" onClick={e => e.stopPropagation()}>
        <input className="field" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาสคริปต์ ไอเดีย เรื่องเล่า คลิป" />
        {loading && <p className="muted-note">กำลังโหลด...</p>}
        {!loading && word && !found.length && <p className="muted-note">ไม่พบ ลองคำอื่น</p>}
        {found.map(i => (
          <button key={i.page + i.id} className="search-hit" onClick={() => open(i.page, i.id)}>
            <small>{i.label}</small><span>{i.text.slice(0, 90)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
