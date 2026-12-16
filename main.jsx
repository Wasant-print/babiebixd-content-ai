import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { motion, AnimatePresence } from 'framer-motion'
import { LayoutDashboard, PenLine, Lightbulb, BarChart3, Brain, BookOpen, Film, Settings as Cog, Search as Glass, Bell, ChevronRight, Menu, X } from 'lucide-react'
import { supabase } from './supabase'
import { DEFAULT_SETTINGS, today } from './lib/data.js'
import Search from './Search.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import ScriptStudio from './pages/ScriptStudio.jsx'
import Ideas from './pages/Ideas.jsx'
import Analytics from './pages/Analytics.jsx'
import Strategy from './pages/Strategy.jsx'
import Stories from './pages/Stories.jsx'
import Library from './pages/Library.jsx'
import Settings from './pages/Settings.jsx'
import './styles.css'

const nav = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['script', 'Script Studio', PenLine],
  ['ideas', 'Content Ideas', Lightbulb],
  ['analytics', 'Analytics', BarChart3],
  ['strategy', 'Strategy', Brain],
  ['stories', 'Story Bank', BookOpen],
  ['library', 'Content Library', Film]
]
const PAGES = [...nav.map(n => n[0]), 'settings']
const readHash = () => PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard'

function Workspace({ email }) {
  const [page, setPage] = useState(readHash)
  const [mobile, setMobile] = useState(false)
  const [searching, setSearching] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [ready, setReady] = useState(false)
  const [owner, setOwner] = useState(true)
  const [due, setDue] = useState(0)
  const [idea, setIdea] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [analyzed, setAnalyzed] = useState(false)
  const [selected, setSelected] = useState(null)
  const [script, setScript] = useState(false)
  const [scriptData, setScriptData] = useState(null)

  const go = p => { setOpenId(null); setPage(p); location.hash = p; setMobile(false) }
  const useIdea = text => {
    setIdea(text.slice(0, 500)); setAnalysis(null); setAnalyzed(false); setSelected(null); setScript(false); setScriptData(null)
    go('script')
  }

  useEffect(() => {
    const onHash = () => setPage(readHash())
    const onKey = e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true) }
      if (e.key === 'Escape') setSearching(false)
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('keydown', onKey)
    supabase.rpc('is_owner').then(({ data }) => setOwner(data === true))
    supabase.from('channel_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => { if (data) setSettings(data); setReady(true) })
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('keydown', onKey) }
  }, [])

  useEffect(() => {
    supabase.from('content_ideas').select('id', { count: 'exact', head: true })
      .lte('planned_date', today()).neq('status', 'published').then(({ count }) => setDue(count || 0))
  }, [page])

  const shared = { go, settings, useIdea }
  const views = {
    dashboard: <Dashboard {...shared} />,
    script: <ScriptStudio {...{ idea, setIdea, analysis, setAnalysis, analyzed, setAnalyzed, selected, setSelected, script, setScript, scriptData, setScriptData, settings }} />,
    ideas: <Ideas {...shared} />,
    analytics: <Analytics />,
    strategy: <Strategy {...shared} />,
    stories: <Stories {...shared} />,
    library: <Library openId={openId} />,
    settings: ready ? <Settings settings={settings} setSettings={setSettings} email={email} /> : <p className="muted-note">กำลังโหลด...</p>
  }

  return (
    <div className="app">
      <aside className={'sidebar ' + (mobile ? 'open' : '')}>
        <div className="brand">
          <div className="brand-mark">b.</div>
          <div><b>babiebixd</b><span>CONTENT AI</span></div>
          <button className="icon-btn mobile-close" aria-label="ปิดเมนู" onClick={() => setMobile(false)}><X size={18} /></button>
        </div>
        <nav>
          {nav.map(([id, label, Icon]) => (
            <button key={id} className={'nav-item ' + (page === id ? 'active' : '')} onClick={() => go(id)}><Icon size={18} /><span>{label}</span></button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className={'nav-item ' + (page === 'settings' ? 'active' : '')} onClick={() => go('settings')}><Cog size={18} /><span>Settings</span></button>
          <button className="profile" onClick={() => go('settings')}>
            <div className="avatar">{settings.display_name.slice(0, 1).toUpperCase()}</div>
            <div><b>{settings.display_name}</b><span>Creator</span></div>
            <ChevronRight size={15} />
          </button>
        </div>
      </aside>
      {mobile && <div className="overlay" onClick={() => setMobile(false)} />}

      <main className="main">
        <header className="topbar">
          <button className="icon-btn mobile-menu" aria-label="เปิดเมนู" onClick={() => setMobile(true)}><Menu size={20} /></button>
          <div className="crumb">babiebixd <span>/</span> {nav.find(x => x[0] === page)?.[1] || 'Settings'}</div>
          <div className="top-actions">
            <button className="search" onClick={() => setSearching(true)}><Glass size={17} /><span>Search</span><kbd>⌘ K</kbd></button>
            <button className="icon-btn bell" aria-label={`ไอเดียถึงกำหนด ${due} รายการ`} title={`ไอเดียถึงกำหนด ${due} รายการ`} onClick={() => go('ideas')}>
              <Bell size={17} />{due > 0 && <em>{due}</em>}
            </button>
          </div>
        </header>
        <AnimatePresence mode="wait">
          <motion.div key={page} className="page" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {!owner && <div className="import-alert warning">บัญชีนี้ยังไม่ได้ลงทะเบียนเป็นเจ้าของ หน้า Ideas, Story Bank และ Settings จะยังใช้ไม่ได้ ให้รัน supabase/lock.sql ก่อน</div>}
            {views[page]}
          </motion.div>
        </AnimatePresence>
      </main>

      {searching && <Search onClose={() => setSearching(false)} open={(p, id) => { setSearching(false); go(p); if (p === 'library') setOpenId(id) }} />}
    </div>
  )
}

function App() {
  const [session, setSession] = useState(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return null
  return session ? <Workspace email={session.user.email} /> : <Login />
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>)
