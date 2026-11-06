"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import SwarmBuild from "./SwarmBuild"

export default function Cursor() {
  const swarmCursorRef = useRef(null)
  const pointerRef = useRef({ x: 0, y: 0 })
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const trackPointer = (event) => {
      pointerRef.current = { x: event.clientX, y: event.clientY }
      if (swarmCursorRef.current) {
        swarmCursorRef.current.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`
      }
    }
    window.addEventListener("mousemove", trackPointer)
    return () => {
      window.removeEventListener("mousemove", trackPointer)
    }
  }, [])

  useEffect(() => {
    if (swarmCursorRef.current) {
      const { x, y } = pointerRef.current
      swarmCursorRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`
    }
  }, [mounted])

  return (
    <>
      <SwarmBuild />
      {mounted && createPortal(
        <svg
          ref={swarmCursorRef}
          aria-hidden="true"
          viewBox="0 0 24 24"
          data-cursor-ui
          className="fixed top-0 left-0 z-[2147483647] w-7 h-7 pointer-events-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
        >
          <path d="M2 1.5 21.5 10 13 13l-3 8.5L2 1.5Z" fill="#FACC15" stroke="white" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>,
        document.body
      )}
    </>
  )
}
