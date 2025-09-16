import React, { useRef, useEffect, useState } from "react"

const CANVAS_WIDTH = 1920
const CANVAS_HEIGHT = 1080
const MAP_WIDTH = 4600  // Larger than canvas
const MAP_HEIGHT = 2400  // Larger than canvas
const TILE_SIZE = 40

export default function App() {
  const canvasRef = useRef(null)
  const [score, setScore] = useState(0)

  const player = useRef({ x: 600, y: 400, width: 40, height: 40, speed: 5 })
  const bullets = useRef([])
  const trees = useRef([])

  // Enemy arrays
  const enemies = useRef([])       // red melee chasers
  const shooters = useRef([])      // purple ranged shooters
  const enemyBullets = useRef([])  // projectiles fired by shooters

  const keys = useRef({ w: false, a: false, s: false, d: false })
  const mouse = useRef({ x: 0, y: 0, clicked: false })

  // Generate a tile map
  const map = useRef([])
  useEffect(() => {
  const tiles = []
  const waterBlobs = 30 // number of water areas
  const waterBlobSize = 20 // number of tiles per blob

  // Initialize empty map
  for (let y = 0; y < MAP_HEIGHT / TILE_SIZE; y++) {
    const row = []
    for (let x = 0; x < MAP_WIDTH / TILE_SIZE; x++) {
      row.push({
        type: Math.random() < 0.01 ? "tree" : "grass", // 1% chance of tree
        water: false,
        health: 2,
      })
    }
    tiles.push(row)
  }

  // Create random water blobs
  for (let i = 0; i < waterBlobs; i++) {
    let startX = Math.floor(Math.random() * (MAP_WIDTH / TILE_SIZE))
    let startY = Math.floor(Math.random() * (MAP_HEIGHT / TILE_SIZE))

    for (let j = 0; j < waterBlobSize; j++) {
      const tile = tiles[startY]?.[startX]
      if (tile) tile.water = true

      // Randomly move to neighbor tile
      startX += Math.floor(Math.random() * 3) - 1 // -1, 0, or 1
      startY += Math.floor(Math.random() * 3) - 1

      // Clamp inside map
      startX = Math.max(0, Math.min(startX, MAP_WIDTH / TILE_SIZE + 1 ))
      startY = Math.max(0, Math.min(startY, MAP_HEIGHT / TILE_SIZE + 1 ))
    }
  }

  map.current = tiles
}, [])

  // Spawn enemies from random sides
  useEffect(() => {
    const spawnEnemy = () => {
      const side = Math.floor(Math.random() * 4)
      let x, y
      switch (side) {
        case 0: x = Math.random() * MAP_WIDTH; y = 0; break
        case 1: x = Math.random() * MAP_WIDTH; y = MAP_HEIGHT; break
        case 2: x = 0; y = Math.random() * MAP_HEIGHT; break
        case 3: x = MAP_WIDTH; y = Math.random() * MAP_HEIGHT; break
        default: x = 0; y = 0
      }

      if (Math.random() < 0.7) {
        // 70% chance = regular red melee
        enemies.current.push({ x, y, width: 30, height: 30, speed: 1.5 })
      } else {
        // 30% chance = purple shooter
        console.log("shooter created");
        shooters.current.push({
          x,
          y,
          width: 30,
          height: 30,
          speed: 1,        // moves slower
          lastShot: 0,     // track cooldown
          fireRate: 2000   // 2 sec between shots
        })
      }
    }

    const interval = setInterval(spawnEnemy, 1000)
    return () => clearInterval(interval)
  }, [])

  // Keyboard tracking
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (keys.current[e.key.toLowerCase()] !== undefined)
        keys.current[e.key.toLowerCase()] = true
    }
    const handleKeyUp = (e) => {
      if (keys.current[e.key.toLowerCase()] !== undefined)
        keys.current[e.key.toLowerCase()] = false
    }
    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("keyup", handleKeyUp)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("keyup", handleKeyUp)
    }
  }, [])

  // Mouse tracking
  useEffect(() => {
    const handleMouseMove = (e) => {
      const rect = canvasRef.current.getBoundingClientRect()
      mouse.current.x = e.clientX - rect.left
      mouse.current.y = e.clientY - rect.top
    }
    const handleMouseDown = () => { mouse.current.clicked = true }
    const handleMouseUp = () => { mouse.current.clicked = false }

    window.addEventListener("mousemove", handleMouseMove)
    window.addEventListener("mousedown", handleMouseDown)
    window.addEventListener("mouseup", handleMouseUp)

    return () => {
      window.removeEventListener("mousemove", handleMouseMove)
      window.removeEventListener("mousedown", handleMouseDown)
      window.removeEventListener("mouseup", handleMouseUp)
    }
  }, [])

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext("2d")
    const lastShot = { time: 0 }

    let animationFrameId

    const render = () => {
      // Inside your render / movement logic
      const playerNextX = player.current.x
      const playerNextY = player.current.y
      let playerSpeed = player.current.speed

      // Determine intended movement
      let dx = 0
      let dy = 0
      if (keys.current.w) dy -= playerSpeed
      if (keys.current.s) dy += playerSpeed
      if (keys.current.a) dx -= playerSpeed
      if (keys.current.d) dx += playerSpeed

      // Function to get tile at a position
      const getTile = (x, y) => {
        const tileX = Math.floor(x / TILE_SIZE)
        const tileY = Math.floor(y / TILE_SIZE)
        if (tileY >= 0 && tileY < map.current.length && tileX >= 0 && tileX < map.current[0].length)
          return map.current[tileY][tileX]
        return null
      }

      // Check collisions for X movement
      let nextTileX1 = getTile(player.current.x + dx, player.current.y)
      let nextTileX2 = getTile(player.current.x + dx + player.current.width - 1, player.current.y + player.current.height - 1)
      if ((nextTileX1 && nextTileX1.type === "tree") || (nextTileX2 && nextTileX2.type === "tree")) dx = 0
      else if ((nextTileX1 && nextTileX1.water) || (nextTileX2 && nextTileX2.water)) dx *= 0.5  // slow in water

      // Check collisions for Y movement
      let nextTileY1 = getTile(player.current.x, player.current.y + dy)
      let nextTileY2 = getTile(player.current.x + player.current.width - 1, player.current.y + dy + player.current.height - 1)
      if ((nextTileY1 && nextTileY1.type === "tree") || (nextTileY2 && nextTileY2.type === "tree")) dy = 0
      else if ((nextTileY1 && nextTileY1.water) || (nextTileY2 && nextTileY2.water)) dy *= 0.5  // slow in water

      // Apply movement
      player.current.x += dx
      player.current.y += dy

      // Keep player in map bounds
      player.current.x = Math.max(0, Math.min(MAP_WIDTH - player.current.width, player.current.x))
      player.current.y = Math.max(0, Math.min(MAP_HEIGHT - player.current.height, player.current.y))

      // Camera offset
      const offsetX = Math.min(Math.max(player.current.x - CANVAS_WIDTH / 2, 0), MAP_WIDTH - CANVAS_WIDTH)
      const offsetY = Math.min(Math.max(player.current.y - CANVAS_HEIGHT / 2, 0), MAP_HEIGHT - CANVAS_HEIGHT)

      // Draw map
      for (let y = 0; y < map.current.length; y++) {
        for (let x = 0; x < map.current[y].length; x++) {
          const tile = map.current[y][x]
          const px = x * TILE_SIZE - offsetX
          const py = y * TILE_SIZE - offsetY
          ctx.fillStyle = tile.type === "grass" ? "#6c9b4f" : "rgba(70, 66, 52, 0.82)"
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE)
          if (tile.water) {
            ctx.fillStyle = "#4a90e2"
            ctx.fillRect(px, py, TILE_SIZE + 50, TILE_SIZE + 50)
          }
          // if (tile.water) {
          //   ctx.fillStyle = "#4a90e2"
          //   drawRoundedRect(ctx, px, py, TILE_SIZE + 50, TILE_SIZE + 50, 20) // 20 = corner radius
          // }
        }
      }

      // Shoot bullets
      const now = Date.now()
      if (mouse.current.clicked && now - lastShot.time > 200) {
        const dx = mouse.current.x + offsetX - (player.current.x + player.current.width / 2)
        const dy = mouse.current.y + offsetY - (player.current.y + player.current.height / 2)
        const mag = Math.sqrt(dx * dx + dy * dy)
        bullets.current.push({
          x: player.current.x + player.current.width / 2,
          y: player.current.y + player.current.height / 2,
          width: 6,
          height: 6,
          vx: (dx / mag) * 6,
          vy: (dy / mag) * 6,
        })
        lastShot.time = now
      }

      // Draw player
      ctx.fillStyle = "green"
      ctx.fillRect(player.current.x - offsetX, player.current.y - offsetY, player.current.width, player.current.height)

      // Move bullets
      bullets.current.forEach((b, i) => {
        b.x += b.vx
        b.y += b.vy
        ctx.fillStyle = "black"
        ctx.fillRect(b.x - offsetX, b.y - offsetY, b.width, b.height)
        if (b.x < 0 || b.x > MAP_WIDTH || b.y < 0 || b.y > MAP_HEIGHT) bullets.current.splice(i, 1)
      })

      // Move enemies toward player
      enemies.current.forEach((e, i) => {
        const dx = player.current.x + player.current.width / 2 - (e.x + e.width / 2)
        const dy = player.current.y + player.current.height / 2 - (e.y + e.height / 2)
        const mag = Math.sqrt(dx * dx + dy * dy)
        e.x += (dx / mag) * .25
        e.y += (dy / mag) * .25 // e.speed

        ctx.fillStyle = "red"
        ctx.fillRect(e.x - offsetX, e.y - offsetY, e.width, e.height)
      })

      // Check bullet-enemy collisions
      bullets.current.forEach((b, bi) => {
        enemies.current.forEach((e, ei) => {
          if (
            b.x < e.x + e.width &&
            b.x + b.width > e.x &&
            b.y < e.y + e.height &&
            b.y + b.height > e.y
          ) {
            bullets.current.splice(bi, 1)
            enemies.current.splice(ei, 1)
            setScore((prev) => prev + 1)
          }
        })
      })      

    bullets.current.forEach((bullet, bIndex) => {
      // Move bullet
      bullet.x += bullet.vx
      bullet.y += bullet.vy

      // Check player collision with map
      const tileX = Math.floor(bullet.x / TILE_SIZE)
      const tileY = Math.floor(bullet.y / TILE_SIZE)
      const tile = map.current[tileY]?.[tileX]
      if (tile && tile.type === "tree") {
        tile.health--
        bullets.current.splice(bIndex, 1) // remove bullet
        console.log(tile.health);        
        // Remove tree if health <= 0
        if (tile.health <= 0) map.current[tileY][tileX] = { type: "grass" }
      }
    })      

      animationFrameId = requestAnimationFrame(render)
    }

    // Move shooters and fire bullets
    shooters.current.forEach((s, i) => {
    const dx = player.current.x + player.current.width / 2 - (s.x + s.width / 2)
    const dy = player.current.y + player.current.height / 2 - (s.y + s.height / 2)
    const dist = Math.sqrt(dx * dx + dy * dy)

    // Keep a distance from player (don’t rush in)
    if (dist > 300) {
      s.x += (dx / dist) * s.speed
      s.y += (dy / dist) * s.speed
    }

    // Fire at player every few seconds
    const now = Date.now()
    if (now - s.lastShot > s.fireRate) {
      enemyBullets.current.push({
        x: s.x + s.width / 2,
        y: s.y + s.height / 2,
        width: 6,
        height: 6,
        vx: (dx / dist) * 3,   // slower bullet
        vy: (dy / dist) * 3
      })
      s.lastShot = now
    }

    // Draw shooter
    ctx.fillStyle = "purple"
    ctx.fillRect(s.x, s.y, s.width, s.height)// todo move to const vars
    console.log("shooter drawn");
  })
