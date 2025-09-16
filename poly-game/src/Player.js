import React, { useState, useEffect, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { useGLTF } from "@react-three/drei"

export default function Player(props) {
  const { scene } = useGLTF("/models/Chicken.glb")
  const ref = useRef()
  const speed = 0.05

  // Track which keys are pressed
  const keys = useRef({ w: false, a: false, s: false, d: false })

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (keys.current[e.key.toLowerCase()] !== undefined) {
        keys.current[e.key.toLowerCase()] = true
      }
    }

    const handleKeyUp = (e) => {
      if (keys.current[e.key.toLowerCase()] !== undefined) {
        keys.current[e.key.toLowerCase()] = false
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("keyup", handleKeyUp)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("keyup", handleKeyUp)
    }
  }, [])

  // Move chicken every frame
  useFrame(() => {
    if (!ref.current) return
    const pos = ref.current.position

    if (keys.current.w) pos.z -= speed
    if (keys.current.s) pos.z += speed
    if (keys.current.a) pos.x -= speed
    if (keys.current.d) pos.x += speed
  })

  return <primitive ref={ref} object={scene} scale={2} {...props} />
}
