import { describe, expect, it } from 'vitest'
import { parseClients } from './clients.js'

const sharedSmtp = `
clients:
  - id: shop
    name: Shop
    domains: [shop.test]
    smtp: &smtp
      host: smtp.shop.test
      port: 465
      secure: true
      user: forms@shop.test
      pass_env: SMTP_PASS_SHOP
    from: { name: Shop, email: no-reply@shop.test }
    to: info@shop.test
  - id: support
    name: Support
    domains: [support.shop.test]
    smtp: *smtp
    from: { name: Support, email: no-reply@shop.test }
    to: support@shop.test
`

describe('parseClients', () => {
  it('toma la contraseña SMTP de la variable que nombra cada cliente', () => {
    const clients = parseClients(sharedSmtp, { SMTP_PASS_SHOP: 'synthetic' })

    expect(clients.map(({ id, smtp }) => [id, smtp])).toEqual(
      ['shop', 'support'].map((id) => [
        id,
        { host: 'smtp.shop.test', port: 465, secure: true, user: 'forms@shop.test', pass: 'synthetic' },
      ]),
    )
  })

  it.each([{}, { SMTP_PASS_SHOP: '' }])('rechaza una variable ausente o vacía', (environment) => {
    expect(() => parseClients(sharedSmtp, environment)).toThrow('shop: la variable SMTP_PASS_SHOP no está definida')
  })

  it('rechaza una contraseña escrita en el YAML sin mostrarla', () => {
    const raw = sharedSmtp.replace('pass_env: SMTP_PASS_SHOP', 'pass: written-here')

    expect(() => parseClients(raw, {})).toThrow(/^\[clients\] shop: falta smtp\.pass_env en clients\.yaml$/)
  })
})
