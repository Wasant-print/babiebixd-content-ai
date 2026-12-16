import React, { useEffect, useState } from 'react'
import { X } from 'lucide-react'

export function ScriptPart({ time, title, children }) {
  return (
    <div className="script-part">
      <div className="script-time">{time}</div>
      <div><span className="eyebrow">{title}</span><p>{children}</p></div>
    </div>
  )
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="page-head compact">
      <div><h1>{title}<span className="accent">.</span></h1><p>{sub}</p></div>
      {children}
    </div>
  )
}

export const ErrorNote = ({ children }) => children ? <div className="import-alert error" role="alert">{children}</div> : null

export function Teleprompter({ script, onClose }) {
  const [size, setSize] = useState(28)
  useEffect(() => {
    const key = e => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <div className="prompter" role="dialog" aria-modal="true" aria-label="อ่านสคริปต์">
      <div className="prompter-bar">
        <label>ขนาดตัวอักษร <input type="range" min="20" max="56" value={size} onChange={e => setSize(Number(e.target.value))} /></label>
        <button className="icon-btn" onClick={onClose} aria-label="ปิด"><X size={20} /></button>
      </div>
      <div className="prompter-text" style={{ fontSize: size }}>
        {[script.opening_hook, script.middle, script.ending].map((t, i) => <p key={i}>{t}</p>)}
      </div>
    </div>
  )
}
