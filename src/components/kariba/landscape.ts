import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three"
import { minimum, operatingFraction } from "./levels"

export const heightOf = (level: number) => -38 + 52 * operatingFraction(level)
export const radius = 325
export const archCentre = radius - 30
export const tailwater = -113
const crest = 22
const { cos, sin } = Math
type Point = [number, number, number]

// Distances run along the crest of an arch. The downstream face bellies out at the base.
export function wall(distance: number, y: number, offset = 0): Point {
  const angle = distance / radius
  const depth = radius - offset - 25 * ((crest - y) / 165) ** 2
  return [depth * sin(angle), y, archCentre - depth * cos(angle)]
}

// The rock, concrete, vegetation and structural steel all share one draw call.
class Landscape {
  private vertices: number[] = []
  private colors: number[] = []
  private color = new Color()
  private seed = 184

  reset() {
    this.seed = 1400573057
  }

  random() {
    this.seed = this.seed * 16807 % 2147483647
    return this.seed / 2147483647
  }

  triangle(a: Point, b: Point, c: Point, color: number, light = 1) {
    this.vertices.push(...a, ...b, ...c)
    const { r, g, b: blue } = this.color.setHex(color).multiplyScalar(light)
    for (let i = 0; i < 3; i++) this.colors.push(r, g, blue)
  }

  quad(a: Point, b: Point, c: Point, d: Point, color: number, light = 1) {
    this.triangle(a, b, c, color, light)
    this.triangle(a, c, d, color, light)
  }

  box([x,y,z]: Point, width: number, height: number, depth: number, color: number, angle = 0) {
    const vertex = (i: number, j: number, k: number): Point => [
      x + (i * width * cos(angle) - k * depth * sin(angle)) / 2,
      y + j * height / 2,
      z + (i * width * sin(angle) + k * depth * cos(angle)) / 2,
    ]
    const top = [vertex(-1,1,-1), vertex(-1,1,1), vertex(1,1,1), vertex(1,1,-1)]
    const base = [vertex(-1,-1,-1), vertex(-1,-1,1), vertex(1,-1,1), vertex(1,-1,-1)]
    this.quad(top[0],top[1],top[2],top[3],color)
    this.quad(base[0],base[3],base[2],base[1],color,.6)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.quad(base[i],base[j],top[j],top[i],color)
    }
  }

  beam(start: Point, end: Point, width: number, color: number) {
    const direction = new Vector3().fromArray(end).sub(new Vector3(...start)).normalize()
    const axis = Math.abs(direction.y) < .8 ? new Vector3(0,1,0) : new Vector3(0,0,1)
    const side = axis.cross(direction).normalize().multiplyScalar(width / 2)
    const up = direction.cross(side)
    const edge = (origin: Point, away: Vector3): Point => [origin[0] + away.x, origin[1] + away.y, origin[2] + away.z]
    const corners = [side,up,side.clone().negate(),up.clone().negate()]
    corners.forEach((v, i) => {
      const w = corners[(i + 1) % 4]
      this.quad(edge(start,v),edge(start,w),edge(end,w),edge(end,v),color)
    })
  }

  finish() {
    const mesh = new BufferGeometry()
    mesh.setAttribute("position", new Float32BufferAttribute(this.vertices, 3))
    mesh.setAttribute("color", new Float32BufferAttribute(this.colors, 3))
    mesh.computeVertexNormals()
    return mesh
  }
}

function arch(model: Landscape) {
  const cap = 0xd7d6c8
  const concrete = 0xb6b9b5
  const joints = 0x747b80
  const steel = 0x475869
  const safety = 0xf4aa48
  const floodgate = 0x172933

  for (let i = -48; i < 48; i++) {
    const s = i * 617/96
    const t = (i+1) * 617/96
    const light = .81 + model.random() * .19
    for (let k = 0; k < 10; k++) {
      const y = crest - k * 15
      const bottom = y - 15
      const tone = light * (1 - k*k/137) * (.94 + .06 * model.random())
      model.quad(wall(s,y),wall(s,bottom),wall(t,bottom),wall(t,y),concrete,tone)
      if (k < 5) model.quad(wall(s,y,-13),wall(t,y,-13),wall(t,bottom,-13),wall(s,bottom,-13),joints)
      if (i % 2 === 0) {
        model.quad(wall(s,y,.16),wall(s,bottom,.16),wall(s+.6,bottom,.16),wall(s+.6,y,.16),joints,tone)
      }
    }
    model.quad(wall(s,crest),wall(t,crest),wall(t,crest,-13),wall(s,crest,-13),steel)
    const c = (s+t)/2
    for (const offset of [-12, 0]) {
      model.box(wall(c,crest,offset),6.9,2,2.3,cap,c/radius)
      model.beam(wall(s,25,offset),wall(t,25,offset),1.2,steel)
      model.box(wall(s,23.5,offset),1.1,3,1.1,steel)
    }
    if (i % 2 === 0) model.box(wall(c,22.2,-6.5),5,.2,.7,cap,c/radius)
    if (i % 6 === 0) {
      model.box(wall(s,28,-12),.8,12,.8,steel)
      model.box(wall(s,34,-10),1.2,1,4,cap,s/radius)
    }
  }

  // Six central sluices. Closed gates avoid implying an unreported release.
  for (let i = -3; i <= 3; i++) {
    const s = i * 17
    const angle = s/radius
    model.box(wall(s,4,-16),5.5,50,13,concrete,angle)
    model.box(wall(s,23,-17),6,3,17,cap,angle)
    model.box(wall(s,-17,1),4.5,74,5,cap,angle)
    if (i === 3) continue
    const slot = s+8.5
    model.box(wall(slot,-8,1),13,53,3,joints,slot/radius)
    model.box(wall(slot,-14,3),11,35,1.5,floodgate,slot/radius)
    for (let bar = 0; bar < 6; bar++) {
      model.box(wall(slot,-29+bar*6,4),11,1.5,1,steel,slot/radius)
    }
    model.box(wall(slot,-55,5.5),13,13,7,concrete,slot/radius)
    model.box(wall(slot,-55,9),10,10,2,floodgate,slot/radius)
    model.box(wall(slot,-60,10),13,1,5,cap,slot/radius)
    model.box(wall(slot,25,-16),12,4,7,steel,slot/radius)
  }
  for (const s of [-44, 35]) {
    for (const d of [-21, 3]) {
      for (const foot of [s-9,s+9]) {
        model.beam(wall(foot,24,d),wall(foot,46,d),3,safety)
        model.beam(wall(foot,35,d),wall(s,47,d),1.7,safety)
      }
      model.box(wall(s,47,d),23,3,3,safety,s/radius)
    }
    model.box(wall(s,47,-10),18,3,36,safety,s/radius)
    model.box(wall(s,50,-18),12,5,8,steel,s/radius)
    model.box(wall(s,53,-18),13,1,9,cap,s/radius)
  }

  for (let tick = 0; tick <= 13; tick++) {
    const y = heightOf(minimum + tick)
    const long = tick % 5 === 0 || tick === 13
    model.box(wall(108,y,.6),long ? 10 : 6,1,.6,steel,108/radius)
  }
  // Keep the gorge layout stable when adjusting the architecture.
  model.reset()
}

