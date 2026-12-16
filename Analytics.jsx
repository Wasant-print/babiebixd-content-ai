import React, { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, BarChart3, Download, Eye, Heart, Pencil, Play, Plus, RefreshCw, Save, Trash2, TrendingUp, X } from 'lucide-react'
import { supabase } from '../supabase'
import { today } from '../lib/data.js'
import DailyAccountAnalytics from './DailyAccount.jsx'

export default function Analytics() {
  const emptyForm = {
    title: '',
    video_url: '',
    published_at: today(),
    content_pillar: 'Travel',
    hook_type: 'Personal story',
    views: '',
    likes: '',
    comments: '',
    shares: '',
    saves: '',
    avg_watch_seconds: '',
    video_length_seconds: '',
    completion_rate: '',
    new_followers: ''
  }

  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [period, setPeriod] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const loadVideos = async () => {
    setLoading(true)
    setError('')

    try {
      const { data, error } = await supabase
        .from('video_analytics')
        .select('*')
        .order('published_at', { ascending: false })

      if (error) throw error
      setVideos(data || [])
    } catch (err) {
      console.error('Load analytics error:', err)
      setError(err.message || 'โหลดข้อมูล Analytics ไม่สำเร็จ')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadVideos()
  }, [])

  const filteredVideos = useMemo(() => {
    if (period === 'all') return videos

    const days = Number(period)
    const since = new Date()
    since.setDate(since.getDate() - days)

    return videos.filter(video =>
      video.published_at &&
      new Date(video.published_at + 'T00:00:00') >= since
    )
  }, [videos, period])

  const totals = useMemo(() => {
    const sum = key =>
      filteredVideos.reduce((total, item) => total + Number(item[key] || 0), 0)

    const views = sum('views')
    const interactions =
      sum('likes') + sum('comments') + sum('shares') + sum('saves')

    const watchEntries = filteredVideos.filter(
      v => Number(v.avg_watch_seconds) > 0 &&
        Number(v.video_length_seconds) > 0
    )

    const avgWatchRate = watchEntries.length
      ? watchEntries.reduce(
          (n, v) =>
            n + Number(v.avg_watch_seconds) / Number(v.video_length_seconds),
          0
        ) / watchEntries.length * 100
      : null

    const completionEntries = filteredVideos.filter(
      v => v.completion_rate !== null && v.completion_rate !== ''
    )

    const avgCompletion = completionEntries.length
      ? completionEntries.reduce(
          (n, v) => n + Number(v.completion_rate),
          0
        ) / completionEntries.length
      : null

    return {
      videos: filteredVideos.length,
      views,
      interactions,
      engagement: views ? interactions / views * 100 : 0,
      followers: sum('new_followers'),
      avgWatchRate,
      avgCompletion
    }
  }, [filteredVideos])

  const rankedVideos = useMemo(
    () => [...filteredVideos].sort(
      (a, b) => Number(b.views || 0) - Number(a.views || 0)
    ),
    [filteredVideos]
  )

  const bestVideo = rankedVideos[0]

  const interactionRate = video =>
    Number(video.views)
      ? (
          Number(video.likes || 0) +
          Number(video.comments || 0) +
          Number(video.shares || 0) +
          Number(video.saves || 0)
        ) / Number(video.views) * 100
      : 0

  const bestEngagement = useMemo(
    () => [...filteredVideos].sort(
      (a, b) => interactionRate(b) - interactionRate(a)
    )[0],
    [filteredVideos]
  )

  const updateField = (key, value) => {
    setForm(current => ({ ...current, [key]: value }))
  }

  const startCreate = () => {
    setEditingId(null)
    setForm({
      ...emptyForm,
      published_at: today()
    })
    setError('')
    setNotice('')
    setShowForm(true)
  }

  const startEdit = video => {
    setEditingId(video.id)
    setForm(
      Object.fromEntries(
        Object.keys(emptyForm).map(key => [
          key,
          video[key] ?? ''
        ])
      )
    )
    setError('')
    setNotice('')
    setShowForm(true)
  }

  const saveVideo = async event => {
    event.preventDefault()

    if (!form.title.trim() || !form.published_at) {
      setError('กรุณากรอกชื่อคลิปและวันที่เผยแพร่')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')

    const payload = {
      ...form,
      title: form.title.trim(),
      video_url: form.video_url.trim() || null
    }

    const countFields = [
      'views',
      'likes',
      'comments',
      'shares',
      'saves',
      'new_followers'
    ]

    countFields.forEach(key => {
      payload[key] = form[key] === '' ? 0 : Number(form[key])
    })

    const optionalFields = [
      'avg_watch_seconds',
      'video_length_seconds',
      'completion_rate'
    ]

    optionalFields.forEach(key => {
      payload[key] = form[key] === '' ? null : Number(form[key])
    })

    try {
      const request = editingId
        ? supabase
            .from('video_analytics')
            .update(payload)
            .eq('id', editingId)
            .select()
            .single()
        : supabase
            .from('video_analytics')
            .insert(payload)
            .select()
            .single()

      const { data, error } = await request

      if (error) throw error

      setVideos(current =>
        editingId
          ? current.map(item => item.id === editingId ? data : item)
          : [data, ...current]
      )

      setShowForm(false)
      setEditingId(null)
      setNotice(editingId ? 'อัปเดตข้อมูลคลิปแล้ว' : 'บันทึกข้อมูลคลิปแล้ว')
    } catch (err) {
      console.error('Save analytics error:', err)
      setError(err.message || 'บันทึกข้อมูลไม่สำเร็จ')
    } finally {
      setSaving(false)
    }
  }

  const deleteVideo = async video => {
    if (!window.confirm(`ลบข้อมูล Analytics ของคลิป “${video.title}” ใช่ไหม?`)) {
      return
    }

    setError('')

    try {
      const { error } = await supabase
        .from('video_analytics')
        .delete()
        .eq('id', video.id)

      if (error) throw error

      setVideos(current => current.filter(item => item.id !== video.id))
      setNotice('ลบข้อมูลคลิปแล้ว')
    } catch (err) {
      setError(err.message || 'ลบข้อมูลไม่สำเร็จ')
    }
  }

  const exportCsv = () => {
    const columns = [
      'title', 'published_at', 'content_pillar', 'hook_type',
      'views', 'likes', 'comments', 'shares', 'saves',
      'avg_watch_seconds', 'video_length_seconds',
      'completion_rate', 'new_followers', 'video_url'
    ]

    const escape = value =>
      `"${String(value ?? '').replace(/"/g, '""')}"`

    const csv = [
      columns.join(','),
      ...filteredVideos.map(video =>
        columns.map(key => escape(video[key])).join(',')
      )
    ].join('\n')

    const blob = new Blob(['\ufeff' + csv], {
      type: 'text/csv;charset=utf-8;'
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'babiebixd-tiktok-analytics.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const fmt = value => Number(value || 0).toLocaleString('en-US')
  const pct = value => `${Number(value || 0).toFixed(1)}%`

  useEffect(() => {
    if (showForm) document.querySelector('.analytics-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [showForm, editingId])

  return (
    <section className="analytics-page">
      <div className="page-head compact analytics-head">
        <div>
          <div className="eyebrow">TIKTOK PERFORMANCE</div>
          <h1>Analytics<span className="accent">.</span></h1>
          <p>บันทึกผลคลิปจริง แล้วใช้ข้อมูลมาหาว่าคอนเทนต์แบบไหนควรทำต่อ</p>
        </div>

        <div className="analytics-head-actions">
          <button
            className="ghost"
            onClick={exportCsv}
            disabled={!filteredVideos.length}
          >
            <Download size={14} /> Export CSV
          </button>

          <button className="primary" onClick={startCreate}>
            <Plus size={16} /> Add video
          </button>
        </div>
      </div>

           <div className="analytics-note">
        <span className="analytics-note-dot" />
        ข้อมูลกรอกด้วยตัวเองจาก TikTok Analytics · ไม่มีการดึงหรือคาดเดาตัวเลขอัตโนมัติ
      </div>

      {/* DAILY ACCOUNT ANALYTICS */}
      <DailyAccountAnalytics />

      {error && <div className="analytics-alert error">{error}</div>}
      {notice && <div className="analytics-alert success">{notice}</div>}

      {showForm && (
        <form className="card analytics-form" onSubmit={saveVideo}>
          <div className="section-head">
            <div>
              <span className="eyebrow">VIDEO DATA</span>
              <h2>{editingId ? 'Edit video performance' : 'Add video performance'}</h2>
            </div>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowForm(false)}
            >
              <X size={18} />
            </button>
          </div>

          <div className="analytics-form-grid">
            <label className="analytics-field wide">
              <span>Video title *</span>
              <input
                required
                value={form.title}
                onChange={e => updateField('title', e.target.value)}
                placeholder="เช่น วิ่งที่ญี่ปุ่นทำให้เห็นอะไรบ้าง"
              />
            </label>

            <label className="analytics-field">
              <span>Published date *</span>
              <input
                required
                type="date"
                value={form.published_at}
                onChange={e => updateField('published_at', e.target.value)}
              />
            </label>

            <label className="analytics-field">
              <span>Video URL (optional)</span>
              <input
                type="url"
                value={form.video_url}
                onChange={e => updateField('video_url', e.target.value)}
                placeholder="https://www.tiktok.com/..."
              />
            </label>

            <label className="analytics-field">
              <span>Content pillar</span>
              <select
                value={form.content_pillar}
                onChange={e => updateField('content_pillar', e.target.value)}
              >
                {['Travel', 'Running', 'Food', 'Work & Travel', 'Lifestyle', 'Personal story', 'Other'].map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>

            <label className="analytics-field">
              <span>Hook type</span>
              <select
                value={form.hook_type}
                onChange={e => updateField('hook_type', e.target.value)}
              >
                {['Personal story', 'Question', 'Problem / solution', 'Opinion', 'Curiosity', 'How-to', 'Other'].map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="analytics-form-divider">
            <span>CORE PERFORMANCE</span>
            <small>ตัวเลขจากหน้า Video analytics ของ TikTok</small>
          </div>

          <div className="analytics-form-grid metrics-input-grid">
            {[
              ['views', 'Views'],
              ['likes', 'Likes'],
              ['comments', 'Comments'],
              ['shares', 'Shares'],
              ['saves', 'Saves'],
              ['new_followers', 'New followers']
            ].map(([key, label]) => (
              <label className="analytics-field" key={key}>
                <span>{label}</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form[key]}
                  onChange={e => updateField(key, e.target.value)}
                  placeholder="0"
                />
              </label>
            ))}
          </div>

          <div className="analytics-form-divider">
            <span>WATCH BEHAVIOUR</span>
            <small>กรอกเท่าที่ TikTok แสดงให้เห็น</small>
          </div>

          <div className="analytics-form-grid">
            <label className="analytics-field">
              <span>Average watch time (seconds)</span>
              <input
                type="number"
                min="0"
                step="0.1"
                value={form.avg_watch_seconds}
                onChange={e => updateField('avg_watch_seconds', e.target.value)}
                placeholder="เช่น 12.5"
              />
            </label>

            <label className="analytics-field">
              <span>Video length (seconds)</span>
              <input
                type="number"
                min="0"
                step="0.1"
                value={form.video_length_seconds}
                onChange={e => updateField('video_length_seconds', e.target.value)}
                placeholder="เช่น 48"
              />
            </label>

            <label className="analytics-field">
              <span>Watched full video (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.completion_rate}
                onChange={e => updateField('completion_rate', e.target.value)}
                placeholder="เช่น 18.4"
              />
            </label>
          </div>

          <div className="analytics-form-actions">
            <button
              type="button"
              className="ghost"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>

            <button type="submit" className="primary" disabled={saving}>
              <Save size={14} />
              {saving ? 'Saving...' : 'Save video data'}
            </button>
          </div>
        </form>
      )}

      <div className="analytics-toolbar">
        <div>
          <span className="eyebrow">PERFORMANCE OVERVIEW</span>
          <p>{filteredVideos.length} videos in selected period</p>
        </div>

        <div className="analytics-period">
          {[
            ['all', 'All time'],
            ['90', '90 days'],
            ['30', '30 days'],
            ['7', '7 days']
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
      </div>

      {loading ? (
        <div className="card analytics-empty">
          Loading TikTok performance data...
        </div>
      ) : (
        <>
          <div className="analytics-metrics">
            <div className="card analytics-metric">
              <span><Eye size={15} /> Total views</span>
              <strong>{fmt(totals.views)}</strong>
              <small>ยอดวิวรวมของคลิปที่บันทึก</small>
            </div>

            <div className="card analytics-metric">
              <span><Heart size={15} /> Engagement rate</span>
              <strong>{pct(totals.engagement)}</strong>
              <small>Likes + comments + shares + saves ÷ views</small>
            </div>

            <div className="card analytics-metric">
              <span><TrendingUp size={15} /> New followers</span>
              <strong>{fmt(totals.followers)}</strong>
              <small>ผู้ติดตามที่คลิปเหล่านี้สร้างได้</small>
            </div>

            <div className="card analytics-metric">
              <span><Play size={15} /> Avg. watch / length</span>
              <strong>{totals.avgWatchRate === null ? '—' : pct(totals.avgWatchRate)}</strong>
              <small>
                {totals.avgCompletion === null
                  ? 'ยังไม่มีข้อมูลดูจบคลิป'
                  : `Avg. watched full video ${pct(totals.avgCompletion)}`}
              </small>
            </div>
          </div>

          {filteredVideos.length === 0 ? (
            <div className="card analytics-empty">
              <div className="placeholder-icon"><BarChart3 /></div>
              <h2>ยังไม่มีข้อมูลผลงานคลิป</h2>
              <p>เพิ่มคลิปแรกเพื่อเริ่มดูว่า Hook และ Content pillar แบบไหนทำงานได้ดี</p>
              <button className="primary" onClick={startCreate}>
                <Plus size={15} /> Add first video
              </button>
            </div>
          ) : (
            <>
              <div className="analytics-insights-grid">
                <section className="card analytics-insight-card">
                  <span className="eyebrow">TOP BY VIEWS</span>
                  {bestVideo && (
                    <>
                      <h3>{bestVideo.title}</h3>
                      <strong>{fmt(bestVideo.views)} views</strong>
                      <p>{bestVideo.content_pillar || 'ไม่ระบุหมวด'} · Hook: {bestVideo.hook_type || 'ไม่ระบุ'}</p>
                      <small>คลิปที่มียอดเข้าชมสูงสุดในช่วงเวลาที่เลือก</small>
                    </>
                  )}
                </section>

                <section className="card analytics-insight-card">
                  <span className="eyebrow">TOP ENGAGEMENT RATE</span>
                  {bestEngagement && (
                    <>
                      <h3>{bestEngagement.title}</h3>
                      <strong>{pct(interactionRate(bestEngagement))}</strong>
                      <p>
                        {fmt(bestEngagement.views)} views · {fmt(
                          Number(bestEngagement.likes || 0) +
                          Number(bestEngagement.comments || 0) +
                          Number(bestEngagement.shares || 0) +
                          Number(bestEngagement.saves || 0)
                        )} interactions
                      </p>
                      <small>อัตราการมีส่วนร่วมสูงสุด ไม่จำเป็นต้องเป็นคลิปที่วิวสูงสุด</small>
                    </>
                  )}
                </section>
              </div>

              <section className="card analytics-table-card">
                <div className="section-head">
                  <div>
                    <span className="eyebrow">VIDEO LIBRARY</span>
                    <h2>Video performance</h2>
                  </div>

                  <button className="ghost" onClick={loadVideos} disabled={loading}>
                    <RefreshCw size={14} /> Refresh
                  </button>
                </div>

                <div className="analytics-video-list">
                  {rankedVideos.map(video => (
                    <article className="analytics-video-row" key={video.id}>
                      <div className="analytics-video-main">
                        <span className="analytics-video-date">
                          {video.published_at
                            ? new Date(video.published_at + 'T00:00:00').toLocaleDateString('th-TH', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              })
                            : 'No date'} · {video.content_pillar || 'Other'}
                        </span>

                        <h3>
                          {video.video_url ? (
                            <a href={video.video_url} target="_blank" rel="noreferrer">
                              {video.title} <ArrowUpRight size={12} />
                            </a>
                          ) : video.title}
                        </h3>

                        <small>Hook: {video.hook_type || '—'}</small>
                      </div>

                      <div className="analytics-video-stat">
                        <span>Views</span>
                        <b>{fmt(video.views)}</b>
                      </div>

                      <div className="analytics-video-stat">
                        <span>Engagement</span>
                        <b>{pct(interactionRate(video))}</b>
                      </div>

                      <div className="analytics-video-stat">
                        <span>Likes / Comments</span>
                        <b>{fmt(video.likes)} / {fmt(video.comments)}</b>
                      </div>

                      <div className="analytics-video-actions">
                        <button className="ghost" onClick={() => startEdit(video)}>
                          <Pencil size={13} /> Edit
                        </button>

                        <button
                          className="icon-btn"
                          title="Delete"
                          onClick={() => deleteVideo(video)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="card analytics-analysis-card">
                <span className="eyebrow">WHAT THE DATA SAYS</span>
                <h2>Quick read</h2>

                <div className="analytics-analysis-list">
                  {totals.videos < 3 ? (
                    <p>
                      ตอนนี้มีข้อมูล {totals.videos} คลิป
                      ควรเก็บข้อมูลเพิ่มอย่างน้อย 3–5 คลิปก่อนสรุปแนวโน้มของช่อง
                    </p>
                  ) : (
                    <>
                      <p>
                        <b>ยอดวิว:</b> คลิปที่มียอดวิวสูงสุดคือ “{bestVideo?.title}”
                        ที่ {fmt(bestVideo?.views)} views
                      </p>

                      <p>
                        <b>Engagement:</b> คลิปที่มีอัตราการมีส่วนร่วมสูงสุดคือ
                        “{bestEngagement?.title}” ที่ {pct(interactionRate(bestEngagement || {}))}
                      </p>

                      <p>
                        <b>ข้อควรระวัง:</b> ตัวเลขเหล่านี้เป็นการเปรียบเทียบคลิปที่บันทึกไว้เท่านั้น
                        ยังไม่ใช่ข้อสรุปเชิงสถิติว่า Content pillar หรือ Hook แบบใดชนะเสมอไป
                      </p>
                    </>
                  )}
                </div>
              </section>
            </>
          )}
        </>
      )}
    </section>
  )
}
