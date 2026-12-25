import Package from 'kubai-icons-react/line/icons/package'
import Truck from 'kubai-icons-react/line/icons/truck'
import { icon } from './icons'
import s from './parcel.module.css'

export const parcelViews = ['Icon', 'Status', 'Card'] as const

export function ParcelView({ view }: { view: (typeof parcelViews)[number] }) {
  const Glyph = view === 'Icon' ? Package : Truck
  return (
    <span className={s.parcel}>
      <Glyph {...icon} size="1.65em" trigger="none" />
      {view === 'Status' && 'In transit'}
      {view === 'Card' && (
        <span className={s.details}>
          <strong>Out for delivery</strong>
          <span>
            Today, <span className="data">2–4 PM</span>
          </span>
          <span className={s.progress} aria-hidden="true" />
        </span>
      )}
    </span>
  )
}
