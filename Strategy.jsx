import React from 'react'
import { useTable, groupVideos, fmt, daysAgo } from '../lib/data.js'
import { PageHead, ErrorNote } from '../lib/ui.jsx'

function Table({ title, rows }) {
  return (
    <section className="card import-compare">
      <h2>{title}</h2>
      <div className="import-table-wrap">
        <table className="import-table plain">
          <thead><tr><th>กลุ่ม</th><th>คลิป</th><th>วิวเฉลี่ย</th><th>Engagement</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.name}><td>{r.name}</td><td>{r.count}</td><td>{fmt(r.views)}</td><td>{r.engagement.toFixed(2)}%</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  )
}

export default function Strategy({ settings, go }) {
  const videos = useTable('video_analytics', 'published_at')
  const pillars = groupVideos(videos.rows, 'content_pillar')
  const hooks = groupVideos(videos.rows, 'hook_type')
  const solid = pillars.filter(p => p.count >= 3)
  const done = videos.rows.filter(v => v.published_at >= daysAgo(6)).length

  return (
    <>
      <PageHead title="Strategy" sub="สรุปจากคลิปที่บันทึกไว้ใน Analytics" />
      <ErrorNote>{videos.error}</ErrorNote>
      <div className="strategy-grid spaced">
        <section className="card strategy-card"><small>ควรทำต่อ</small><h2>{solid[0]?.name || 'ข้อมูลยังไม่พอ'}</h2>
          <p>{solid[0] ? `วิวเฉลี่ย ${fmt(solid[0].views)} จาก ${solid[0].count} คลิป สูงสุดในกลุ่มที่มีอย่างน้อย 3 คลิป` : 'ต้องมีอย่างน้อย 3 คลิปใน pillar เดียวกันก่อนจะแนะนำ'}</p></section>
        <section className="card strategy-card"><small>เป้า 7 วันล่าสุด</small><h2>{done} / {settings.weekly_goal} คลิป</h2>
          <p>{done >= settings.weekly_goal ? 'ถึงเป้าแล้ว' : `ยังขาด ${settings.weekly_goal - done} คลิป`}</p></section>
        <section className="card strategy-card"><small>Channel DNA</small><p>{settings.channel_dna || 'ยังไม่ได้เขียน AI จะใช้สไตล์พื้นฐานของช่อง'}</p>
          <button className="text-btn" onClick={() => go('settings')}>แก้ไข</button></section>
      </div>
      {videos.rows.length > 0
        ? <><Table title="ตาม Content pillar" rows={pillars} /><Table title="ตาม Hook" rows={hooks} /></>
        : !videos.loading && <p className="muted-note">ยังไม่มีข้อมูลคลิป <button className="text-btn" onClick={() => go('analytics')}>เพิ่มคลิปแรก</button></p>}
    </>
  )
}
