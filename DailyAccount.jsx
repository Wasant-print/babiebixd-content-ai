import React, { useEffect, useMemo, useState } from 'react'
import { Eye, Heart, RefreshCw, Share2 } from 'lucide-react'
import { supabase } from '../supabase'
import AccountAnalyticsImport from '../AccountAnalyticsImport.jsx'

export default function DailyAccountAnalytics() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState('all')

  const loadData = async () => {
    setLoading(true)
    setError('')

    try {
      const { data, error } = await supabase
        .from('daily_account_analytics')
        .select('*')
        .order('date', { ascending: false })
        .limit(1000)

      if (error) throw error
      setRows((data || []).reverse())
    } catch (err) {
      console.error('Load daily account analytics error:', err)
      setError(err.message || 'โหลดข้อมูลรายวันไม่สำเร็จ')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredRows = useMemo(() => {
    if (period === 'all') return rows

    const days = Number(period)
    return rows.slice(-days)
  }, [rows, period])

  const totals = useMemo(() => {
    const sum = key =>
      filteredRows.reduce(
        (total, row) => total + Number(row[key] || 0),
        0
      )

    const views = sum('video_views')
    const profileViews = sum('profile_views')
    const likes = sum('likes')
    const comments = sum('comments')
    const shares = sum('shares')

    return {
      views,
      profileViews,
      likes,
      comments,
      shares,
      interactions: likes + comments + shares,
      engagement: views
        ? ((likes + comments + shares) / views) * 100
        : 0,
      profileRate: views
        ? (profileViews / views) * 100
        : 0
    }
  }, [filteredRows])

  const fmt = value => Number(value || 0).toLocaleString('en-US')

  const dateLabel = value =>
    new Date(value + 'T00:00:00').toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short'
    })

  const chartPoints = useMemo(() => {
    if (!filteredRows.length) return ''

    const max = Math.max(
      ...filteredRows.map(row => Number(row.video_views || 0)),
      1
    )

    return filteredRows.map((row, index) => {
      const x = filteredRows.length === 1
        ? 350
        : (index / (filteredRows.length - 1)) * 700

      const y = 150 - (Number(row.video_views || 0) / max) * 125

      return `${x},${y}`
    }).join(' ')
  }, [filteredRows])

  const bestDay = useMemo(() => {
    if (!filteredRows.length) return null

    return [...filteredRows].sort(
      (a, b) => Number(b.video_views) - Number(a.video_views)
    )[0]
  }, [filteredRows])

  return (
    <section className="daily-account-section">
      <AccountAnalyticsImport onImported={loadData} />

      <div className="section-head">
        <div>
          <span className="eyebrow">ACCOUNT LEVEL PERFORMANCE</span>
          <h2>Daily Account Analytics</h2>
          <p>ภาพรวมผลลัพธ์ของบัญชี TikTok ในแต่ละวัน</p>
        </div>

        <button
          className="ghost"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={14} />
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="analytics-alert error">{error}</div>
      )}

      <div className="analytics-period" style={{ margin: '16px 0' }}>
        {[
          ['7', '7 days'],
          ['30', '30 days'],
          ['60', '60 days'],
          ['all', 'All data']
        ].map(([value, label]) => (
          <button
            key={value}
            className={period === value ? 'active' : ''}
            onClick={() => setPeriod(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card analytics-empty">
          Loading daily account data...
        </div>
      ) : rows.length === 0 ? (
        <div className="card analytics-empty">
          <h2>No daily account data</h2>
          <p>ยังไม่มีข้อมูลรายวันใน Supabase</p>
        </div>
      ) : (
        <>
          <div className="analytics-metrics">
            <div className="card analytics-metric">
              <span><Eye size={15} /> Video views</span>
              <strong>{fmt(totals.views)}</strong>
              <small>ยอดดูรวมในช่วงเวลาที่เลือก</small>
            </div>

            <div className="card analytics-metric">
              <span><Eye size={15} /> Profile views</span>
              <strong>{fmt(totals.profileViews)}</strong>
              <small>ยอดเข้าชมโปรไฟล์</small>
            </div>

            <div className="card analytics-metric">
              <span><Heart size={15} /> Likes</span>
              <strong>{fmt(totals.likes)}</strong>
              <small>ยอดไลก์รวม</small>
            </div>

            <div className="card analytics-metric">
              <span><Share2 size={15} /> Shares</span>
              <strong>{fmt(totals.shares)}</strong>
              <small>ยอดแชร์รวม</small>
            </div>
          </div>

          <div className="analytics-insights-grid" style={{ marginTop: 14 }}>
            <section className="card analytics-insight-card">
              <span className="eyebrow">ACCOUNT ENGAGEMENT</span>
              <h3>{totals.engagement.toFixed(2)}%</h3>
              <p>Likes + Comments + Shares ÷ Video Views</p>
            </section>

            <section className="card analytics-insight-card">
              <span className="eyebrow">PROFILE VISIT RATE</span>
              <h3>{totals.profileRate.toFixed(2)}%</h3>
              <p>Profile Views ÷ Video Views</p>
            </section>

            <section className="card analytics-insight-card">
              <span className="eyebrow">BEST DAY BY VIEWS</span>
              <h3>{bestDay ? fmt(bestDay.video_views) : '—'}</h3>
              <p>{bestDay ? dateLabel(bestDay.date) : 'No data'}</p>
            </section>
          </div>

          <section className="card analytics-table-card" style={{ marginTop: 14 }}>
            <div className="section-head">
              <div>
                <span className="eyebrow">DAILY TREND</span>
                <h2>Video views over time</h2>
              </div>
              <span className="tag">{filteredRows.length} days</span>
            </div>

            <div className="trend-wrap">
              <svg
                viewBox="0 0 700 180"
                preserveAspectRatio="none"
                style={{ width: '100%', height: 180, overflow: 'visible' }}
              >
                {[25, 65, 105, 150].map(y => (
                  <line
                    key={y}
                    x1="0"
                    y1={y}
                    x2="700"
                    y2={y}
                    stroke="currentColor"
                    opacity=".10"
                    strokeDasharray="4 5"
                  />
                ))}

                <polyline
                  points={chartPoints}
                  fill="none"
                  stroke="#7fb81f"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                color: 'var(--muted, #888)',
                fontSize: 11
              }}>
                <span>{filteredRows[0] ? dateLabel(filteredRows[0].date) : ''}</span>
                <span>{filteredRows[Math.floor(filteredRows.length / 2)] ? dateLabel(filteredRows[Math.floor(filteredRows.length / 2)].date) : ''}</span>
                <span>{filteredRows[filteredRows.length - 1] ? dateLabel(filteredRows[filteredRows.length - 1].date) : ''}</span>
              </div>
            </div>
          </section>

          <section className="card analytics-table-card" style={{ marginTop: 14 }}>
            <div className="section-head">
              <div>
                <span className="eyebrow">DAILY RECORDS</span>
                <h2>Account performance history</h2>
              </div>
            </div>

            <div className="table-scroll">
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                minWidth: 620,
                textAlign: 'left'
              }}>
                <thead>
                  <tr>
                    {['Date', 'Views', 'Profile', 'Likes', 'Comments', 'Shares'].map(label => (
                      <th key={label} style={{
                        padding: '12px 10px',
                        fontSize: 12,
                        color: 'var(--muted, #888)',
                        borderBottom: '1px solid var(--border, #eee)'
                      }}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...filteredRows].reverse().map(row => (
                    <tr key={row.date}>
                      <td style={{ padding: '12px 10px', borderBottom: '1px solid var(--border, #eee)' }}>
                        {dateLabel(row.date)}
                      </td>
                      {[row.video_views, row.profile_views, row.likes, row.comments, row.shares].map((value, index) => (
                        <td key={index} style={{
                          padding: '12px 10px',
                          borderBottom: '1px solid var(--border, #eee)',
                          fontVariantNumeric: 'tabular-nums'
                        }}>
                          {fmt(value)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </section>
  )
}
