"use client"

import dynamic from "next/dynamic"
import { Component, useEffect, useRef, useState, type ReactNode } from "react"
import CrossSection from "./CrossSection"
import styles from "./KaribaExplorer.module.css"

const Scene = dynamic(() => import("./DamScene"), { ssr: false })

type Observation = { date: string; level: number; storage: number | null }
type Network = EventTarget & { saveData?: boolean; effectiveType?: string; downlink?: number }

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Harare",
})

function allows3D() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2")
    gl?.getExtension("WEBGL_lose_context")?.loseContext()
    return Boolean(gl)
  } catch {
    return false
  }
}

function useStage(hasHistory: boolean) {
  const container = useRef<HTMLDivElement>(null)
  const [allowed, setAllowed] = useState(false)
  const [slow, setSlow] = useState(false)
  const [optedIn, setOptedIn] = useState(false)
  const [active, setActive] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const node = container.current
    if (!node || !hasHistory || !window.IntersectionObserver) return

    const media = matchMedia("(min-width: 760px) and (prefers-reduced-motion: no-preference)")
    const network = (navigator as Navigator & { connection?: Network }).connection
    let visible = false
    let mounted = false
    let frame = 0
    const check = () => {
      cancelAnimationFrame(frame)
      setActive(visible && !document.hidden)
      setSlow(/2g|3g/.test(network?.effectiveType ?? "") || (network?.downlink ?? Infinity) < 2)
      if (!media.matches || node.clientWidth < 640 || network?.saveData) {
        mounted = false
        setAllowed(false)
        setReady(false)
      } else if (visible && !document.hidden && !mounted) {
        frame = requestAnimationFrame(() => {
          mounted = allows3D()
          setAllowed(mounted)
        })
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      check()
    })
    observer.observe(node)
    const resize = new ResizeObserver(check)
    resize.observe(node)
    media.addEventListener("change", check)
    network?.addEventListener("change", check)
    document.addEventListener("visibilitychange", check)
    return () => {
      observer.disconnect()
      resize.disconnect()
      cancelAnimationFrame(frame)
      media.removeEventListener("change", check)
      network?.removeEventListener("change", check)
      document.removeEventListener("visibilitychange", check)
    }
  }, [hasHistory])

  const enabled = allowed && !failed && (!slow || optedIn)
  const offer = allowed && !failed && slow && !optedIn
  const loading = optedIn && enabled && !ready
  return { container, active, enabled, offer, loading, setOptedIn, ready, setReady, setFailed }
}

// Keep the independently rendered section usable if the GPU or dynamic import fails.
class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? null : this.props.children }
}

function stepIcon(forward: boolean) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">
      <path d={forward ? "m9 5 7 7-7 7" : "m15 5-7 7 7 7"} />
    </svg>
  )
}

export default function KaribaExplorer({ history }: { history: Observation[] }) {
  const [selected, select] = useState<string | null>(null)
  const [section, setSection] = useState(false)
  const { container, active, enabled, offer, loading, setOptedIn, ready, setReady, setFailed } = useStage(history.length > 0)
  const last = history.length - 1
  const chosen = selected ? history.findIndex(row => row.date === selected) : -1
  const index = chosen < 0 ? last : chosen
  const reading = history[index]
  const showModel = enabled && ready && !section
  if (!reading) return <p>No lake level readings available.</p>
  const date = dateFormat.format(new Date(reading.date))
  const level = reading.level.toFixed(2)
  const unit = reading.storage === null ? "Storage unavailable" : reading.storage.toFixed(2) + "% usable storage"
  const fail = () => setFailed(true)

  return (
    <figure className={styles.panel} aria-label="Kariba Dam level history">
      <div className={styles.view} ref={container}>
        <div className={styles.reading} aria-live="polite" aria-atomic="true">
          <time dateTime={reading.date}>{date}</time>
          <strong>{level} <small>m</small></strong>
          <span>{unit}</span>
        </div>
        {(offer || loading) && (
          <div className={styles.switch}>
            <button type="button" disabled={loading} onClick={() => setOptedIn(true)}>
              {loading ? "Loading 3D…" : "Load 3D"}
            </button>
          </div>
        )}
        {enabled && ready && (
          <div className={styles.switch} role="group" aria-label="View">
            <button type="button" aria-pressed={!section} onClick={() => setSection(false)}>3D</button>
            <button type="button" aria-pressed={section} onClick={() => setSection(true)}>Section</button>
          </div>
        )}
        {!showModel && <CrossSection level={reading.level} />}
        {enabled && (
          <div className={styles.model} style={{ visibility: showModel ? "visible" : "hidden" }}>
            <SceneBoundary onFailure={fail}>
              <Scene level={reading.level} active={active && !section} onReady={setReady} onFailure={setFailed} />
            </SceneBoundary>
          </div>
        )}
      </div>
      <figcaption className={styles.timeline}>
        {last > 0 && <>
          <div className={styles.track}>
            <button type="button" aria-label="Previous observation" disabled={index === 0}
              onClick={() => select(history[index - 1].date)}>{stepIcon(false)}</button>
            <input type="range" aria-label="Lake level by observation"
              style={{backgroundSize: index * 100 / last + "% 4px, 100% 4px"}}
              aria-valuetext={date + ", " + level + " metres, " + unit}
              min={0} max={last} step={1} value={index}
              onChange={event => select(history[event.currentTarget.valueAsNumber].date)} />
            <button type="button" aria-label="Next observation" disabled={index === last}
              onClick={() => select(history[index + 1].date)}>{stepIcon(true)}</button>
          </div>
          <div className={styles.endpoints}>
            <span>{dateFormat.format(new Date(history[0].date))}</span>
            <span>{dateFormat.format(new Date(history[last].date))}</span>
          </div>
        </>}
        <p>{last > 0 && "Each step is a recorded observation. "}The diagram enlarges the operating range. Gate positions are illustrative.</p>
      </figcaption>
    </figure>
  )
}
