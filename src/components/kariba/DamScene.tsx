import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { useEffect, useMemo, useRef, useState, type RefObject } from "react"
import { DoubleSide, MathUtils, Vector3, type Mesh } from "three"
import { buildLandscape, heightOf, tailwater, wall } from "./landscape"
import { minimum, maximum } from "./levels"
import { fragmentShader, vertexShader } from "./water"
import styles from "./KaribaExplorer.module.css"

type SceneProps = {
  level: number
  active: boolean
  onReady: (state: boolean) => void
  onFailure: (state: boolean) => void
}

type Markers = RefObject<SVGSVGElement | null>

function World({ level, markers, onReady, onFailure }: SceneProps & { markers: Markers }) {
  const terrain = useMemo(() => buildLandscape(), [])
  const [initial] = useState(() => heightOf(level))
  const projected = useRef(new Vector3())
  const water = useRef<Mesh>(null)
  const gl = useThree(s => s.gl)
  const invalidate = useThree(s => s.invalidate)
  const yaw = useRef(.32)

  useEffect(() => () => terrain.dispose(), [terrain])
  useEffect(() => invalidate(), [invalidate, level])

  useEffect(() => {
    const canvas = gl.domElement
    const failed = () => onFailure(true)
    const change = (angle: number) => {
      yaw.current = MathUtils.clamp(angle, -.56, .56)
      invalidate()
    }
    let origin = 0
    const start = (e: PointerEvent) => {
      if (e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      origin = yaw.current + e.clientX * .004
    }
    const move = (e: PointerEvent) => {
      if (canvas.hasPointerCapture(e.pointerId)) change(origin - e.clientX * .004)
    }
    const rotate = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") change(yaw.current + .1)
      else if (event.key === "ArrowLeft") change(yaw.current - .1)
      else if (event.key === "Home") change(.32)
      else return
      event.preventDefault()
    }
    canvas.setAttribute("tabindex", "0")
    canvas.setAttribute("aria-label", "Kariba Dam. Drag or use the left and right arrow keys to rotate. Home resets the view.")
    canvas.addEventListener("webglcontextlost", failed)
    canvas.addEventListener("pointerdown", start)
    canvas.addEventListener("pointermove", move)
    canvas.addEventListener("keydown", rotate)
    const firstFrame = requestAnimationFrame(() => onReady(true))
    return () => {
      cancelAnimationFrame(firstFrame)
      canvas.removeEventListener("webglcontextlost", failed)
      canvas.removeEventListener("pointerdown", start)
      canvas.removeEventListener("pointermove", move)
      canvas.removeEventListener("keydown", rotate)
    }
  }, [gl, invalidate, onFailure, onReady])

  useFrame(({ camera, size }, delta) => {
    if (!water.current || !markers.current) return
    const target = heightOf(level)
    const lake = water.current.position
    if (Math.abs(lake.y - target) > .01) {
      lake.y = MathUtils.damp(lake.y, target, 17, Math.min(delta, .05))
      invalidate()
    } else lake.y = target

    camera.position.set(900 * Math.sin(yaw.current), 444, 900 * Math.cos(yaw.current))
    camera.lookAt(0, -17, 0)
    camera.zoom = Math.min(size.width / 850, size.height / 365)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()

    const annotation = markers.current
    const point = projected.current
    const mark = (i: number, y: number, ratio: number) => {
      const arcPoint = (s: number) => {
        point.fromArray(wall(s, y)).project(camera)
        point.x = (point.x + 1) * size.width / 2
        point.y = (1 - point.y) * size.height / 2
        return point.x + " " + point.y
      }
      const end = i === 1 ? 133 : 152
      const band = `M${arcPoint(65)}L${arcPoint(85)}L${arcPoint(105)}L${arcPoint(120)}L${arcPoint(end)}`
      const { x: x1, y: y1 } = point
      const x2 = size.width - 122
      const y2 = size.height * ratio
      const group = annotation.children[i]
      group.children[0].setAttribute("d", `${band}H${x1+10}L${x2-12} ${y2}H${x2}`)
      group.children[1].setAttribute("cx", String(x1))
      group.children[1].setAttribute("cy", String(y1))
    }
    mark(0, heightOf(maximum), .31)
    mark(1, lake.y, .5)
    mark(2, heightOf(minimum), .69)
  })

  return (
    <>
      <hemisphereLight args={["#dbebff", "#848da3", 1.8]} />
      <directionalLight color="#ffe3bc" position={[-330,520,236]} intensity={2.55}
        castShadow shadow-autoUpdate={false} shadow-needsUpdate={true}
        shadow-mapSize={[1024,1024]} shadow-normalBias={1}
        shadow-camera-left={-450} shadow-camera-right={450} shadow-camera-top={380}
        shadow-camera-bottom={-380} shadow-camera-near={20} shadow-camera-far={1300} />
      <fog attach="fog" args={["#7297ad", 1010, 1680]} />
      <mesh geometry={terrain} castShadow receiveShadow>
        <meshLambertMaterial vertexColors side={DoubleSide} />
      </mesh>
      <mesh ref={water} rotation-x={-Math.PI/2} position-y={initial} position-z={-325}>
        <planeGeometry args={[1200,900]} />
        <shaderMaterial vertexShader={vertexShader} fragmentShader={fragmentShader} />
      </mesh>
      <mesh rotation-x={-Math.PI/2} position-y={tailwater} position-z={215}>
        <planeGeometry args={[580,500]} />
        <shaderMaterial vertexShader={vertexShader} fragmentShader={fragmentShader} />
      </mesh>
    </>
  )
}

export default function DamScene(props: SceneProps) {
  const markers = useRef<SVGSVGElement>(null)
  return (
    <div className={styles.drag}>
      <Canvas orthographic flat shadows="percentage" frameloop={props.active ? "demand" : "never"} dpr={[1,1.5]}
        camera={{near:1,far:2800}} gl={{powerPreference:"low-power",antialias:true}}>
        <World {...props} markers={markers} />
      </Canvas>
      <svg className={styles.guides} ref={markers} width="100%" height="100%" aria-hidden="true">
        {["#e7f2f5", "#62e5ff", "#ffbf6b"].map((color, i) => (
          <g key={color}>
            <path fill="none" stroke={color} strokeWidth="1.5" strokeDasharray={i===1 ? undefined : "5 3"} />
            <circle r="4" fill={color} stroke="#0d1b2c" strokeWidth="1.5" />
          </g>
        ))}
      </svg>
      <span className={styles.tag} style={{top:"31%"}}>Maximum<b>{maximum.toFixed(2)} m</b></span>
      <span className={styles.tag} style={{top:"50%",color:"#62e5ff"}}>Lake level<b>{props.level.toFixed(2)} m</b></span>
      <span className={styles.tag} style={{top:"69%",color:"#ffbf6b"}}>Dead storage<b>{minimum.toFixed(2)} m</b></span>
      <span className={styles.hint}>Drag to rotate</span>
    </div>
  )
}
