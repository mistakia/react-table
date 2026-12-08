import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

import RangeSlider from '../../src/primitives/range-slider/index.js'

let _roots = []

const render = async (element) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  _roots.push({ root, container })
  await act(async () => root.render(element))
  return { container, root }
}

afterEach(async () => {
  for (const { root, container } of _roots) {
    await act(async () => root.unmount())
    container.remove()
  }
  _roots = []
})

const slide = async (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(input),
    'value'
  ).set
  await act(async () => {
    setter.call(input, String(value))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('RangeSlider primitive', () => {
  it('renders one range input for a single value and reports a number', async () => {
    const seen = []
    const { container } = await render(
      <RangeSlider
        min={0}
        max={10}
        step={1}
        value={4}
        aria-label='Week'
        onChange={(event, value) => seen.push({ event, value })}
      />
    )
    const inputs = container.querySelectorAll('input[type="range"]')
    expect(inputs.length).to.equal(1)
    expect(inputs[0].getAttribute('aria-label')).to.equal('Week')
    expect(inputs[0].getAttribute('step')).to.equal('1')
    expect(container.querySelector('.rt-range-slider__track')).to.equal(null)
    await slide(inputs[0], 7)
    expect(seen.length).to.equal(1)
    expect(seen[0].value).to.equal(7)
    expect(seen[0].event.target).to.equal(inputs[0])
  })

  it('renders two inputs and the track for a pair and reports a pair', async () => {
    const seen = []
    const { container } = await render(
      <RangeSlider
        min={0}
        max={100}
        value={[20, 60]}
        onChange={(event, value) => seen.push(value)}
      />
    )
    const [lo, hi] = container.querySelectorAll('input[type="range"]')
    expect(lo.value).to.equal('20')
    expect(hi.value).to.equal('60')
    const track = container.querySelector('.rt-range-slider__track')
    expect(track.style.left).to.equal('20%')
    expect(track.style.width).to.equal('40%')
    await slide(lo, 30)
    await slide(hi, 80)
    expect(seen).to.deep.equal([
      [30, 60],
      [20, 80]
    ])
  })

  it('stops a thumb at the other so the pair never inverts', async () => {
    const seen = []
    const { container } = await render(
      <RangeSlider
        min={0}
        max={100}
        value={[20, 60]}
        onChange={(event, value) => seen.push(value)}
      />
    )
    const [lo, hi] = container.querySelectorAll('input[type="range"]')
    await slide(lo, 90)
    await slide(hi, 5)
    expect(seen).to.deep.equal([
      [60, 60],
      [20, 20]
    ])
  })
})
