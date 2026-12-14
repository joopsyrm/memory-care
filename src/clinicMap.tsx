import type { clinics } from './contacts'
import { clinicPlans } from './clinicPlans'
import './clinicMap.css'

type Clinic = (typeof clinics)[number]
type Label = [x: number, y: number, rotation: number, street: string]
const labels: Record<keyof typeof clinicPlans, Label[]> = {
  bekhtereva: [
    [-93, 14, -54, 'ул. Бехтерева'],
    [-152, 134, 0, 'пл. Бехтерева'],
  ],
  pavlova: [
    [0, -132, -3, 'Аптекарская наб.'],
    [142, 20, 25, 'ул. Акад. Павлова'],
  ],
  popova: [
    [-30, 29, 4, 'ул. Профессора Попова'],
    [-184, -34, -71, 'пр. Медиков'],
    [112, -60, -77, 'Аптекарский пр.'],
  ],
}

// Each local plan is projected around the address in contacts.ts. Its origin
// (0,0) is the same point used for the interactive Yandex placemark.
export function ClinicMap({ clinic }: { clinic: Clinic }) {
  const { plan, address } = clinic
  const data = clinicPlans[plan]
  const number = address.split('д. ').at(-1)
  return (
    <figure className="clinic-map">
      <svg viewBox="-250 -165 500 330" role="img" aria-label={'Флажок на схеме по адресу ' + address}>
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d={data.parks} className="map-park" />
          <path d={data.buildings} className="map-blocks" strokeWidth="1.25" />
          <g fill="none" className="map-streets">
            <path d={data.paths} strokeWidth="2.3" strokeDasharray="4 4" opacity=".8" />
            <path d={data.service} strokeWidth="5" />
            <path d={data.roads} strokeWidth="14" />
            <path d={data.avenues} strokeWidth="17" />
          </g>
        </g>
        <g
          className="map-labels"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="21"
          fontWeight="550"
          strokeWidth="6"
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {labels[plan].map(([x, y, a, name]) => (
            <text key={name} transform={'translate(' + x + ' ' + y + ') rotate(' + a + ')'}>
              {name}
            </text>
          ))}
        </g>
        <g className="clinic-flag" strokeLinejoin="round" strokeLinecap="round">
          <circle r="23" fill="var(--map-ink)" opacity=".15" />
          <path d="M0 0V-87" stroke="var(--btntext)" strokeWidth="11" />
          <path d="M0 0V-87" stroke="var(--action)" strokeWidth="6" />
          <path
            d="M0 -84H80L65 -59L80 -34H0Z"
            fill="var(--action)"
            stroke="var(--btntext)"
            strokeWidth="3.5"
          />
          <path d="M7 -78V-40" stroke="var(--btntext)" strokeWidth="4" />
          <text
            x="37"
            y="-58"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="29"
            fontWeight="700"
            fill="var(--btntext)"
          >
            {number}
          </text>
          <circle r="9" fill="var(--action)" stroke="var(--btntext)" strokeWidth="4" />
        </g>
      </svg>
    </figure>
  )
}
