import { copyFile, mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'

/**
 * Publish GitHub Actions artifacts to Gitee.
 *
 * Gitee's release attachment endpoint rejects/times out uploads from
 * GitHub-hosted runners, so assets that fit under Gitee's 100MB per-file limit
 * are stored in a dedicated `downloads` branch and linked from the Gitee
 * Release body. The website reads a small manifest embedded in that body.
 */
const API = 'https://gitee.com/api/v5'
const token = process.env.GITEE_TOKEN
const owner = process.env.GITEE_OWNER || 'smileemile'
const repo = process.env.GITEE_REPO || 'feelpost'
const tag = process.env.GITEE_TAG
const releaseName = process.env.GITEE_NAME || `FeelPost ${tag || ''}`.trim()
const bodyFile = process.env.GITEE_BODY_FILE || 'release-notes.md'
const assetRoots = (process.env.GITEE_ASSET_ROOTS || 'release-assets/feelpost-mac,release-assets/feelpost-windows')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean)
const maxBytes = 100 * 1000 * 1000
const releasePage = `https://gitee.com/${owner}/${repo}/releases`
const rawBase = `https://gitee.com/${owner}/${repo}/raw/downloads`

if (!token) {
  console.error('GITEE_TOKEN is not configured.')
  process.exit(1)
}
if (!tag) {
  console.error('GITEE_TAG is not configured.')
  process.exit(1)
}

function apiUrl(path) {
  const url = new URL(`${API}${path}`)
  url.searchParams.set('access_token', token)
  return url
}

async function api(path, options = {}) {
  const response = await fetch(apiUrl(path), {
    ...options,
    signal: AbortSignal.timeout(300_000),
  })
  const text = await response.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!response.ok) {
    const message = typeof data === 'string' ? data : JSON.stringify(data)
    throw new Error(`Gitee API ${options.method || 'GET'} ${path} failed (${response.status}): ${String(message).slice(0, 500)}`)
  }
  return data
}

async function listFiles(root) {
  const files = []
  try {
    const entries = await readdir(root, { withFileTypes: true })
    for (const entry of entries) {
      const path = join(root, entry.name)
      if (entry.isDirectory()) {
        files.push(...await listFiles(path))
      } else if (/\.(dmg|zip|exe)$/i.test(entry.name) && !/\.blockmap$/i.test(entry.name)) {
        files.push(path)
      }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return files
}

async function listFilesForRoots() {
  const result = []
  for (const root of assetRoots) {
    for (const path of await listFiles(root)) {
      const info = await stat(path)
      result.push({ path, name: basename(path), size: info.size })
    }
  }
  return result.sort((a, b) => a.name.localeCompare(b.name))
}

function downloadKey(name) {
  if (/arm64[^/]*\.dmg$/i.test(name)) return 'mac-arm64'
  if (/x64[^/]*\.dmg$/i.test(name)) return 'mac-x64'
  if (/x64[^/]*Setup\.exe$/i.test(name)) return 'win-x64'
  if (/arm64[^/]*Setup\.exe$/i.test(name)) return 'win-arm64'
  if (/x64[^/]*Portable\.exe$/i.test(name)) return 'win-portable'
  return null
}

async function publishDownloadsBranch(files) {
  const work = await mkdtemp(join(tmpdir(), 'feelpost-gitee-'))
  try {
    execFileSync('git', ['init', '-q'], { cwd: work })
    execFileSync('git', ['config', 'user.name', 'FeelPost Bot'], { cwd: work })
    execFileSync('git', ['config', 'user.email', 'bot@feelpost.dev'], { cwd: work })
    execFileSync('git', ['checkout', '-q', '--orphan', 'downloads'], { cwd: work })

    const links = {}
    for (const file of files) {
      await copyFile(file.path, join(work, file.name))
      const key = downloadKey(file.name)
      if (key && !links[key]) links[key] = `${rawBase}/${encodeURIComponent(file.name)}`
    }

    execFileSync('git', ['add', '.'], { cwd: work })
    execFileSync('git', ['commit', '-q', '-m', `downloads: ${tag}`], { cwd: work })
    const remote = `https://smileemile:${token}@gitee.com/smileemile/feelpost.git`
    console.log(`Pushing ${files.length} Gitee download assets to downloads branch...`)
    execFileSync('git', [
      '-c', 'http.version=HTTP/1.1',
      'push', '--force', remote, 'HEAD:downloads',
    ], { cwd: work, stdio: 'inherit', timeout: 3_600_000 })
    console.log('Gitee downloads branch updated')
    return links
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

async function findExistingRelease() {
  const releases = await api(`/repos/${owner}/${repo}/releases?per_page=100`)
  if (!Array.isArray(releases)) return null
  return releases.find((item) => item.tag_name === tag) || null
}

async function createOrUpdateRelease(body) {
  let release = await findExistingRelease()
  if (!release) {
    const params = new URLSearchParams({
      tag_name: tag,
      name: releaseName,
      body,
      target_commitish: 'main',
      prerelease: 'false',
    })
    release = await api(`/repos/${owner}/${repo}/releases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })
    console.log(`Created Gitee release ${tag} (${release.id})`)
    return release
  }

  try {
    release = await api(`/repos/${owner}/${repo}/releases/${release.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ tag_name: tag, name: releaseName, body }).toString(),
    })
    console.log(`Updated Gitee release ${tag} (${release.id})`)
  } catch (error) {
    console.warn(`Could not update Gitee release body: ${error.message}`)
  }
  return release
}

async function main() {
  const files = await listFilesForRoots()
  const uploadable = files.filter((file) => file.size <= maxBytes)
  const skipped = files.filter((file) => file.size > maxBytes)
  if (uploadable.length === 0) throw new Error('No Gitee-uploadable files found.')

  const links = await publishDownloadsBranch(uploadable)
  const linkLines = Object.entries(links).map(([key, url]) => `- ${key}: ${url}`).join('\n')
  const skippedNote = skipped.length
    ? `\n\n### Gitee 未托管的大文件\nGitee 单个文件上限约 100MB，以下文件请从 GitHub Releases 下载：\n${skipped.map((file) => `- ${file.name}（${(file.size / 1000 / 1000).toFixed(1)}MB）`).join('\n')}\n\nGitHub Releases: https://github.com/smileemile/feelpost/releases/latest`
    : ''
  let notes = ''
  try { notes = await readFile(bodyFile, 'utf8') } catch {}

  // Keep the download manifest machine-readable for the website.
  const manifest = `<!-- GITEE_ASSETS:${JSON.stringify({ tag, links })} -->`
  const body = `${notes}\n\n---\n\n### Gitee 国内镜像\n${linkLines}\n${skippedNote}\n\n${manifest}`
  const release = await createOrUpdateRelease(body)
  console.log(`Gitee release: ${releasePage}/tag/${tag}`)
  if (skipped.length) {
    console.log('Skipped files over Gitee 100MB limit:')
    for (const file of skipped) console.log(`- ${file.name} (${(file.size / 1000 / 1000).toFixed(1)}MB)`)
  }
}

await main()
