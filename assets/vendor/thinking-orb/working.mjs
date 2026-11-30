// Thinking Orb by adrielzimbril / Space UI, adapted from the MIT-licensed registry.
// Working renderer and required helpers, with TypeScript annotations removed. See LICENSE.txt.

function hash(x, y) {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return n - Math.floor(n)
}

function create3DRotation(rotY, rotX, cx, cy, scale) {
  const sinX = Math.sin(rotX)
  const cosX = Math.cos(rotX)
  const sinY = Math.sin(rotY)
  const cosY = Math.cos(rotY)

  return (x, y, z) => {
    const xRotY = x * cosY + z * sinY
    const zRotY = -x * sinY + z * cosY
    const yRotX = y * cosX - zRotY * sinX
    const zRotX = y * sinX + zRotY * cosX
    return [cx + xRotY * scale, cy - yRotX * scale, zRotX]
  }
}

function responsiveScale(px, power) {
  return Math.pow(px / 300, power)
}

function filterAndSortElements(dots, lines, minRadius = 0.3) {
  const validDots = []
  for (const dot of dots) {
    if ((dot.a ?? 1) < 0.02) continue
    dot.r = Math.max(minRadius, dot.r)
    validDots.push(dot)
  }
  validDots.sort((a, b) => a.z - b.z)
  return {
    dots: validDots,
    lines: lines.filter((l) => (l.a ?? 1) >= 0.02),
  }
}

export function renderOrbits(size, time, opts) {
  const cx = size / 2
  const cy = size / 2
  const radius = (size / 2) * 0.82
  const project = create3DRotation(time * 0.12, 0.3, cx, cy, 1)
  const scale = responsiveScale(size, opts.rsPow ?? 0.6)
  const dots = []
  const orbitCount = opts.orbitN ?? 12
  const ghostCount = opts.ghostN ?? 40
  const particleCount = opts.particles ?? 3

  for (let i = 0; i < orbitCount; i++) {
    const r1 = hash(i, 1.7)
    const r2 = hash(i, 5.2)
    const r3 = hash(i, 8.9)
    const orbitRadius = radius * (0.45 + 0.52 * r1)
    const phi = r1 * 2 * Math.PI
    const theta = Math.acos(2 * r2 - 1)
    const nx = Math.sin(theta) * Math.cos(phi)
    const ny = Math.cos(theta)
    const nz = Math.sin(theta) * Math.sin(phi)

    let ux = -ny
    let uy = nx
    const uLen = Math.max(1e-6, Math.sqrt(ux * ux + uy * uy))
    ux /= uLen
    uy /= uLen

    const vx = ny * 0 - nz * uy
    const vy = nz * ux - nx * 0
    const vz = nx * uy - ny * ux
    const speed = (0.25 + 0.55 * r3) * (r3 > 0.5 ? 1 : -1)

    for (let g = 0; g < ghostCount; g++) {
      const angle = (g / ghostCount) * 2 * Math.PI
      const [px, py, pz] = project(
        (ux * Math.cos(angle) + vx * Math.sin(angle)) * orbitRadius,
        (uy * Math.cos(angle) + vy * Math.sin(angle)) * orbitRadius,
        (0 * Math.cos(angle) + vz * Math.sin(angle)) * orbitRadius,
      )
      const depth = (pz / orbitRadius + 1) / 2
      dots.push({
        x: px,
        y: py,
        z: pz,
        r: (opts.ghostR ?? 0.9) * scale,
        white: 0.72,
        a: (opts.ghostA ?? 0.5) * (0.4 + 0.6 * depth),
      })
    }

    for (let p = 0; p < particleCount; p++) {
      const angle = time * speed + (p / particleCount) * 2 * Math.PI + r2 * 6
      const [px, py, pz] = project(
        (ux * Math.cos(angle) + vx * Math.sin(angle)) * orbitRadius,
        (uy * Math.cos(angle) + vy * Math.sin(angle)) * orbitRadius,
        (0 * Math.cos(angle) + vz * Math.sin(angle)) * orbitRadius,
      )
      const depth = (pz / orbitRadius + 1) / 2
      dots.push({
        x: px,
        y: py,
        z: pz,
        r: ((opts.partR ?? 1.2) + (opts.partRDepth ?? 1.6) * depth) * scale,
        white: 0.3 - 0.22 * depth,
      })
    }
  }

  return filterAndSortElements(dots, [], opts.rMin)
}
