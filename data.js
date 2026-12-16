import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'

export const PILLARS = ['Travel', 'Running', 'Food', 'Work & Travel', 'Lifestyle', 'Personal story', 'Other']
export const IDEA_STATUS = { idea: 'ไอเดีย', in_progress: 'กำลังทำ', ready_to_record: 'พร้อมถ่าย', published: 'ลงแล้ว' }
export const SCRIPT_STATUS = { draft: 'ร่าง', in_progress: 'กำลังแก้', ready_to_record: 'พร้อมถ่าย', published: 'ลงแล้ว' }
export const DEFAULT_SETTINGS = { display_name: 'Bird', channel_dna: '', target_seconds: 60, weekly_goal: 3 }

// วันที่ตามเวลาเครื่อง (toISOString จะได้วันก่อนหน้าในช่วงเช้าที่ไทย)
export const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => isoDay(new Date())
export const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return isoDay(d) }
export const fmt = n => Number(n || 0).toLocaleString('en-US')
export const thDate = v => v ? new Date(`${v.slice(0, 10)}T00:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
export const engagement = v => Number(v.views) ? (Number(v.likes) + Number(v.comments) + Number(v.shares) + Number(v.saves)) / Number(v.views) * 100 : 0

export function groupVideos(videos, key) {
  const groups = {}
  for (const v of videos) (groups[v[key] || 'Other'] ||= []).push(v)
  return Object.entries(groups).map(([name, list]) => ({
    name,
    count: list.length,
    views: Math.round(list.reduce((n, v) => n + Number(v.views), 0) / list.length),
    engagement: list.reduce((n, v) => n + engagement(v), 0) / list.length
  })).sort((a, b) => b.views - a.views)
}

export function useTable(table, order = 'created_at', ascending = false) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.from(table).select('*').order(order, { ascending }).limit(1000)
    setError(error ? `โหลดข้อมูลไม่สำเร็จ: ${error.message}` : '')
    setRows(data || [])
    setLoading(false)
  }, [table, order, ascending])
  useEffect(() => { load() }, [load])

  const run = async query => {
    const { error } = await query
    if (error) { setError(`บันทึกไม่สำเร็จ: ${error.message}`); return false }
    await load()
    return true
  }
  return {
    rows, loading, error,
    add: row => run(supabase.from(table).insert(row)),
    update: (id, patch) => run(supabase.from(table).update(patch).eq('id', id)),
    remove: id => run(supabase.from(table).delete().eq('id', id))
  }
}
