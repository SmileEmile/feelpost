import { readFile, readdir, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'

/**
 * Publish the artifacts produced by the GitHub workflow to a Gitee Release.
 *
 * Gitee hard-limits a single release attachment to ~100 MB. Larger files are
 * intentionally skipped and remain available from GitHub Releases. The website
 * falls back to GitHub per asset when Gitee does not have it.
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

if (!token) {
  console.error('GITEE_TOKEN is not configured.')
  process.exit(1)
}
if (!tag) {
  console.error('GITEE_TAG is not configured.')
  process.exit(1)
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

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
      body: new URLSearchParams({ body }).toString(),
    })
    console.log(`Updated Gitee release ${tag} (${release.id})`)
  } catch (error) {
    console.warn(`Could not update Gitee release body: ${error.message}`)
  }
  return release
}

async function listAttachments(releaseId) {
  return await api(`/repos/${owner}/${repo}/releases/${releaseId}/attach_files?per_page=100`)
}

async function deleteAttachment(releaseId, attachmentId) {
  await api(`/repos/${owner}/${repo}/releases/${releaseId}/attach_files/${attachmentId}`, { method: 'DELETE' })
}

async function uploadAttachment(releaseId, file) {
  const contents = await readFile(file)
  const form = new FormData()
  form.append('access_token', token)
  form.append('file', new Blob([contents]), basename(file))
  const response = await fetch(apiUrl(`/repos/${owner}/${repo}/releases/${releaseId}/attach_files`), {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(600_000),
  })
  const text = await response.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!response.ok) {
    throw new Error(`Upload ${basename(file)} failed (${response.status}): ${String(typeof data === 'string' ? data : JSON.stringify(data)).slice(0, 500)}`)
  }
  return data
}

async function main() {
  const files = await listFilesForRoots()
  const uploadable = files.filter((file) => file.size <= maxBytes)
  const skipped = files.filter((file) => file.size > maxBytes)

  const skippedNote = skipped.length
    ? `\n\n---\n\n### Gitee 国内镜像说明\nGitee 单个附件上限约 100MB，以下文件仍请从 GitHub Releases 下载：\n${skipped.map((file) => `- ${file.name}（${(file.size / 1000 / 1000).toFixed(1)}MB）`).join('\n')}\n\nGitHub Releases: https://github.com/smileemile/feelpost/releases/latest`
    : '\n\n---\n\n### Gitee 国内镜像\nGitee Release 由 GitHub Actions 自动同步。'
  let notes = ''
  try { notes = await readFile(bodyFile, 'utf8') } catch {}
  const release = await createOrUpdateRelease(`${notes}${skippedNote}`)

  const attachments = await listAttachments(release.id)
  const existingByName = new Map((Array.isArray(attachments) ? attachments : []).map((item) => [item.name, item]))

  let failures = 0
  for (const file of uploadable) {
    try {
      const existing = existingByName.get(file.name)
      if (existing) {
        await deleteAttachment(release.id, existing.id)
        console.log(`Removed old Gitee attachment: ${file.name}`)
      }
      await uploadAttachment(release.id, file.path)
      console.log(`Uploaded to Gitee: ${file.name} (${(file.size / 1000 / 1000).toFixed(1)}MB)`)
    } catch (error) {
      failures += 1
      console.error(`Gitee upload failed for ${file.name}: ${error.message}`)
    }
  }

  if (skipped.length) {
    console.log('Skipped files over Gitee 100MB limit:')
    for (const file of skipped) console.log(`- ${file.name} (${(file.size / 1000 / 1000).toFixed(1)}MB)`)
  }
  console.log(`Gitee release: ${releasePage}/tag/${tag}`)
  if (failures > 0) process.exitCode = 1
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

await main()
