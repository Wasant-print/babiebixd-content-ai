import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { BookOpen, ChevronRight, Clock3, PenLine, Play, Sparkles } from 'lucide-react'
import { supabase } from '../supabase'
import { ScriptPart, Teleprompter } from '../lib/ui.jsx'

export default function ScriptStudio({
  idea,
  setIdea,
  analyzed,
  setAnalyzed,
  selected,
  setSelected,
  script,
  setScript,
  analysis,
  setAnalysis,
  scriptData,
  setScriptData,
  settings
}) {

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [scriptLoading, setScriptLoading] = useState(false)
  const [reading, setReading] = useState(false)

  // SAVE STATES
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')

  // STEP 01: วิเคราะห์ไอเดีย
  const analyzeIdea = async () => {

    if (!idea.trim()) return

    setLoading(true)
    setError('')
    setAnalysis(null)
    setAnalyzed(false)
    setSelected(null)
    setScript(false)
    setScriptData(null)

    setSaved(false)
    setSaveError('')

    try {

      const { data, error } = await supabase.functions.invoke(
        'analyze-idea',
        {
          body: {
            idea: idea.trim(),
            channelStyle: settings.channel_dna
          }
        }
      )

      if (error) {
        throw new Error(error.message)
      }

      if (!data || !data.directions) {
        throw new Error('Invalid AI response')
      }

      setAnalysis(data)
      setAnalyzed(true)

    } catch (err) {

      console.error(err)

      setError(
        'วิเคราะห์ไอเดียไม่สำเร็จ ลองอีกครั้งครับ'
      )

    } finally {

      setLoading(false)

    }
  }

  // STEP 02: เขียนสคริปต์เต็มด้วย AI
  const generateFullScript = async () => {

    if (!idea.trim() || selected === null) return

    const direction = analysis?.directions?.[selected]

    if (!direction) return

    setScriptLoading(true)
    setError('')
    setScriptData(null)
    setScript(false)

    setSaved(false)
    setSaveError('')

    try {

      const { data, error } = await supabase.functions.invoke(
        'generate-script',
        {
          body: {
            idea: idea.trim(),
            topic: analysis.topic,
            direction: direction,
            channelStyle: settings.channel_dna,
            targetSeconds: settings.target_seconds
          }
        }
      )

      if (error) {
        throw new Error(error.message)
      }

      if (
        !data ||
        !data.opening_hook ||
        !data.middle ||
        !data.ending
      ) {
        throw new Error('Invalid script response')
      }

      setScriptData(data)
      setScript(true)

    } catch (err) {

      console.error(err)

      setError(
        'เขียนสคริปต์ไม่สำเร็จ ลองอีกครั้งครับ'
      )

    } finally {

      setScriptLoading(false)

    }
  }

  // STEP 03: SAVE SCRIPT TO SUPABASE
  const saveScript = async () => {

    if (!analysis || selected === null || !scriptData) return
    if (saved || saving) return

    setSaving(true)
    setSaveError('')

    try {

      const { error } = await supabase
        .from('scripts')
        .insert({
          idea: idea.trim(),
          topic: analysis.topic,
          directions: analysis.directions,
          selected_direction: analysis.directions[selected],
          opening_hook: scriptData.opening_hook,
          middle: scriptData.middle,
          ending: scriptData.ending,
          status: 'draft'
        })

      if (error) {
        throw error
      }

      setSaved(true)

    } catch (err) {

      console.error('Save script error:', err)

      setSaveError(
        err.message || 'บันทึกสคริปต์ไม่สำเร็จ'
      )

    } finally {

      setSaving(false)

    }
  }

  const directions = analysis?.directions || []

  return (
    <>

      <div className="page-head compact">

        <div>

          <div className="eyebrow">
            SCRIPT STUDIO
          </div>

          <h1>
            Turn an idea into a story
            <span className="accent">.</span>
          </h1>

          <p>
            ใส่ไอเดียก่อน — ระบบจะช่วยหามุมเล่า 3 แบบ แล้วค่อยเขียนฉบับเต็ม
          </p>

        </div>

        <a className="studio-pill" href="#settings">
          <Sparkles size={15} />
          {settings.channel_dna ? 'Channel DNA on' : 'ตั้งค่า Channel DNA'}
        </a>

      </div>

      {/* STEP 01: IDEA INPUT */}
      <section className="card idea-input">

        <div className="input-head">

          <div>
            <span className="eyebrow">
              STEP 01
            </span>

            <h2>
              What's your idea?
            </h2>
          </div>

          <span className="counter">
            {idea.length}/500
          </span>

        </div>

        <textarea
          value={idea}
          onChange={e => {
            setIdea(e.target.value)
            setAnalyzed(false)
            setAnalysis(null)
            setSelected(null)
            setScript(false)
            setScriptData(null)
            setError('')
            setSaved(false)
            setSaveError('')
          }}
          placeholder="เช่น อยากทำคลิปว่าทำไมผมถึงชอบวิ่งเวลาเที่ยวญี่ปุ่น..."
          maxLength={500}
        />

        <div className="input-foot">

          <span>
            <Clock3 size={14} />
            Target {settings.target_seconds} sec
          </span>

          <button
            className="primary"
            disabled={!idea.trim() || loading || scriptLoading}
            onClick={analyzeIdea}
          >
            <Sparkles size={16} />

            {loading
              ? 'Thinking...'
              : 'Analyze idea'}
          </button>

        </div>

        {error && (
          <div
            style={{
              marginTop: '12px',
              color: '#d14343',
              fontSize: '14px'
            }}
          >
            {error}
          </div>
        )}

      </section>

      {/* STEP 02: AI ANALYSIS */}
      <AnimatePresence>

        {analyzed && analysis && (

          <motion.section
            initial={{
              opacity: 0,
              y: 15
            }}
            animate={{
              opacity: 1,
              y: 0
            }}
            className="analysis-block"
          >

            <div className="analysis-summary card">

              <div>

                <span className="eyebrow">
                  AI READ
                </span>

                <h2>
                  {analysis.summary}
                </h2>

                <p>
                  Topic:{' '}
                  <b>
                    {analysis.topic}
                  </b>{' '}
                  · Audience fit{' '}
                  <b>
                    {analysis.audience_fit}%
                  </b>
                </p>

              </div>

              <div className="mini-score">
                {(Number(analysis.audience_fit) / 10).toFixed(1)}
                <small>/10</small>
              </div>

            </div>

            <div className="section-head">

              <div>

                <span className="eyebrow">
                  STEP 02
                </span>

                <h2>
                  Choose a direction
                </h2>

                <p>
                  เลือกมุมเล่าที่ชอบก่อน แล้วค่อยให้ AI เขียนสคริปต์เต็ม
                </p>

              </div>

            </div>

            <div className="directions">

              {directions.map((d, i) => (

                <motion.button
                  whileHover={{ y: -5 }}
                  whileTap={{ scale: .99 }}
                  key={d.type + i}
                  onClick={() => {
                    setSelected(i)
                    setScript(false)
                    setScriptData(null)
                    setError('')
                    setSaved(false)
                    setSaveError('')
                  }}
                  className={
                    'direction card ' +
                    (selected === i
                      ? 'selected'
                      : '')
                  }
                >

                  <div className="direction-top">

                    <span className="direction-no">
                      0{i + 1}
                    </span>

                    <span className="tag">
                      {d.tag}
                    </span>

                  </div>

                  <div className="direction-type">
                    {d.type}
                  </div>

                  <h3>
                    {d.title}
                  </h3>

                  <p>
                    {d.desc}
                  </p>

                  <div className="direction-bottom">

                    <strong>
                      {Number(d.score).toFixed(1)}
                    </strong>

                    <span>
                      AI fit
                    </span>

                    <span className="choose">

                      {selected === i
                        ? 'Selected ✓'
                        : 'Choose'}

                      <ChevronRight size={15} />

                    </span>

                  </div>

                </motion.button>

              ))}

            </div>

          </motion.section>

        )}

      </AnimatePresence>

      {/* STEP 03: GENERATE SCRIPT */}
      {selected !== null && analysis?.directions?.[selected] && (

        <motion.section
          initial={{
            opacity: 0,
            y: 12
          }}
          animate={{
            opacity: 1,
            y: 0
          }}
          className="generate card"
        >

          <div>

            <span className="eyebrow">
              STEP 03
            </span>

            <h2>
              Ready to write the full script?
            </h2>

            <p>
              ใช้มุมเล่า{' '}
              <b>
                {analysis.directions[selected].title}
              </b>{' '}
              เป็นแนวทางในการเขียน
            </p>

          </div>

          <button
            className="primary"
            disabled={scriptLoading}
            onClick={generateFullScript}
          >
            <PenLine size={16} />

            {scriptLoading
              ? 'Writing...'
              : 'Generate full script'}
          </button>

        </motion.section>

      )}

      {/* AI SCRIPT RESULT */}
      {script && scriptData && (

        <motion.section
          initial={{
            opacity: 0,
            y: 15
          }}
          animate={{
            opacity: 1,
            y: 0
          }}
          className="full-script"
        >

          <div className="script-toolbar">

            <div>

              <span className="eyebrow">
                FULL SCRIPT · AI DRAFT
              </span>

              <h2>
                {analysis?.directions?.[selected]?.title ||
                  'Script draft'}
              </h2>

            </div>

            <div>

              <button className="ghost" onClick={() => setReading(true)}>
                <Play size={15} />
                Read
              </button>

              <button
                className="primary small"
                onClick={saveScript}
                disabled={saving || saved}
              >
                <BookOpen size={15} />

                {saving
                  ? 'Saving...'
                  : saved
                    ? 'Saved ✓'
                    : 'Save'}
              </button>

            </div>

          </div>

          {saveError && (
            <div
              style={{
                marginBottom: '12px',
                color: '#d14343',
                fontSize: '14px'
              }}
            >
              {saveError}
            </div>
          )}

          {reading && <Teleprompter script={scriptData} onClose={() => setReading(false)} />}

          <div className="script-paper card">

            <ScriptPart
              time="Hook"
              title="OPENING HOOK"
            >
              {scriptData.opening_hook}
            </ScriptPart>

            <ScriptPart
              time="Story"
              title="MIDDLE"
            >
              {scriptData.middle}
            </ScriptPart>

            <ScriptPart
              time="Close"
              title="ENDING"
            >
              {scriptData.ending}
            </ScriptPart>

          </div>

        </motion.section>

      )}

    </>
  )
}
