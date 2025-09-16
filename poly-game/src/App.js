import React, { useRef, useEffect, useState } from "react"

const CANVAS_WIDTH = 1920
const CANVAS_HEIGHT = 1080
const MAP_WIDTH = 4600
const MAP_HEIGHT = 2400
const TILE_SIZE = 40

export default function App() {
  const canvasRef = useRef(null)

  const player = useRef({ x: 600, y: 400, width: 40, height: 40, speed: 5 })
  const bullets = useRef([])
  const enemies = useRef([])       // red melee
  const shooters = useRef([])      // purple ranged
  const enemyBullets = useRef([])  // projectiles from shooters

  // Player Score and Weapons
  const [score, setScore] = useState(0)
  const [weaponLevel, setWeaponLevel] = useState(1)


  const keys = useRef({ w: false, a: false, s: false, d: false })
  const mouse = useRef({ x: 0, y: 0, clicked: false })
  const map = useRef([])

  // Settings
  const paused = useRef(false)
  const lastFrameTime = useRef(performance.now())
  const fps = useRef(0)

  // Map Resources
  const cabins = useRef([])
  const cabinImg = useRef(null)

  // Generate map
  useEffect(() => {
    const tiles = []
    const waterBlobs = 25
    const waterBlobSize = 20

    for (let y = 0; y < MAP_HEIGHT / TILE_SIZE; y++) {
      const row = []
      for (let x = 0; x < MAP_WIDTH / TILE_SIZE; x++) {
        row.push({
          type: Math.random() < 0.02 ? "tree" : "grass", // 2% chance tree
          water: false,
          health: 3,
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
        startX = Math.max(0, Math.min(startX, MAP_WIDTH / TILE_SIZE + 1))
        startY = Math.max(0, Math.min(startY, MAP_HEIGHT / TILE_SIZE + 1))
      }
    }

    // === Place 1-2 boss cabins ===
    const numCabins = 1 + Math.floor(Math.random() * 2)
    // for (let i = 0; i < numCabins; i++) {
    //   let placed = false
    //   while (!placed) {
    //     const x = Math.floor(Math.random() * (MAP_WIDTH / TILE_SIZE - 10)) + 5
    //     const y = Math.floor(Math.random() * (MAP_HEIGHT / TILE_SIZE - 10)) + 5
    //     const tile = tiles[y][x]
    //     if (tile && !tile.water && tile.type === "grass") {
    //       cabins.current.push({ x, y })
    //       tiles[y][x].type = "cabin" // mark cabin spot
    //       placed = true

    //       // === Dirt path from cabin to center (player spawn ~600,400) ===
    //       const targetX = Math.floor(600 / TILE_SIZE)
    //       const targetY = Math.floor(400 / TILE_SIZE)
    //       let cx = x, cy = y
    //       while (cx !== targetX || cy !== targetY) {
    //         tiles[cy][cx].type = "dirt"
    //         if (cx < targetX) cx++
    //         else if (cx > targetX) cx--
    //         else if (cy < targetY) cy++
    //         else if (cy > targetY) cy--
    //       }
    //     }
    //   }
    // }

    map.current = tiles
  }, [])

  // Enemy spawner
  useEffect(() => {
    const spawnEnemy = () => {

      if (paused.current) return   // <- do nothing if paused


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
        enemies.current.push({ x, y, width: 30, height: 30, speed: 1.5 })
      } else {
        shooters.current.push({ x, y, width: 30, height: 30, speed: 1, lastShot: 0, fireRate: 2000 })
      }
    }
    const interval = setInterval(spawnEnemy, 1000)
    return () => clearInterval(interval)
  }, [])

  // Keyboard
  useEffect(() => {
    const down = (e) => {
      if (keys.current[e.key.toLowerCase()] !== undefined) {
        keys.current[e.key.toLowerCase()] = true
      }
      
      // handle ESC here too
      if (e.key === "Escape") {
        paused.current = !paused.current
      }
    }

  const up = (e) => {
    if (keys.current[e.key.toLowerCase()] !== undefined) {
      keys.current[e.key.toLowerCase()] = false
    }
  }

  window.addEventListener("keydown", down)
  window.addEventListener("keyup", up)

  return () => {
    window.removeEventListener("keydown", down)
    window.removeEventListener("keyup", up)
  }
}, [])


  // Mouse
  useEffect(() => {
    const move = (e) => {
      const rect = canvasRef.current.getBoundingClientRect()
      mouse.current.x = e.clientX - rect.left
      mouse.current.y = e.clientY - rect.top
    }
    const down = () => { mouse.current.clicked = true }
    const up = () => { mouse.current.clicked = false }
    window.addEventListener("mousemove", move)
    window.addEventListener("mousedown", down)
    window.addEventListener("mouseup", up)
    return () => {
      window.removeEventListener("mousemove", move)
      window.removeEventListener("mousedown", down)
      window.removeEventListener("mouseup", up)
    }
  }, [])

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext("2d")
    const lastShot = { time: 0 }
    let animationFrameId

    const render = () => {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

      // PAUSE LOGIC
      // If paused, show pause screen and return
      if (paused.current) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.5)"
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

        ctx.fillStyle = "white"
        ctx.font = "48px sans-serif"
        ctx.textAlign = "center"
        ctx.fillText("PAUSED", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2)

        ctx.font = "20px sans-serif"
        ctx.fillText("Press ESC to Resume", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 50)

        animationFrameId = requestAnimationFrame(render)  // keep loop alive
        return
      }


      let dx = 0, dy = 0, speed = player.current.speed
      if (keys.current.w) dy -= speed
      if (keys.current.s) dy += speed
      if (keys.current.a) dx -= speed
      if (keys.current.d) dx += speed

      const getTile = (x, y) => {
        const tx = Math.floor(x / TILE_SIZE)
        const ty = Math.floor(y / TILE_SIZE)
        return map.current[ty]?.[tx] || null
      }

      // Collision For Trees
      let tileX1 = getTile(player.current.x + dx, player.current.y)
      let tileX2 = getTile(player.current.x + dx + player.current.width - 1, player.current.y + player.current.height - 1)
      if ((tileX1?.type === "tree") || (tileX2?.type === "tree")) 
        dx = 0
      else if ((tileX1?.water) || (tileX2?.water)) 
        dx *= 0.5

      let tileY1 = getTile(player.current.x, player.current.y + dy)
      let tileY2 = getTile(player.current.x + player.current.width - 1, player.current.y + dy + player.current.height - 1)
      if ((tileY1?.type === "tree") || (tileY2?.type === "tree")) dy = 0
      else if ((tileY1?.water) || (tileY2?.water)) dy *= 0.5

      // Upgraded
      const nextX = player.current.x + dx
const nextY = player.current.y + dy

let blocked = false

map.current.forEach((row, ty) => {
  row.forEach((tile, tx) => {
    if (tile.type === "tree" || tile.type === "cabin") {
      const tileX = tx * TILE_SIZE
      const tileY = ty * TILE_SIZE
      const tileWidth = tile.type === "cabin" ? TILE_SIZE * 4 : TILE_SIZE
      const tileHeight = tile.type === "cabin" ? TILE_SIZE * 4 : TILE_SIZE

      if (
        nextX < tileX + tileWidth &&
        nextX + player.current.width > tileX &&
        nextY < tileY + tileHeight &&
        nextY + player.current.height > tileY
      ) {
        blocked = true
      }
    }
  })
})

if (!blocked) {
  player.current.x = nextX
  player.current.y = nextY
}



      player.current.x += dx
      player.current.y += dy
      player.current.x = Math.max(0, Math.min(MAP_WIDTH - player.current.width, player.current.x))
      player.current.y = Math.max(0, Math.min(MAP_HEIGHT - player.current.height, player.current.y))

      const offsetX = Math.min(Math.max(player.current.x - CANVAS_WIDTH / 2, 0), MAP_WIDTH - CANVAS_WIDTH)
      const offsetY = Math.min(Math.max(player.current.y - CANVAS_HEIGHT / 2, 0), MAP_HEIGHT - CANVAS_HEIGHT)

      // Draw tiles
      for (let y = 0; y < map.current.length; y++) {
        for (let x = 0; x < map.current[y].length; x++) {
          const tile = map.current[y][x]
          const px = x * TILE_SIZE - offsetX
          const py = y * TILE_SIZE - offsetY
          ctx.fillStyle = tile.type === "grass" ? "#6c9b4f" : "#8b5a2b"
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE)
          if (tile.water) {
            ctx.fillStyle = "#4a90e2"
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE)
          }
        }
      }

      for (let y = 0; y < map.current.length; y++) {
        for (let x = 0; x < map.current[y].length; x++) {
          const tile = map.current[y][x]
          const px = x * TILE_SIZE - offsetX
          const py = y * TILE_SIZE - offsetY

          if (tile.type === "grass") ctx.fillStyle = "#6c9b4f"
          else if (tile.type === "tree") ctx.fillStyle = "#654321"
          else if (tile.type === "dirt") ctx.fillStyle = "#c2b280"
          else if (tile.type === "cabin") ctx.fillStyle = "#6c4f3d"

          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE)

          if (tile.type === "cabin" && cabinImg.current?.complete) {
            console.log("Cabin Drawn");
            ctx.drawImage(cabinImg.current, px, py, TILE_SIZE * 4, TILE_SIZE * 4)
          }
        }
      }

      // === Shooting ===
      const now = Date.now()
      if (mouse.current.clicked && now - lastShot.time > 250) {
        const dx = mouse.current.x + offsetX - (player.current.x + player.current.width / 2)
        const dy = mouse.current.y + offsetY - (player.current.y + player.current.height / 2)
        const mag = Math.sqrt(dx * dx + dy * dy)
        const shots = []

        if (weaponLevel === 1) {
          shots.push({ vx: (dx / mag) * 6, vy: (dy / mag) * 6 })
        } else if (weaponLevel === 2) {
          shots.push({ vx: (dx / mag) * 6, vy: (dy / mag) * 6 })
          shots.push({ vx: (dx / mag) * 6, vy: (dy / mag) * 6, angle: 0.2 })
          shots.push({ vx: (dx / mag) * 6, vy: (dy / mag) * 6, angle: -0.2 })
        } else if (weaponLevel === 3) {
          for (let a = -0.4; a <= 0.4; a += 0.2) {
            shots.push({ vx: (dx / mag) * 6, vy: (dy / mag) * 6, angle: a })
          }
        }

        shots.forEach((s) => {
          let vx = s.vx, vy = s.vy
          if (s.angle) {
            const cos = Math.cos(s.angle), sin = Math.sin(s.angle)
            vx = s.vx * cos - s.vy * sin
            vy = s.vx * sin + s.vy * cos
          }
          bullets.current.push({
            x: player.current.x + player.current.width / 2,
            y: player.current.y + player.current.height / 2,
            width: 6,
            height: 6,
            vx,
            vy,
          })
        })
        
        lastShot.time = now
      }


      // Draw player
      ctx.fillStyle = "blue"
      ctx.fillRect(player.current.x - offsetX, player.current.y - offsetY, player.current.width, player.current.height)

      // Health bar
      ctx.fillStyle = "red"
      ctx.fillRect(20, CANVAS_HEIGHT - 40, 200, 20)
      ctx.fillStyle = "lime"
      ctx.fillRect(20, CANVAS_HEIGHT - 40, (player.current.health / 100) * 200, 20)
      ctx.strokeStyle = "black"
      ctx.strokeRect(20, CANVAS_HEIGHT - 40, 200, 20)

      // Player bullets
      bullets.current.forEach((b, i) => {
        b.x += b.vx
        b.y += b.vy
        ctx.fillStyle = "black"
        ctx.fillRect(b.x - offsetX, b.y - offsetY, b.width, b.height)

        if (b.x < 0 || b.x > MAP_WIDTH || b.y < 0 || b.y > MAP_HEIGHT) bullets.current.splice(i, 1)

        // Tree collisions
        const tx = Math.floor(b.x / TILE_SIZE)
        const ty = Math.floor(b.y / TILE_SIZE)
        const tile = map.current[ty]?.[tx]
        if (tile && tile.type === "tree") {
          tile.health--
          bullets.current.splice(i, 1)
          if (tile.health <= 0) 
            map.current[ty][tx] = { type: "grass" }
        }
      })

      // Melee enemies
      enemies.current.forEach((e, i) => {
        const dx = player.current.x - e.x
        const dy = player.current.y - e.y
        const mag = Math.sqrt(dx * dx + dy * dy)
        e.x += (dx / mag) * e.speed
        e.y += (dy / mag) * e.speed
        ctx.fillStyle = "red"
        ctx.fillRect(e.x - offsetX, e.y - offsetY, e.width, e.height)
      })

      // Shooter enemies
      shooters.current.forEach((s) => {
        const dx = player.current.x - s.x
        const dy = player.current.y - s.y
        const dist = Math.sqrt(dx * dx + dy * dy)

        if (dist > 300) {
          s.x += (dx / dist) * s.speed
          s.y += (dy / dist) * s.speed
        }

        if (now - s.lastShot > s.fireRate) {
          enemyBullets.current.push({
            x: s.x + s.width / 2, y: s.y + s.height / 2,
            width: 6, height: 6,
            vx: (dx / dist) * 3, vy: (dy / dist) * 3
          })
          s.lastShot = now
        }

        ctx.fillStyle = "purple"
        ctx.fillRect(s.x - offsetX, s.y - offsetY, s.width, s.height)
      })

      // Enemy bullets
      enemyBullets.current.forEach((b, i) => {
        b.x += b.vx; b.y += b.vy
        ctx.fillStyle = "orange"
        ctx.fillRect(b.x - offsetX, b.y - offsetY, b.width, b.height)

        if (
          b.x < player.current.x + player.current.width &&
          b.x + b.width > player.current.x &&
          b.y < player.current.y + player.current.height &&
          b.y + b.height > player.current.y
        ) {
          enemyBullets.current.splice(i, 1)
          console.log("💥 Player hit!")
        }

        if (b.x < 0 || b.x > MAP_WIDTH || b.y < 0 || b.y > MAP_HEIGHT) enemyBullets.current.splice(i, 1)
      })

      // Bullet-enemy collisions
      bullets.current.forEach((b, bi) => {
        enemies.current.forEach((e, ei) => {
          if (
            b.x < e.x + e.width && b.x + b.width > e.x &&
            b.y < e.y + e.height && b.y + b.height > e.y
          ) {
            bullets.current.splice(bi, 1)
            enemies.current.splice(ei, 1)
            setScore((prev) => prev + 1)
          }
        })
        shooters.current.forEach((s, si) => {
          if (
            b.x < s.x + s.width && b.x + b.width > s.x &&
            b.y < s.y + s.height && b.y + b.height > s.y
          ) {
            bullets.current.splice(bi, 1)
            shooters.current.splice(si, 1)
            setScore((prev) => prev + 2)
          }
        })      
      })

      // GAME STATS
      const perf = performance.now()
      const delta = (perf - lastFrameTime.current) / 1000 // seconds per frame
      fps.current = Math.round(1 / delta)
      lastFrameTime.current = perf

      // Debug HUD
      const debugx = 20;

      ctx.fillStyle = "white"
      ctx.font = "25px monospace"
      ctx.fillText(`FPS: ${fps.current}`, debugx, 30)
      ctx.fillText(`Player: (${Math.round(player.current.x)}, ${Math.round(player.current.y)})`, 20, 50)
      ctx.fillText(`Bullets: ${bullets.current.length}`, 20, 70)
      ctx.fillText(`Enemies: ${enemies.current.length}`, 20, 90)
      ctx.fillText(`Shooters: ${shooters.current.length}`, 20, 110)
      ctx.fillText(`Enemy Bullets: ${enemyBullets.current.length}`, 20, 130)
      ctx.fillText(`Score: ${score}`, 20, 150)
      ctx.fillText(`Weapon Level: ${weaponLevel}`, 20, 170)


      animationFrameId = requestAnimationFrame(render)  
    }

    render(performance.now())
    return () => cancelAnimationFrame(animationFrameId)
  }, [paused, weaponLevel, score])

// Weapon Change based on score
useEffect(() => {
  if (score >= 50) {
    setWeaponLevel(3)
  } else if (score >= 5) {
    setWeaponLevel(2)
  } else {
    setWeaponLevel(1)
  }
}, [score])

  useEffect(() => {
    const img = new Image()
    img.src = process.env.PUBLIC_URL + "/models/boss_cabin_1.png"
    img.onload = () => {
      cabinImg.current = img
    }
  }, [])

  return (
    <div style={{ textAlign: "center" }}>
      <h2>Score: {score}</h2>
      <canvas ref={canvasRef} width={CANVAS_WIDTH} height={CANVAS_HEIGHT} style={{ border: "1px solid black" }} />
      <p>WASD = move, Click = shoot</p>
    </div>
  )
}
