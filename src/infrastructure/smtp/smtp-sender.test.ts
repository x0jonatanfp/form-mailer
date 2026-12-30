import { describe, it, expect, vi } from 'vitest'

const sendMail = vi.fn(async () => ({}))
vi.mock('nodemailer', () => ({ default: { createTransport: vi.fn(() => ({ sendMail })) } }))

const { SmtpSender } = await import('./smtp-sender.js')

const client = {
  id: 'acme',
  name: 'Acme',
  domains: ['acme.test'],
  smtp: { host: 'smtp.acme.test', port: 465, secure: true, user: 'u', pass: 'p' },
  from: { name: 'Acme', email: 'web@acme.test' },
  to: 'info@acme.test',
}

describe('SmtpSender', () => {
  it('envía siempre al destinatario configurado del cliente', async () => {
    const data = { client_id: 'acme', to: 'victima@example.com', from_name: 'A', from_email: 'a@example.com', subject: 's', message: 'm' }

    const result = await new SmtpSender().send(data as never, client)

    expect(result.success).toBe(true)
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: 'info@acme.test' }))
  })

  it.each(['default', 'gmcshocks', undefined])('no deja colar HTML del formulario en el correo (plantilla %s)', async (template) => {
    sendMail.mockClear()
    const data = {
      client_id: 'acme',
      from_name: '<img src="https://espia.test/x.png">',
      from_email: 'a@example.com',
      phone: '<b>600</b>',
      subject: "it's",
      message: 'Hola {{from_email}} <a href="https://falso.test">entra</a> & $& adiós',
    }

    await new SmtpSender().send(data, { ...client, template })

    const { html, text } = (sendMail.mock.calls as unknown as [{ html: string; text: string }][])[0]![0]
    expect(html).not.toContain('espia.test/x.png">')
    expect(html).not.toContain('<a href="https://falso.test"')
    expect(html).not.toContain('<b>600</b>')
    expect(html).toContain('Hola {{from_email}} &lt;a href=&quot;https://falso.test&quot;&gt;entra&lt;/a&gt; &amp; $&amp; adiós')
    expect(text).toContain(data.message)
  })

  it('responde a quien escribe aunque su nombre lleve signos de correo', async () => {
    sendMail.mockClear()
    await new SmtpSender().send({ client_id: 'acme', from_name: 'Ana <otra@example.com>', from_email: 'ana@example.com', subject: 's', message: 'm' }, client)

    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ replyTo: { name: 'Ana <otra@example.com>', address: 'ana@example.com' } }))
  })
})
