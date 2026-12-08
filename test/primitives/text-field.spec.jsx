import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act, createRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

import TextField from '../../src/primitives/text-field/index.js'

let _roots = []

const render = async (element) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  _roots.push({ root, container })
  await act(async () => root.render(element))
  return container
}

afterEach(async () => {
  for (const { root, container } of _roots) {
    await act(async () => root.unmount())
    container.remove()
  }
  _roots = []
})

// React tracks an input's value through the prototype setter, so a test sets
// it there and then dispatches the event React listens for.
const type_into = async (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(input),
    'value'
  ).set
  await act(async () => {
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('TextField primitive', () => {
  it('wires the label, helper text and error state to the input', async () => {
    const container = await render(
      <TextField label='Name' helper_text='Required' error />
    )
    const input = container.querySelector('input')
    const label = container.querySelector('label')
    expect(label.getAttribute('for')).to.equal(input.id)
    expect(input.getAttribute('aria-invalid')).to.equal('true')
    const help = container.querySelector('.rt-text-field__help')
    expect(input.getAttribute('aria-describedby')).to.equal(help.id)
    expect(
      container.firstChild.classList.contains('rt-text-field--small')
    ).to.equal(true)
  })

  it('fires onChange with the typed value', async () => {
    const values = []
    function Controlled() {
      const [value, set_value] = useState('')
      return (
        <TextField
          value={value}
          onChange={(event) => {
            values.push(event.target.value)
            set_value(event.target.value)
          }}
        />
      )
    }
    const container = await render(<Controlled />)
    const input = container.querySelector('input')
    await type_into(input, 'abc')
    expect(values).to.deep.equal(['abc'])
    expect(input.value).to.equal('abc')
  })

  it('renders a number-typed input and passes number props through', async () => {
    const values = []
    const container = await render(
      <TextField
        type='number'
        min={0}
        step={0.5}
        defaultValue='1'
        onChange={(event) => values.push(Number(event.target.value))}
      />
    )
    const input = container.querySelector('input')
    expect(input.getAttribute('type')).to.equal('number')
    expect(input.getAttribute('step')).to.equal('0.5')
    await type_into(input, '2.5')
    expect(values).to.deep.equal([2.5])
  })

  it('renders adornments inside the box and reaches the input by input_ref', async () => {
    const input_ref = createRef()
    const root_ref = createRef()
    const container = await render(
      <TextField
        ref={root_ref}
        input_ref={input_ref}
        start_adornment={<span className='start'>$</span>}
        end_adornment={<span className='end'>x</span>}
      />
    )
    const box = container.querySelector('.rt-text-field__box')
    expect(box.querySelector('.start')).to.not.equal(null)
    expect(box.querySelector('.end')).to.not.equal(null)
    expect(input_ref.current).to.equal(container.querySelector('input'))
    expect(root_ref.current).to.equal(container.firstChild)
  })

  it('renders a textarea when multiline and disables the control', async () => {
    const container = await render(<TextField multiline disabled />)
    const textarea = container.querySelector('textarea')
    expect(textarea).to.not.equal(null)
    expect(textarea.disabled).to.equal(true)
  })
})
