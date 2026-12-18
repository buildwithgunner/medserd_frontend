import test from 'node:test'
import assert from 'node:assert/strict'
import {
  resolvePatientOrigin,
  shouldAcceptGpsFix,
  enrichProfessionalsWithProximity,
} from '../src/utils/location.js'

test('resolvePatientOrigin enforces GPS -> pin -> profile -> geocoded precedence', () => {
  const gps = { lat: 8.8471, lng: 7.8776 }
  const pin = { lat: 9.0765, lng: 7.3986 }
  const user = { latitude: 9.1, lng: 7.4, longitude: 7.4 }
  const geocoded = { lat: 6.5244, lng: 3.3792 }

  assert.equal(resolvePatientOrigin({ gpsCoords: gps, pinCoords: pin, user, geocodedCoords: geocoded }).source, 'gps')
  assert.equal(resolvePatientOrigin({ pinCoords: pin, user, geocodedCoords: geocoded }).source, 'pin')
  assert.equal(resolvePatientOrigin({ user, geocodedCoords: geocoded }).source, 'profile')
  assert.equal(resolvePatientOrigin({ geocodedCoords: geocoded }).source, 'geocoded')
  assert.equal(resolvePatientOrigin({}), null)
})

test('shouldAcceptGpsFix filters worse-accuracy jumps and sub-10m stationary drift', () => {
  const tightFix = { lat: 9.0765, lng: 7.3986, accuracy: 20 }

  // Sub-10m stationary drift rejected
  assert.equal(
    shouldAcceptGpsFix(tightFix, { lat: 9.07652, lng: 7.39862, accuracy: 20 }),
    false
  )

  // Worse-accuracy jump (>2.5x when tight fix <= 60m) rejected
  assert.equal(
    shouldAcceptGpsFix(tightFix, { lat: 9.08, lng: 7.4, accuracy: 180 }),
    false
  )

  // Real movement (>10m) with good accuracy accepted
  assert.equal(
    shouldAcceptGpsFix(tightFix, { lat: 9.078, lng: 7.4, accuracy: 22 }),
    true
  )
})

test('enrichProfessionalsWithProximity sorts nearest clinician first', () => {
  const pros = [
    { id: 1, name: 'Abuja Clinician', user: { latitude: 9.0765, longitude: 7.3986 } },
    { id: 2, name: 'Keffi Clinician', user: { latitude: 8.85, longitude: 7.88 } },
  ]
  const ranked = enrichProfessionalsWithProximity(pros, { lat: 8.8471, lng: 7.8776 })
  assert.equal(ranked[0].id, 2)
  assert.equal(ranked[1].id, 1)
})
