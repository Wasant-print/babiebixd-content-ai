import React, { useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, CloudUpload, FileSpreadsheet, RefreshCw, ShieldCheck } from 'lucide-react'
import { supabase } from './supabase'
import { today } from './lib/data.js'

const COLUMNS = ['Date', 'Video Views', 'Profile Views', 'Likes', 'Comments', 'Shares']
const DB_FIELDS = ['video_views', 'profile_views', 'likes', 'comments', 'shares']


function parseCSV(text) {
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++ }
    else if (c === '"') quoted = !quoted
    else if (c === ',' && !quoted) { row.push(cell); cell = '' }
    else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); if (row.some(v => v.trim())) rows.push(row)
      row = []; cell = ''
    } else cell += c
  }
  row.push(cell); if (row.some(v => v.trim())) rows.push(row)
  return rows
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

function readDay(label) {
  const iso = label.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (iso) return { year: Number(iso[1]), month: Number(iso[2]) - 1, day: Number(iso[3]) }
  const match = label.trim().match(/^([A-Za-z]+)\s+(\d{1,2})$/)
  const month = match ? MONTHS.indexOf(match[1].toLowerCase()) : -1
  if (month < 0) throw new Error(`รูปแบบวันที่ไม่ถูกต้อง: ${label}`)
  return { month, day: Number(match[2]) }
}

// TikTok ไม่ใส่ปีมาในไฟล์ จึงไล่จากแถวล่าสุดย้อนกลับ โดยวันล่าสุดต้องไม่เกิน endDate
export function assignDates(labels, endDate) {
  const parts = labels.map(readDay)
  const key = p => p.month * 31 + p.day
  let up = 0
  for (let i = 1; i < parts.length; i++) up += key(parts[i]) > key(parts[i - 1]) ? 1 : -1
  const order = parts.map((_, i) => i)
  if (up >= 0) order.reverse() // ล่าสุดก่อน
  let limit = new Date(`${endDate}T00:00:00Z`)
  const out = []
  for (const i of order) {
    const { month, day, year } = parts[i]
    let y = year ?? limit.getUTCFullYear()
    let date = new Date(Date.UTC(y, month, day))
    let tries = 0
    while (!year && (date > limit || date.getUTCMonth() !== month) && tries++ < 8) date = new Date(Date.UTC(--y, month, day))
    if (date.getUTCMonth() !== month || date.getUTCDate() !== day) throw new Error(`วันที่ไม่มีอยู่จริง: ${labels[i]}`)
    out[i] = date.toISOString().slice(0, 10)
    limit = new Date(date.getTime() - 86400000)
  }
  return out
}

function parseFile(text, endDate) {
  const raw = parseCSV(text)
  if (raw.length < 2) throw new Error('ไม่พบข้อมูลใน CSV')
  const header = raw[0].map(x => x.trim().replace(/^\uFEFF/, ''))
  if (header.join('|') !== COLUMNS.join('|')) throw new Error(`หัวตารางไม่ตรงกับไฟล์ TikTok ที่รองรับ ต้องเป็น: ${COLUMNS.join(', ')}`)
  const body = raw.slice(1)
  if (body.length > 1000) throw new Error('ไฟล์มีเกิน 1,000 แถว')
  body.forEach((cells, i) => { if (cells.length !== COLUMNS.length) throw new Error(`แถว ${i + 2}: จำนวนคอลัมน์ไม่ครบ`) })
  const dates = assignDates(body.map(c => c[0]), endDate)
  const seen = new Set()
  return body.map((cells, index) => {
    const date = dates[index]
    if (seen.has(date)) throw new Error(`พบวันที่ซ้ำในไฟล์: ${date}`)
    seen.add(date)
    const values = cells.slice(1).map((value, j) => {
      const n = Number(value)
      if (!/^-?\d+$/.test(value.trim()) || !Number.isSafeInteger(n)) throw new Error(`แถว ${index + 2}: ${COLUMNS[j + 1]} ต้องเป็นจำนวนเต็ม`)
      return n
    })
    return { date, video_views: values[0], profile_views: values[1], likes: values[2], comments: values[3], shares: values[4] }
  })
}

const fmt = n => Number(n || 0).toLocaleString('en-US')
const same = (a, b) => DB_FIELDS.every(k => Number(a[k]) === Number(b[k]))

