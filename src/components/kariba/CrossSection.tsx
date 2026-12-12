import { useId } from "react"
import { maximum, minimum, operatingFraction } from "./levels"
import styles from "./KaribaExplorer.module.css"

const high = 134
const low = 326

export default function CrossSection({ level }: { level: number }) {
  const uid = useId()
  const line = Math.max(112, Math.min(398, low - operatingFraction(level) * (low - high)))
  const water = "url(#" + uid + "-lake)"
  const wall = "url(#" + uid + "-wall)"

  return (
    <div className={styles.section} role="img"
      aria-label={`Kariba Dam section. Water level ${level.toFixed(2)} m. Minimum ${minimum} m. Maximum ${maximum} m.`}>
      <svg width="100%" height="100%" viewBox="0 0 800 420" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={uid + "-lake"} x2="0" y2="1">
            <stop stopColor="#1f9fcc" />
            <stop offset=".4" stopColor="#085987" />
            <stop offset="1" stopColor="#0a2b46" />
          </linearGradient>
          <linearGradient id={uid + "-wall"} x2="1" y2="1">
            <stop stopColor="#e1e6de" />
            <stop offset=".34" stopColor="#9cb7bd" />
            <stop offset=".93" stopColor="#445c6a" />
          </linearGradient>
          <pattern id={uid + "-hatch"} width="9" height="9" patternUnits="userSpaceOnUse">
            <path d="M0 9 9 0" stroke="#6e97ae" opacity=".35" />
          </pattern>
          <pattern id={uid + "-ripples"} width="180" height="32" patternUnits="userSpaceOnUse">
            <path d="M8 4h20m15 0h7m48 6h34m18 0h26M21 19h31m8 0h7m10 6h44m24 2h12" stroke="#baeefd" opacity=".34" />
          </pattern>
          <pattern id={uid + "-concrete"} width="13" height="43" patternUnits="userSpaceOnUse">
            <path d="M0 0h13v43" stroke="#344c5d" strokeWidth="1.5" opacity=".55" fill="none" />
          </pattern>
        </defs>
        <path fill="#213748" d="M0 140 113 88 190 130 261 76 325 109 421 62 511 106 596 76 685 93 730 56 800 76V420H0Z" />
        <path fill="#29495b" d="M0 171 125 146 265 110 301 126 348 114 466 172 531 134 582 151 636 109 705 133 800 82V420H0Z" />
        <path fill="#152835" d="M0 141 91 186 157 155 209 160 298 133 359 144 449 207 516 163 624 237 724 127 800 98V420H0Z" />
        <path fill={water} d={`M0 ${line}H460V420H0Z`} />
        <path fill={`url(#${uid}-ripples)`} d={`M0 ${line}H460V${line+52}H0Z`} />
        <path fill="none" stroke="#7494a8" strokeWidth="1.7" d="M633 307 652 185 671 307 639 259 658 219 646 219 665 259 633 307M639 259H665M631 236H673M637 211H667M631 236Q723 274 800 210M637 211Q721 241 800 190M652 185Q723 215 800 174" />
        <path fill="#263f4a" d="M558 339 611 322 665 276 699 271 756 176 800 160V420H520Z" />
        <path fill="#365761" d="M596 320 665 278 696 264 725 260 750 217 800 189V420H630Z" />
        <path fill="#34505c" d="M523 350 604 325 689 323 733 293 754 295 800 254V420H520Z" />
        <path fill="#203645" d="M511 374 625 363 702 339 758 348 800 320V420H520Z" />
        <path fill="#08749d" d="M510 373H800V420H510Z" />
        <path fill="none" stroke="#6dc6e6" strokeWidth="2" d="M510 373H800" />
        <path fill="#243b46" d="M457 109H518L513 180Q510 295 616 395H495Z" />
        <path fill={wall} d="M410 109H474L465 193Q458 309 562 395H449Q408 279 410 109Z" />
        <path fill={`url(#${uid}-concrete)`} d="M410 109H474L465 193Q458 309 562 395H449Q408 279 410 109Z" />
        <path fill="none" stroke="#bdd3d6" strokeWidth="2" d="M474 109L465 193Q458 309 562 395" opacity=".75" />
        <path fill="#213647" d="M410 109H474L472 124H410Z" />
        <path fill="#c9d7d7" d="M398 102H530V111H398Z" />
        <path fill="#677e85" d="M465 102H530V111H465Z" />
        <path fill="none" stroke="#a2b8bd" strokeWidth="2" d="M401 103V91H529V103 M426 91V103 M451 91V103 M476 91V103 M501 91V103" />
        <path fill="none" stroke="#f0ad5b" strokeWidth="4" d="M407 102V68H466V102 M407 83 425 68M466 83 448 68 M401 64H473" />
        <path fill="#bf8341" d="M444 52H463V63H444Z" />
        <path fill="#6f848f" d="M443 51H464V54H443Z" />
        <path stroke="#2d4857" strokeWidth="2" d="M436 72V92M431 91H441" />
        <path fill="none" stroke="#a4b6c5" opacity=".85" strokeDasharray="7 6" d={`M0 ${high}H411`} />
        <path fill={`url(#${uid}-hatch)`} d={`M0 ${low}H430L450 396H0Z`} />
        <path fill="#10202c" d="M0 364 53 381 119 372 205 397 272 380 356 396 405 388 525 395 615 389 659 399 800 384V420H0Z" />
        <path stroke="#ffbf6b" strokeWidth="1.8" strokeDasharray="7 5" d={`M0 ${low}H445`} />
        <path stroke="#c4f3fc" strokeWidth="3" d={`M0 ${line}H432`} />
        <path stroke="#c4f3fc" strokeWidth="1.5" d={`M432 ${line}H800`} />
        <circle fill="#62e5ff" stroke="#142d39" strokeWidth="2" cx="430" cy={line} r="5" />
        <g stroke="#f3f7fa" fill="none" opacity=".55">
          {Array.from({ length: 14 }, (_, i) => {
            const y = low - i * (low - high) / 13
            return <path key={i} d={`M400 ${y}h${i % 5 === 0 ? -21 : -10}`} />
          })}
        </g>
      </svg>
      <span className={styles.high}>Maximum <b>{maximum.toFixed(2)} m</b></span>
      <span className={styles.low}>Minimum <b>{minimum.toFixed(2)} m</b></span>
      <span className={styles.dead}>Dead storage</span>
      <span className={styles.surface} style={{top: line / 4.2 + "%"}}><b>{level.toFixed(2)} m</b></span>
    </div>
  )
}
