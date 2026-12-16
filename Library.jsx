import React, { useEffect, useMemo, useState } from 'react'
import { BookOpen, ChevronRight, Pencil, Play, Save, Trash2, X, Copy } from 'lucide-react'
import { supabase } from '../supabase'
import { ScriptPart, Teleprompter } from '../lib/ui.jsx'
import { SCRIPT_STATUS } from '../lib/data.js'

export default function ContentLibrary({ openId }) {
  const [scripts, setScripts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedScript, setSelectedScript] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [editData, setEditData] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [actionError, setActionError] = useState('')
  const [reading, setReading] = useState(false)
  const [copied, setCopied] = useState(false)

  const loadScripts = async () => {
    setLoading(true)
    setError('')

    try {
      const { data, error } = await supabase
        .from('scripts')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      setScripts(data || [])
      if (openId) setSelectedScript((data || []).find(item => item.id === openId) || null)

      if (selectedScript) {
        const refreshed = (data || []).find(item => item.id === selectedScript.id)
        if (refreshed) setSelectedScript(refreshed)
      }
    } catch (err) {
      console.error('Load scripts error:', err)
      setError(err.message || 'โหลดรายการสคริปต์ไม่สำเร็จ')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadScripts()
  }, [openId])

  const filteredScripts = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()
    if (!keyword) return scripts

    return scripts.filter(item =>
      [item.idea, item.topic, item.status]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(keyword))
    )
  }, [scripts, searchTerm])

  const formatDate = value => {
    if (!value) return 'ไม่ระบุวันที่'
    return new Date(value).toLocaleString('th-TH', {
      dateStyle: 'medium',
      timeStyle: 'short'
    })
  }

  const setStatus = async status => {
    setActionError('')
    const { data, error } = await supabase.from('scripts')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', selectedScript.id).select().single()
    if (error) return setActionError(error.message)
    setSelectedScript(data)
    setScripts(current => current.map(item => item.id === data.id ? data : item))
  }

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText([selectedScript.opening_hook, selectedScript.middle, selectedScript.ending].filter(Boolean).join('\n\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setActionError('คัดลอกไม่สำเร็จ ให้เลือกข้อความแล้วคัดลอกเอง')
    }
  }

  const startEditing = () => {
    setEditData({
      idea: selectedScript.idea || '',
      topic: selectedScript.topic || '',
      opening_hook: selectedScript.opening_hook || '',
      middle: selectedScript.middle || '',
      ending: selectedScript.ending || ''
    })
    setActionError('')
    setEditMode(true)
  }

  const cancelEditing = () => {
    setEditMode(false)
    setEditData(null)
    setActionError('')
  }

  const saveChanges = async () => {
    if (!selectedScript || !editData || savingEdit) return
    if (!editData.idea.trim()) {
      setActionError('กรุณาใส่ไอเดียหรือชื่อสคริปต์ก่อนบันทึก')
      return
    }

    setSavingEdit(true)
    setActionError('')

    try {
      const updates = {
        idea: editData.idea.trim(),
        topic: editData.topic.trim() || null,
        opening_hook: editData.opening_hook,
        middle: editData.middle,
        ending: editData.ending,
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('scripts')
        .update(updates)
        .eq('id', selectedScript.id)
        .select()
        .single()

      if (error) throw error

      setSelectedScript(data)
      setScripts(current => current.map(item => item.id === data.id ? data : item))
      setEditMode(false)
      setEditData(null)
    } catch (err) {
      console.error('Update script error:', err)
      setActionError(err.message || 'บันทึกการแก้ไขไม่สำเร็จ')
    } finally {
      setSavingEdit(false)
    }
  }

  const deleteScript = async () => {
    if (!selectedScript || deleting) return
    const confirmed = window.confirm('ต้องการลบสคริปต์นี้ใช่ไหม? การลบไม่สามารถย้อนกลับได้')
    if (!confirmed) return

    setDeleting(true)
    setActionError('')

    try {
      const { error } = await supabase
        .from('scripts')
        .delete()
        .eq('id', selectedScript.id)

      if (error) throw error

      setScripts(current => current.filter(item => item.id !== selectedScript.id))
      setSelectedScript(null)
      setEditMode(false)
      setEditData(null)
    } catch (err) {
      console.error('Delete script error:', err)
      setActionError(err.message || 'ลบสคริปต์ไม่สำเร็จ')
    } finally {
      setDeleting(false)
    }
  }

  if (selectedScript) {
    return (
      <section className="library-page">
        <div className="page-head compact">
          <div>
            <div className="eyebrow">CONTENT LIBRARY / SCRIPT</div>
            <h1>Script details<span className="accent">.</span></h1>
            <p>{selectedScript.idea}</p>
          </div>
          <button className="ghost" onClick={() => {
            setSelectedScript(null)
            setEditMode(false)
            setEditData(null)
            setActionError('')
          }}>
            <ChevronRight size={15} style={{ transform: 'rotate(180deg)' }} />
            Back to library
          </button>
        </div>

        <div className="script-toolbar">
          <div>
            <span className="eyebrow">SAVED SCRIPT</span>
            <h2>{selectedScript.topic || selectedScript.idea}</h2>
            <p>{formatDate(selectedScript.created_at)}</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!editMode ? (
              <>
                <button className="ghost" onClick={startEditing}>
                  <Pencil size={15} /> Edit
                </button>
                <button className="ghost" onClick={deleteScript} disabled={deleting} style={{ color: '#d14343' }}>
                  <Trash2 size={15} /> {deleting ? 'Deleting...' : 'Delete'}
                </button>
                <button className="ghost" onClick={copyScript}><Copy size={15} /> {copied ? 'Copied' : 'Copy'}</button>
                <button className="ghost" onClick={() => setReading(true)}><Play size={15} /> Read</button>
                <select className="status-select" aria-label="สถานะ" value={selectedScript.status || 'draft'} onChange={e => setStatus(e.target.value)}>
                  {Object.entries(SCRIPT_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </>
            ) : (
              <>
                <button className="ghost" onClick={cancelEditing} disabled={savingEdit}>
                  <X size={15} /> Cancel
                </button>
                <button className="primary small" onClick={saveChanges} disabled={savingEdit}>
                  <Save size={15} /> {savingEdit ? 'Saving...' : 'Save changes'}
                </button>
              </>
            )}
          </div>
        </div>

        {reading && <Teleprompter script={selectedScript} onClose={() => setReading(false)} />}

        {actionError && (
          <div className="card" style={{ marginTop: 14, padding: 14, color: '#d14343' }}>
            {actionError}
          </div>
        )}

        {editMode && editData ? (
          <div className="script-paper card" style={{ display: 'grid', gap: 18 }}>
            <label style={{ display: 'grid', gap: 8 }}>
              <span className="eyebrow">IDEA / TITLE</span>
              <input
                value={editData.idea}
                onChange={event => setEditData(current => ({ ...current, idea: event.target.value }))}
                style={{ width: '100%', padding: 12, border: '1px solid var(--border, #e8e8e8)', borderRadius: 10, font: 'inherit', boxSizing: 'border-box' }}
              />
            </label>
            <label style={{ display: 'grid', gap: 8 }}>
              <span className="eyebrow">TOPIC</span>
              <input
                value={editData.topic}
                onChange={event => setEditData(current => ({ ...current, topic: event.target.value }))}
                style={{ width: '100%', padding: 12, border: '1px solid var(--border, #e8e8e8)', borderRadius: 10, font: 'inherit', boxSizing: 'border-box' }}
              />
            </label>
            {[
              ['opening_hook', 'OPENING HOOK'],
              ['middle', 'MIDDLE'],
              ['ending', 'ENDING']
            ].map(([field, label]) => (
              <label key={field} style={{ display: 'grid', gap: 8 }}>
                <span className="eyebrow">{label}</span>
                <textarea
                  rows={field === 'middle' ? 7 : 3}
                  value={editData[field]}
                  onChange={event => setEditData(current => ({ ...current, [field]: event.target.value }))}
                  style={{ width: '100%', padding: 12, border: '1px solid var(--border, #e8e8e8)', borderRadius: 10, font: 'inherit', resize: 'vertical', boxSizing: 'border-box' }}
                />
              </label>
            ))}
          </div>
        ) : (
          <div className="script-paper card">
            <ScriptPart time="Hook" title="OPENING HOOK">
              {selectedScript.opening_hook || 'ไม่มีข้อมูล'}
            </ScriptPart>
            <ScriptPart time="Story" title="MIDDLE">
              {selectedScript.middle || 'ไม่มีข้อมูล'}
            </ScriptPart>
            <ScriptPart time="Close" title="ENDING">
              {selectedScript.ending || 'ไม่มีข้อมูล'}
            </ScriptPart>
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="library-page">
      <div className="page-head compact">
        <div>
          <div className="eyebrow">YOUR WORKSPACE</div>
          <h1>Content Library<span className="accent">.</span></h1>
          <p>รวมสคริปต์ที่คุณบันทึกไว้จาก Script Studio</p>
        </div>
        <button className="ghost" onClick={loadScripts} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <section className="card idea-input">
        <div className="input-head">
          <div>
            <span className="eyebrow">SAVED SCRIPTS</span>
            <h2>{scripts.length} scripts</h2>
          </div>
        </div>
        <input
          className="library-search"
          style={{ width: '100%', marginTop: 16, padding: '13px 15px', border: '1px solid var(--border, #e8e8e8)', borderRadius: 12, background: 'var(--surface, #fff)', color: 'inherit', font: 'inherit', boxSizing: 'border-box' }}
          type="search"
          value={searchTerm}
          onChange={event => setSearchTerm(event.target.value)}
          placeholder="ค้นหาจากไอเดียหรือหัวข้อ..."
        />
      </section>

      {error && (
        <div className="card" style={{ marginTop: 16, color: '#d14343' }}>
          {error}
          <button className="text-btn" onClick={loadScripts}>ลองอีกครั้ง</button>
        </div>
      )}

      {loading ? (
        <div className="card" style={{ marginTop: 16, padding: 24 }}>
          กำลังโหลดสคริปต์...
        </div>
      ) : filteredScripts.length === 0 ? (
        <div className="placeholder">
          <div className="placeholder-icon"><BookOpen /></div>
          <span className="eyebrow">NO SCRIPTS FOUND</span>
          <h2>{scripts.length === 0 ? 'ยังไม่มีสคริปต์ที่บันทึกไว้' : 'ไม่พบสคริปต์ที่ค้นหา'}</h2>
          <p>{scripts.length === 0
            ? 'กลับไปที่ Script Studio แล้วกด Save เพื่อเก็บสคริปต์ไว้ที่นี่'
            : 'ลองค้นหาด้วยคำอื่นดูครับ'}</p>
        </div>
      ) : (
        <div className="library-list" style={{ display: 'grid', gap: 12, marginTop: 16 }}>
          {filteredScripts.map(item => (
            <article className="card library-item" key={item.id} style={{ padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
              <div className="library-item-main" style={{ minWidth: 0, flex: '1 1 260px' }}>
                <span className="eyebrow">{item.topic || 'SCRIPT DRAFT'}</span>
                <h2>{item.idea || 'Untitled idea'}</h2>
                <p>{formatDate(item.created_at)}</p>
              </div>
              <div className="library-item-actions" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="tag">{item.status || 'draft'}</span>
                <button className="primary small" onClick={() => setSelectedScript(item)}>
                  <BookOpen size={15} />
                  Open
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
