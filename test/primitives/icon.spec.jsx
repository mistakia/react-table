import '../helpers/resolve-src-imports.js' // must precede any #src/* component import
import { describe, it, afterEach } from 'mocha'
import { expect } from 'chai'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import fs from 'fs'
import path from 'path'

import Icon, { glyphs } from '../../src/primitives/icon/index.js'

const src_dir = path.resolve(__dirname, '../../src')

let _containers = []

const render = async (element) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  _containers.push(container)
  const root = createRoot(container)
  container._react_root = root
  await act(async () => {
    root.render(element)
  })
  return container
}

afterEach(async () => {
  for (const c of _containers) {
    await act(async () => {
      c._react_root.unmount()
    })
    c.remove()
  }
  _containers = []
})

const list_source_files = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return list_source_files(full)
    return /\.(js|jsx|mjs)$/.test(entry.name) ? [full] : []
  })

describe('Icon', () => {
  it('renders a known glyph as an inline svg', async () => {
    const container = await render(<Icon name='keyboard-arrow-down' />)
    const svg = container.querySelector('svg')
    expect(svg).to.not.equal(null)
    expect(svg.getAttribute('viewBox')).to.equal('0 0 24 24')
    expect(svg.getAttribute('fill')).to.equal('currentColor')
    expect(svg.getAttribute('aria-hidden')).to.equal('true')
    expect(svg.getAttribute('class')).to.equal('rt-icon')
    const paths = svg.querySelectorAll('path')
    expect(paths.length).to.equal(glyphs['keyboard-arrow-down'].length)
    expect(paths[0].getAttribute('d')).to.equal(
      glyphs['keyboard-arrow-down'][0]
    )
  })

  it('adds the small modifier and a consumer className', async () => {
    const container = await render(
      <Icon name='close' small className='extra' />
    )
    expect(container.querySelector('svg').getAttribute('class')).to.equal(
      'rt-icon rt-icon--small extra'
    )
  })

  it('renders nothing and logs for an unknown name', async () => {
    const errors = []
    const original = console.error
    console.error = (...args) => errors.push(args.join(' '))
    let container
    try {
      container = await render(<Icon name='no-such-glyph' />)
    } finally {
      console.error = original
    }
    expect(container.innerHTML).to.equal('')
    expect(errors.some((e) => e.includes('no-such-glyph'))).to.equal(true)
  })

  it('has a glyph for every <Icon name= used in src', () => {
    const missing = []
    const icon_tag =
      /<Icon\b[^>]*?\bname=(?:'([^']+)'|"([^"]+)"|\{\s*'([^']+)'\s*\}|\{\s*"([^"]+)"\s*\})/g
    for (const file of list_source_files(src_dir)) {
      const text = fs.readFileSync(file, 'utf8')
      for (const match of text.matchAll(icon_tag)) {
        const name = match[1] || match[2] || match[3] || match[4]
        if (!glyphs[name])
          missing.push(`${path.relative(src_dir, file)}: ${name}`)
      }
    }
    expect(missing).to.deep.equal([])
  })
})
