import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as yaml from 'js-yaml'
import type { ClientConfig, SmtpConfig } from '../domain/entities/client-config.js'
import { logger } from '../infrastructure/logging/Logger.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const CONFIG_PATH = resolve(__dirname, '../../clients.yaml')

type ClientEntry = Omit<ClientConfig, 'smtp'> & {
  smtp: Omit<SmtpConfig, 'pass'> & { pass_env?: string }
}

export interface LoadedClients {
  map: Map<string, ClientConfig>
  count: number
}

export function parseClients(raw: string, environment: NodeJS.ProcessEnv): ClientConfig[] {
  const { clients } = yaml.load(raw) as { clients: ClientEntry[] }

  return clients.map((client) => {
    const { host, port, secure, user, pass_env: passEnv } = client.smtp
    if (!passEnv) {
      throw new Error(`[clients] ${client.id}: falta smtp.pass_env en clients.yaml`)
    }
    const pass = environment[passEnv]
    if (!pass) {
      throw new Error(`[clients] ${client.id}: la variable ${passEnv} no está definida`)
    }
    return { ...client, smtp: { host, port, secure, user, pass } }
  })
}

export function loadClients(): LoadedClients {
  const path = existsSync(CONFIG_PATH) ? CONFIG_PATH : resolve(__dirname, '../../clients.example.yaml')

  if (!existsSync(path)) {
    logger.error('[clients] No se encuentra clients.yaml', { path: CONFIG_PATH })
    process.exit(1)
  }

  const clients = parseClients(readFileSync(path, 'utf-8'), process.env)

  const map = new Map<string, ClientConfig>()
  for (const client of clients) {
    map.set(client.id, client)
    for (const domain of client.domains) {
      map.set(domain, client)
    }
  }

  logger.info(`[clients] ${clients.length} cliente(s) cargados:`)
  for (const c of clients) {
    logger.info(`[clients] ${c.id} (${c.name}) → ${c.to}`)
  }

  return { map, count: clients.length }
}

export function findClient(clients: Map<string, ClientConfig>, clientIdOrDomain: string): ClientConfig | undefined {
  return clients.get(clientIdOrDomain)
}
