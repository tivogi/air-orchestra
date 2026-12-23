import { expect, test } from 'vitest'
import { FIST_AT, readHand, shape, type Spot } from '../src/gestures/hand-shape.ts'
import fixture from './hand-shape.fixture.json'

const hands = fixture.hands as unknown as Spot[][]

test('the page and the training give the same answer for the same hand', () => {
  hands.forEach((hand, i) => {
    const answer = readHand(hand)
    expect(answer.fist).toBeCloseTo(fixture.chance[i]![1]!, 3)
    expect(answer.open).toBeCloseTo(fixture.chance[i]![2]!, 3)
  })
})

test('moving, turning, mirroring or stretching the picture changes nothing', () => {
  const turn = (a: number) => ([x, y]: Spot): Spot => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
  const changes: ((p: Spot) => Spot)[] = [
    ([x, y]) => [x + 3, y - 2], turn(1.1), ([x, y]) => [-x, y], ([x, y]) => [x * 16 / 9, y], ([x, y]) => [x * 0.2, y * 0.2],
  ]
  for (const hand of hands) {
    const before = shape(hand)
    for (const change of changes) shape(hand.map(change)).forEach((value, i) => expect(value).toBeCloseTo(before[i]!, 4))
  }
})

test('a hand seen exactly from its edge gives numbers, not errors', () => {
  const flat = Array.from({ length: 21 }, (_, i): Spot => [i / 21, 0.5])
  const { fist } = readHand(flat)
  expect(Number.isFinite(fist)).toBe(true)
  expect(FIST_AT).toBeGreaterThan(0.5)
})