function acacia(model: Landscape, [x,y,z]: Point, size: number, crown: number) {
  const apex: Point = [x,y+size,z]
  const base: Point = [x,y+size*.52,z]
  const ring = (i: number): Point => [x+size*.68*cos(i),y+size*.75,z+size*.62*sin(i)]
  model.quad([x-1,y-1,z],[x+1,y-1,z],[x+.5,base[1],z],[x-.5,base[1],z],0x473d39)
  for (let i=0; i<6; i++) {
    const a = i*Math.PI/3
    const b = (i+1)*Math.PI/3
    model.triangle(apex,ring(a),ring(b),crown)
    model.triangle(base,ring(b),ring(a),crown,.35)
  }
}

function powerLines(model: Landscape, side: number) {
  const metal = 0x89969a
  const tower: Point = [side*295,32,118]
  const [x,y,z] = tower
  const ring = (h: number, corner: number): Point => {
    const w = 9 - h * .092
    return [x+w*cos(corner*Math.PI/2),y+h,z+w*sin(corner*Math.PI/2)]
  }
  for (let i=0; i<4; i++) {
    model.beam(ring(-20,i),ring(62,i),2.2,metal)
    for (let h=0; h<60; h+=10) {
      model.beam(ring(h,i),ring(h+10,i+1),1.3,metal)
      model.beam(ring(h+10,i),ring(h,i+1),1.3,metal)
    }
  }
  for (let h=40; h<=60; h+=10) {
    for (const s of [-1,1]) {
      const arm = z+s*14
      model.beam([x,y+h,z],[x,y+h,arm],2,metal)
      model.beam([x,y+h-6,z],[x,y+h,arm],2,metal)
      const span = (i: number): Point => [x+i*side*24,y+h+(.7*i*i-3*i),arm+6*i]
      for (let i=0; i<14; i++) model.beam(span(i),span(i+1),.84,0x526072)
    }
  }
}

function bank(model: Landscape, side: number) {
  const layers = [-149,-112,-102,-83,-73,-52,-37,-24,-19,-6,8,19,24,39,59,75,100,137,145]
  const tints = [
    0x243847, 0x3f535f, 0x57606a, 0x354a58, 0x485361, 0x79746c,
    0x515c69, 0x374859, 0x676e73, 0x77736a, 0x716a5f, 0x786854,
    0x67664f, 0x466359, 0x365954, 0x305158, 0x31515a, 0x294955,
  ]
  let previous: Point[] = []
  for (let i = -46; i <= 35; i++) {
    const z = i * 21
    const wave = sin(z*.023+side*.8)*13 + 9*cos(z*.042) + 5*sin(z*.096)
    const basin = 45 * sin(z*.014) + 72 * cos(z*.025+side) + side * z * .18
    const section = layers.map((height, j): Point => {
      const width = 211 + height * 1.05 + (height>24 ? (height-24)*1.4 : 0)
      const distance = width + wave + 17*model.random() + Math.min(1,Math.max(0, -z/300))*basin
      const elevation = height + (3+Math.max(height,0)*.21)*(model.random()-.5) + Math.max(0,height-26) * .27*sin(z*.024+side)
      const point: Point = [side*(j===layers.length-1 ? 1400 : distance),elevation,z+model.random()*13]
      if (previous.length && height > 24 && j < layers.length-1 && model.random()<.64) {
        const size = 7 + model.random() * 11
        const crown = model.random() < .4 ? 0x83975d : 0x487765
        if (z > -620 && z < 390 && Math.abs(point[0]) < 535) acacia(model,point,size,crown)
      }
      return point
    })
    if (previous.length) {
      for (let j=0; j<section.length-1; j++) {
        model.quad(previous[j],section[j],section[j+1],previous[j+1],tints[j],.68+.47*model.random())
      }
    }
    previous = section
  }
}

export function buildLandscape() {
  const model = new Landscape()
  arch(model)
  bank(model,-1)
  bank(model,1)
  powerLines(model,-1)
  powerLines(model,1)
  return model.finish()
}