// Move enemy bullets
enemyBullets.current.forEach((b, bi) => {
  b.x += b.vx
  b.y += b.vy

  ctx.fillStyle = "orange"
  ctx.fillRect(b.x, b.y, b.width, b.height) 

  // Collision with player
  if (
    b.x < player.current.x + player.current.width &&
    b.x + b.width > player.current.x &&
    b.y < player.current.y + player.current.height &&
    b.y + b.height > player.current.y
  ) {
    enemyBullets.current.splice(bi, 1)
    console.log("💥 Player hit!")
    // TODO: decrease player health instead of console.log
  }

  // Remove if out of bounds
  if (b.x < 0 || b.x > MAP_WIDTH || b.y < 0 || b.y > MAP_HEIGHT) {
    enemyBullets.current.splice(bi, 1)
  }
})


    render()
    return () => cancelAnimationFrame(animationFrameId)
  }, [])

/// Helper functions

  function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + width - radius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
  ctx.lineTo(x + width, y + height - radius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  ctx.lineTo(x + radius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
  ctx.fill()
}


  return (
    <div style={{ textAlign: "center" }}>
      <h2>Score: {score}</h2>
      <canvas ref={canvasRef} width={CANVAS_WIDTH} height={CANVAS_HEIGHT} style={{ border: "1px solid black" }} />
      <p>Use W A S D to move, Click to shoot toward mouse</p>
    </div>
  )
}
