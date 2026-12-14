import { describe, expect, it } from 'vitest'
import { Rng } from '../../data/rng'
import {
  HOURS,
  checkBooking,
  checkSlip,
  makeCall,
  periodOf,
  slotKey,
  type BookingCall,
} from './scenarios'

describe('multitasking scenarios', () => {
  it('always leaves an open slot that matches a booking request', () => {
    const rng = new Rng(9)
    for (let i = 0; i < 300; i++) {
      const c = makeCall(rng)
      if (c.kind !== 'book') continue
      const open = HOURS.filter((h) => periodOf(h) === c.period && !c.booked[slotKey(c.day, h)])
      expect(open.length).toBeGreaterThan(0)
    }
  })
  it('only uses fictional 555 numbers', () => {
    const rng = new Rng(3)
    for (let i = 0; i < 100; i++) expect(makeCall(rng).phone).toMatch(/^\d{3}-555-01\d\d$/)
  })
  it('checks message slips', () => {
    const c = makeCall(new Rng(1))
    expect(
      checkSlip(c, {
        name: `${c.first} ${c.last}`,
        phone: c.phone.replace(/-/g, ''),
        message: 'call back',
      }).correct,
    ).toBe(true)
    expect(checkSlip(c, { name: c.first, phone: c.phone, message: 'call back' }).correct).toBe(
      false,
    )
  })
  it('checks bookings', () => {
    const rng = new Rng(5)
    let c = makeCall(rng)
    while (c.kind !== 'book') c = makeCall(rng)
    const call = c as BookingCall
    const h = HOURS.find((x) => periodOf(x) === call.period && !call.booked[slotKey(call.day, x)])!
    const good = {
      slot: slotKey(call.day, h),
      name: `${call.first} ${call.last}`,
      phone: call.phone,
      type: call.visit,
    }
    expect(checkBooking(call, good).correct).toBe(true)
    const wrongDay = call.day === 'Monday' ? 'Tuesday' : 'Monday'
    expect(checkBooking(call, { ...good, slot: slotKey(wrongDay, h) }).correct).toBe(false)
  })
})
