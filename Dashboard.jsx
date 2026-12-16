import React from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import { useTable, groupVideos, fmt, thDate, isoDay, daysAgo, IDEA_STATUS } from '../lib/data.js'
import { ErrorNote } from '../lib/ui.jsx'

export default function Dashboard({ go, settings, useIdea }) {
  const daily = useTable('daily_account_analytics', 'date')
  const videos = useTable('video_analytics', 'published_at')
  const ideas = useTable('content_ideas')

  // ยึดวันล่าสุดที่มีข้อมูล ไม่ใช่วันนี้ เพราะข้อมูลมาจากการนำเข้า CSV
  const latest = daily.rows[0]?.date
  const span = (from, to) => {
    if (!latest) return []
    const edge = n => { const d = new Date(`${latest}T00:00:00`); d.setDate(d.getDate() - n); return isoDay(d) }
    return daily.rows.filter(r => r.date > edge(to) && r.date <= edge(from))
  }
  const now = span(0, 30), before = span(30, 60)
  const sum = (rows, k) => rows.reduce((n, r) => n + Number(r[k]), 0)
  const rate = rows => sum(rows, 'video_views') ? (sum(rows, 'likes') + sum(rows, 'comments') + sum(rows, 'shares')) / sum(rows, 'video_views') * 100 : 0
  const change = (a, b) => before.length === 30 && b ? `${a >= b ? '+' : ''}${((a - b) / b * 100).toFixed(1)}% จาก 30 วันก่อนหน้า` : `ข้อมูล ${now.length} วัน`
  const metrics = [
    ['Video views', fmt(sum(now, 'video_views')), change(sum(now, 'video_views'), sum(before, 'video_views'))],
    ['Profile views', fmt(sum(now, 'profile_views')), change(sum(now, 'profile_views'), sum(before, 'profile_views'))],
    ['Engagement', `${rate(now).toFixed(2)}%`, change(rate(now), rate(before))],
    ['Shares', fmt(sum(now, 'shares')), change(sum(now, 'shares'), sum(before, 'shares'))]
  ]

  const series = [...now].reverse()
  const max = Math.max(...series.map(r => Number(r.video_views)), 1)
  const points = series.map((r, i) => `${series.length > 1 ? i / (series.length - 1) * 700 : 350},${180 - Number(r.video_views) / max * 170}`).join(' ')

  const pillars = groupVideos(videos.rows, 'content_pillar').slice(0, 4)
  const open = ideas.rows.filter(i => i.status !== 'published')
    .sort((a, b) => (a.planned_date || '9999').localeCompare(b.planned_date || '9999'))
  const done = videos.rows.filter(v => v.published_at >= daysAgo(6)).length
  const hour = new Date().getHours()

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, {settings.display_name}<span className="accent">.</span></h1>
          <p>{new Date().toLocaleDateString('th-TH', { dateStyle: 'full' })}{latest ? ` · ข้อมูลช่องถึง ${thDate(latest)}` : ''}</p>
        </div>
        <button className="primary" onClick={() => go('script')}><Sparkles size={17} />Create content</button>
      </div>

      <ErrorNote>{daily.error || videos.error}</ErrorNote>

      <section className="metrics">
        {metrics.map(([label, value, note]) => (
          <motion.div whileHover={{ y: -3 }} className="metric card" key={label}>
            <span>{label}</span><strong>{daily.loading ? '…' : value}</strong><small>{note}</small>
          </motion.div>
        ))}
      </section>

      <div className="grid-2">
        <section className="card chart-card">
          <div className="section-head"><h2>Views, 30 วันล่าสุด</h2><button className="text-btn" onClick={() => go('analytics')}>Analytics<ArrowUpRight size={15} /></button></div>
          {series.length ? (
            <div className="chart">
              <svg viewBox="0 0 700 190" preserveAspectRatio="none" role="img" aria-label="กราฟยอดดูรายวัน">
                <polyline points={points} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
              </svg>
              <div className="chart-labels"><span>{thDate(series[0].date)}</span><span>{thDate(series.at(-1).date)}</span></div>
            </div>
          ) : <p className="muted-note">ยังไม่มีข้อมูล นำเข้า CSV ได้ที่หน้า Analytics</p>}
        </section>

        <section className="card insight">
          <div className="section-head"><h2>Content pillar ไหนได้วิว</h2></div>
          {pillars.length ? pillars.map(p => (
            <div className="bar-row" key={p.name}>
              <span>{p.name} ({p.count} คลิป)</span><b>{fmt(p.views)}</b>
              <div><i style={{ width: `${p.views / (pillars[0].views || 1) * 100}%` }} /></div>
            </div>
          )) : <p className="muted-note">เพิ่มข้อมูลคลิปในหน้า Analytics เพื่อเปรียบเทียบ</p>}
          <div className="workflow-row">
            <div><span>คลิปที่ลงใน 7 วันล่าสุด</span><b>{done} / {settings.weekly_goal}</b></div>
            <div className="workflow-track"><i style={{ width: `${Math.min(100, done / settings.weekly_goal * 100)}%` }} /></div>
          </div>
          <button className="text-btn" onClick={() => go('strategy')}>View strategy<ArrowUpRight size={15} /></button>
        </section>
      </div>

      <section className="card next">
        <div className="section-head"><h2>Next up</h2><button className="text-btn" onClick={() => go('ideas')}>See all<ArrowUpRight size={15} /></button></div>
        {open.length ? (
          <div className="ideas-row">
            {open.slice(0, 5).map(i => (
              <motion.button whileHover={{ y: -4 }} className="idea-card" key={i.id} onClick={() => useIdea(i.title)}>
                <span>{i.planned_date ? thDate(i.planned_date) : IDEA_STATUS[i.status]}</span>
                <h3>{i.title}</h3><div><small>{i.pillar}</small></div>
              </motion.button>
            ))}
          </div>
        ) : <p className="muted-note">ยังไม่มีไอเดียรอทำ เพิ่มได้ที่หน้า Content Ideas</p>}
      </section>
    </>
  )
}
