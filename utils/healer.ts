import fs from 'fs'
import path from 'path'
import { exec } from 'child_process'
import util from 'util'
import net from 'net'

const execAsync = util.promisify(exec)
const LOCATOR_STORE = path.resolve(process.cwd(), 'locator-store.json')

// helper untuk cek apakah port sedang dipakai
async function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer()
      .once('error', () => resolve(false))
      .once('listening', () => server.close(() => resolve(true)))
      .listen(port)
  })
}

// cari port bebas mulai dari default
async function getFreePort(startPort = 5174, maxAttempts = 50): Promise<number> {
  let port = startPort
  for (let i = 0; i < maxAttempts; i++) {
    if (await isPortFree(port)) return port
    port++
  }
  throw new Error('Tidak ada port bebas ditemukan untuk MCP')
}

// load/save locator store
async function saveLocatorStore(store: any) {
  fs.writeFileSync(LOCATOR_STORE, JSON.stringify(store, null, 2))
}

async function loadLocatorStore() {
  if (!fs.existsSync(LOCATOR_STORE)) return {}
  return JSON.parse(fs.readFileSync(LOCATOR_STORE, 'utf-8'))
}

// kumpulkan screenshot + DOM
async function collectEvidence(page: any, testInfo: any) {
  const ts = Date.now()
  const base = path.resolve(process.cwd(), 'artifacts')
  if (!fs.existsSync(base)) fs.mkdirSync(base, { recursive: true })

  const screenshotPath = path.join(base, `screenshot-${ts}.png`)
  const domPath = path.join(base, `dom-${ts}.html`)

  await page.screenshot({ path: screenshotPath, fullPage: true })
  const dom = await page.content()
  fs.writeFileSync(domPath, dom)

  return { screenshotPath, domPath }
}

// build prompt untuk MCP
function buildPrompt({ testInfo, selector, domPath, screenshotPath }: any) {
  return `
You are an automated test healing agent
context
- test name: ${testInfo.title}
- failing step selector: ${selector}
- attach dom snapshot at ${domPath}
- screenshot at ${screenshotPath}
Task
Suggest alternative selectors and explain why
Respond in JSON with fields
- candidates: array of { selector, strategy, confidence, explanation }
- optional patch: { type, file, old, new }
`
}

// jalankan MCP dengan prompt, port otomatis
async function callMCPWithPrompt(promptText: string) {
  const tmp = path.resolve(process.cwd(), 'tmp_prompt.txt')
  fs.writeFileSync(tmp, promptText)

  const port = await getFreePort(5174)
  const cmd = `npx playwright-mcp --port ${port} run ${tmp}`

  console.log(`Running MCP on port ${port} with prompt...`)

  try {
    const { stdout, stderr } = await execAsync(cmd, { timeout: 20000 })
    console.log('MCP done:', stdout || stderr)

    try {
      return JSON.parse(stdout)
    } catch {
      return { error: 'Invalid JSON from MCP', raw: stdout }
    }
  } catch (err: any) {
    console.error('MCP call failed:', err.message)
    return { error: err.message }
  }
}

// handler utama untuk afterEach
export default {
  async handleFailure({ page, testInfo }: { page: any; testInfo: any }) {
    try {
      const selector =
        testInfo.annotations?.find((a: any) => a.type === 'failedStep')?.description ||
        'unknown selector'

      const evidence = await collectEvidence(page, testInfo)
      const prompt = buildPrompt({ testInfo, selector, ...evidence })
      const response = await callMCPWithPrompt(prompt)

      if (response?.candidates?.length) {
        const store = await loadLocatorStore()
        const candidate = response.candidates[0]
        store[selector] = candidate.selector
        await saveLocatorStore(store)

        console.log(
          'Saved healing candidate selector:',
          selector,
          '→',
          candidate.selector
        )

        try {
          await page.click(candidate.selector)
          console.log('Healer retry success with', candidate.selector)
        } catch (retryErr) {
          console.error('Healer retry failed:', retryErr)
        }
      } else {
        console.warn('No candidates from MCP:', response)
      }
    } catch (err) {
      console.error('Healer error:', err)
    }
  },
}
