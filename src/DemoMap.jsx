import { useState } from 'react'

/**
 * DemoMap — static illustrative SVG map for the CareWell home-visit platform.
 *
 * IMPORTANT: This is a DESIGN MOCKUP only.
 * - No real map API is used.
 * - No GPS or geolocation permissions are requested.
 * - No live tracking or real coordinates are collected or transmitted.
 * - All names and locations are entirely fictional.
 */

const DEMO_PROFESSIONALS = [
  { id: 1, x: 38, y: 32, name: 'Dr. Elena Vance', spec: 'General Medicine', color: '#00a86b' },
  { id: 2, x: 62, y: 24, name: 'Nurse Marcus Reed', spec: 'Wound Care & Nursing', color: '#0284c7' },
  { id: 3, x: 55, y: 55, name: 'Sarah Chen, DPT', spec: 'Physiotherapy', color: '#7c3aed' },
  { id: 4, x: 75, y: 42, name: 'Dr. Michael Adebayo', spec: 'Pediatrics', color: '#d97706' },
]

const DEMO_PATIENT = { x: 50, y: 68, label: 'Sample Patient Location' }

export default function DemoMap({ compact = false }) {
  const [tooltip, setTooltip] = useState(null)

  const height = compact ? 260 : 380

  return (
    <div className="demo-map-wrapper" style={{ position: 'relative' }}>
      {/* Disclaimer */}
      <div className="demo-map-disclaimer">
        📍 Demo map — illustrative locations only. No real data or GPS is used.
      </div>

      <div className="demo-map-container" style={{ height }}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{ width: '100%', height: '100%', display: 'block' }}
          aria-label="Illustrative demo map showing fictional healthcare professional locations"
          role="img"
        >
          {/* Map background */}
          <rect x="0" y="0" width="100" height="100" fill="#f0faf5" />

          {/* City blocks */}
          <rect x="8" y="8" width="18" height="14" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="30" y="8" width="22" height="12" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="56" y="8" width="20" height="14" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="80" y="8" width="14" height="12" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />

          <rect x="8" y="28" width="12" height="18" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="68" y="28" width="14" height="16" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="84" y="26" width="10" height="12" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />

          <rect x="8" y="52" width="16" height="16" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="28" y="52" width="14" height="18" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="68" y="52" width="16" height="14" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="86" y="50" width="10" height="16" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />

          <rect x="8" y="74" width="20" height="14" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="34" y="76" width="14" height="12" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="54" y="74" width="18" height="14" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />
          <rect x="76" y="72" width="18" height="16" rx="1" fill="#e6f7f0" stroke="#b2dfce" strokeWidth="0.3" />

          {/* Major roads - horizontal */}
          <rect x="0" y="22" width="100" height="4" fill="#ffffff" stroke="#c8e6d8" strokeWidth="0.2" />
          <rect x="0" y="47" width="100" height="3.5" fill="#ffffff" stroke="#c8e6d8" strokeWidth="0.2" />
          <rect x="0" y="70" width="100" height="3" fill="#ffffff" stroke="#c8e6d8" strokeWidth="0.2" />

          {/* Major roads - vertical */}
          <rect x="24" y="0" width="4" height="100" fill="#ffffff" stroke="#c8e6d8" strokeWidth="0.2" />
          <rect x="50" y="0" width="3.5" height="100" fill="#ffffff" stroke="#c8e6d8" strokeWidth="0.2" />
          <rect x="66" y="0" width="3" height="100" fill="#ffffff" stroke="#c8e6d8" strokeWidth="0.2" />

          {/* Street labels */}
          <text x="14" y="21" fontSize="2.2" fill="#94a3b8" textAnchor="middle">Wellness Ave</text>
          <text x="50" y="46" fontSize="2.2" fill="#94a3b8" textAnchor="middle">Health Blvd</text>
          <text x="26" y="38" fontSize="2" fill="#94a3b8" textAnchor="middle" transform="rotate(-90 26 38)">Clinic St</text>
          <text x="69" y="38" fontSize="2" fill="#94a3b8" textAnchor="middle" transform="rotate(-90 69 38)">Care Rd</text>

          {/* Decorative route line from patient to nearest professional */}
          <polyline
            points={`${DEMO_PATIENT.x},${DEMO_PATIENT.y} ${DEMO_PATIENT.x},47 51.75,47 51.75,32 38,32`}
            fill="none"
            stroke="#00a86b"
            strokeWidth="0.6"
            strokeDasharray="1.5,1"
            opacity="0.6"
          />

          {/* Park / green area */}
          <ellipse cx="50" cy="38" rx="5" ry="4" fill="#b2dfce" opacity="0.5" />
          <text x="50" y="39.5" fontSize="2.5" textAnchor="middle">🌿</text>

          {/* Professional markers */}
          {DEMO_PROFESSIONALS.map(p => (
            <g
              key={p.id}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setTooltip(p)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => setTooltip(tooltip?.id === p.id ? null : p)}
            >
              {/* Shadow */}
              <circle cx={p.x} cy={p.y + 1.2} r="2.8" fill="rgba(0,0,0,0.12)" />
              {/* Pin circle */}
              <circle cx={p.x} cy={p.y} r="2.8" fill={p.color} stroke="#ffffff" strokeWidth="0.6" />
              {/* Medical cross icon */}
              <text x={p.x} y={p.y + 0.8} fontSize="2.8" textAnchor="middle" fill="#fff" fontWeight="bold">+</text>
            </g>
          ))}

          {/* Patient marker */}
          <g>
            <circle cx={DEMO_PATIENT.x} cy={DEMO_PATIENT.y + 1.2} r="2.5" fill="rgba(0,0,0,0.12)" />
            <circle cx={DEMO_PATIENT.x} cy={DEMO_PATIENT.y} r="2.5" fill="#ef4444" stroke="#ffffff" strokeWidth="0.6" />
            <text x={DEMO_PATIENT.x} y={DEMO_PATIENT.y + 0.9} fontSize="2.5" textAnchor="middle" fill="#fff">●</text>
          </g>
        </svg>

        {/* Tooltip */}
        {tooltip && (
          <div
            className="demo-map-tooltip"
            style={{
              left: `calc(${tooltip.x}% + 10px)`,
              top: `calc(${tooltip.y * (height / 100)}px - 20px)`,
            }}
          >
            <div className="demo-map-tooltip-name">{tooltip.name}</div>
            <div className="demo-map-tooltip-spec">{tooltip.spec}</div>
            <div className="demo-map-tooltip-note">Fictional demo marker</div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="demo-map-legend">
        <div className="demo-map-legend-item">
          <span className="demo-map-dot" style={{ background: '#00a86b' }}>+</span>
          Healthcare Professional (demo)
        </div>
        <div className="demo-map-legend-item">
          <span className="demo-map-dot" style={{ background: '#ef4444' }}>●</span>
          Sample Patient Location (demo)
        </div>
        <div className="demo-map-legend-item">
          <span className="demo-map-route" />
          Illustrative Route (demo)
        </div>
      </div>
    </div>
  )
}
