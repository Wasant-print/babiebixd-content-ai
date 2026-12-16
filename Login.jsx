import React, { useState } from 'react'
import { supabase } from '../supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setError('เข้าสู่ระบบไม่สำเร็จ ตรวจอีเมลและรหัสผ่านอีกครั้ง')
    setBusy(false)
  }

  return (
    <main className="login">
      <form className="card login-card" onSubmit={submit}>
        <div className="brand"><div className="brand-mark">b.</div><div><b>babiebixd</b><span>CONTENT AI</span></div></div>
        <label>อีเมล<input className="field" type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>รหัสผ่าน<input className="field" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
        {error && <div className="import-alert error" role="alert">{error}</div>}
        <button className="primary" disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</button>
        <p className="muted-note">สร้างบัญชีได้ที่ Supabase Dashboard: Authentication, Users, Add user</p>
      </form>
    </main>
  )
}