export default function AccountAnalyticsImport({ onImported }) {
  const inputRef = useRef(null)
  const [fileName, setFileName] = useState('')
  const [file, setFile] = useState(null)
  const [endDate, setEndDate] = useState(today)
  const [rows, setRows] = useState([])
  const [existing, setExisting] = useState({})
  const [selectedUpdates, setSelectedUpdates] = useState([])
  const [token, setToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [done, setDone] = useState(null)

  const duplicates = useMemo(() => rows.filter(r => existing[r.date] && !same(r, existing[r.date])), [rows, existing])
  const unchanged = useMemo(() => rows.filter(r => existing[r.date] && same(r, existing[r.date])).length, [rows, existing])
  const newRows = useMemo(() => rows.filter(r => !existing[r.date]), [rows, existing])
  const negativeComments = useMemo(() => rows.filter(r => r.comments < 0), [rows])

  const loadFile = async (file, end = endDate) => {
    if (!file) return
    setFile(file); setError(''); setNotice(''); setDone(null); setRows([]); setExisting({}); setSelectedUpdates([])
    try {
      if (!file.name.toLowerCase().endsWith('.csv')) throw new Error('รองรับไฟล์ CSV เท่านั้นในเวอร์ชันนี้')
      const parsed = parseFile(await file.text(), end)
      setRows(parsed); setFileName(file.name); setLoading(true)
      const { data, error: queryError } = await supabase
        .from('daily_account_analytics')
        .select('date, video_views, profile_views, likes, comments, shares')
        .gte('date', parsed.map(r => r.date).sort()[0])
        .lte('date', parsed.map(r => r.date).sort().at(-1))
      if (queryError) throw queryError
      const map = Object.fromEntries((data || []).map(item => [item.date, item]))
      setExisting(map)
      setNotice(`ตรวจสอบ CSV แล้ว ${parsed.length} วัน และอ่านข้อมูลเดิมจาก Supabase ได้ ${(data || []).length} วัน`)
    } catch (e) { setError(e.message || 'อ่านไฟล์ไม่สำเร็จ'); setRows([]) }
    finally { setLoading(false) }
  }

  const toggleUpdate = date => setSelectedUpdates(current => current.includes(date) ? current.filter(x => x !== date) : [...current, date])

  const importData = async () => {
    if (!token.trim()) { setError('กรุณาใส่ Import Secret ก่อนนำเข้าข้อมูล'); return }
    if (!rows.length) return
    setImporting(true); setError(''); setNotice(''); setDone(null)
    try {
      const updateDates = selectedUpdates
      const payloadRows = rows.filter(r => !existing[r.date] || updateDates.includes(r.date))
      if (!payloadRows.length) throw new Error('ไม่มีข้อมูลใหม่หรือวันที่ที่เลือกให้อัปเดต')
      const { data, error: invokeError } = await supabase.functions.invoke('import-account-analytics', {
  body: { rows: payloadRows, overwriteDates: updateDates },
  headers: { 'x-import-secret': token.trim() }
})
      if (invokeError) throw new Error(invokeError.message || 'เรียกใช้ระบบนำเข้าไม่สำเร็จ')
      if (!data?.success) throw new Error(data?.error || 'ระบบนำเข้าตอบกลับไม่สำเร็จ')
      setDone(data)
      setNotice('นำเข้าข้อมูลเรียบร้อยแล้ว')
      setExisting(current => {
        const next = { ...current }
        payloadRows.forEach(r => { next[r.date] = r })
        return next
      })
      setSelectedUpdates([])
      if (typeof onImported === 'function') await onImported()
    } catch (e) { setError(`${e.message || 'นำเข้าไม่สำเร็จ'} — ตรวจสอบว่าได้ Deploy Edge Function และตั้ง IMPORT_SECRET แล้ว`) }
    finally { setImporting(false) }
  }

  return <div className="account-import">
    <div className="import-head">
      <div><div className="eyebrow">TIKTOK ANALYTICS · ACCOUNT DATA</div><h2>นำเข้าข้อมูลรายวัน</h2></div>
      <span className="studio-pill"><ShieldCheck size={15} /> Preview before import</span>
    </div>

    <section className="card import-upload">
      <div className="import-upload-icon"><CloudUpload size={25} /></div>
      <h2>Import your TikTok data</h2>
      <p>อัปโหลด Overview.csv จาก TikTok Studio (สูงสุด 1,000 วัน)</p>
      <label className="import-end">ไฟล์ส่งออกเมื่อ
        <input className="field" type="date" value={endDate} max={today()} onChange={e => { if (!e.target.value) return; setEndDate(e.target.value); if (file) loadFile(file, e.target.value) }} />
      </label>
      <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={e => { loadFile(e.target.files?.[0]); e.target.value = '' }} />
      <button className="primary" onClick={() => inputRef.current?.click()} disabled={loading || importing}><FileSpreadsheet size={16} /> {loading ? 'Checking data...' : 'Choose CSV file'}</button>
      {fileName && rows.length > 0 && <div className="import-file-name">{fileName}: {rows.map(r => r.date).sort()[0]} ถึง {rows.map(r => r.date).sort().at(-1)} (เช็กปีก่อนนำเข้า)</div>}
    </section>

    {error && <div className="import-alert error"><AlertTriangle size={16} />{error}</div>}
    {notice && <div className="import-alert success"><CheckCircle2 size={16} />{notice}</div>}

    {rows.length > 0 && <>
      <section className="import-stats">
        <div className="card metric"><span>Rows in file</span><strong>{fmt(rows.length)}</strong><small>Daily records</small></div>
        <div className="card metric"><span>New dates</span><strong>{fmt(newRows.length)}</strong><small>Will be inserted</small></div>
        <div className="card metric"><span>Changed dates</span><strong>{fmt(duplicates.length)}</strong><small>Require your approval</small></div>
        <div className="card metric"><span>Unchanged</span><strong>{fmt(unchanged)}</strong><small>Will be skipped</small></div>
      </section>

      {negativeComments.length > 0 && <div className="import-alert warning"><AlertTriangle size={16} /><div><b>พบ Comments ติดลบ {negativeComments.length} วัน</b><span>ระบบจะเก็บค่าตาม CSV ต้นฉบับ ไม่ปรับเป็นศูนย์</span></div></div>}

      <section className="card import-compare">
        <div className="section-head"><div><span className="eyebrow">REVIEW CHANGES</span><h2>Existing data vs CSV</h2><p>เลือกเฉพาะวันที่ต้องการเขียนทับ ข้อมูลที่ไม่เลือกจะคงค่าเดิม</p></div><button className="ghost" onClick={() => setSelectedUpdates(duplicates.map(r => r.date))} disabled={!duplicates.length}>Select all changed</button></div>
        {duplicates.length === 0 ? <div className="import-empty">{newRows.length ? 'ไม่พบวันที่ที่มีค่าเปลี่ยนแปลง' : 'ข้อมูลในไฟล์ตรงกับข้อมูลที่มีอยู่ทั้งหมด'}</div> : <div className="import-table-wrap"><table className="import-table"><thead><tr><th>Update</th><th>Date</th><th>Metric</th><th>Existing</th><th>CSV</th></tr></thead><tbody>{duplicates.flatMap(r => DB_FIELDS.filter(k => Number(r[k]) !== Number(existing[r.date][k])).map(k => <tr key={`${r.date}-${k}`}><td>{k === DB_FIELDS[0] && <input aria-label={`Update ${r.date}`} type="checkbox" checked={selectedUpdates.includes(r.date)} onChange={() => toggleUpdate(r.date)} />}</td><td>{r.date}</td><td>{k.replace('_', ' ')}</td><td>{fmt(existing[r.date][k])}</td><td className="import-new-value">{fmt(r[k])}</td></tr>))}</tbody></table></div>}
        <div className="import-actions"><span>{selectedUpdates.length} changed dates selected for overwrite</span><button className="primary" onClick={importData} disabled={importing || loading || (!newRows.length && !selectedUpdates.length)}><RefreshCw size={15} />{importing ? 'Importing...' : `Import ${newRows.length + selectedUpdates.length} dates`}</button></div>
      </section>

      <section className="card import-security">
        <div><span className="eyebrow">SECURE IMPORT</span><h3>Import authorization</h3><p>ใส่ Import Secret ที่ตั้งไว้ใน Supabase Edge Function ข้อมูลลับนี้จะไม่ถูกบันทึกลงฐานข้อมูล</p></div>
        <input type="password" value={token} onChange={e => setToken(e.target.value)} placeholder="Enter Import Secret" autoComplete="off" />
      </section>
     
      {done && (
        <section className="card import-result">
          <CheckCircle2 size={18} />
          <div>
            <b>Import complete</b>
            <p>
              เพิ่มใหม่ {fmt(done.summary?.inserted)}
              · เขียนทับ {fmt(done.summary?.updated)}
              · ข้อมูลเดิม {fmt(done.summary?.unchanged)}
              · รอตรวจสอบ {fmt(done.summary?.conflicts)}
            </p>
          </div>
        </section>
      )}
    </>}
  </div>
}
