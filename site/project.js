// A project's page: the download from the newest release, and the copy buttons.
//
// <body data-zip="latent-image"> names the project's zip on a release
// (latent-image-v0.5.5.zip, made by npm run build:project). If the newest release
// has none yet, the download button leads to the releases page, and the install
// line installs Variable Machine opened on this project, which install.sh does by itself.
const folder = document.body.dataset.zip
fetch('https://api.github.com/repos/studio0rpiment/variable-machine/releases?per_page=1')
  .then((r) => (r.ok ? r.json() : []))
  .then(([latest]) => {
    if (!latest || !latest.tag_name) return
    for (const v of document.querySelectorAll('.version')) v.textContent = latest.tag_name
    const zip = (latest.assets || []).find((a) => a.name.startsWith(`${folder}-`) && a.name.endsWith('.zip'))
    if (!zip) return
    const download = document.getElementById('download')
    download.href = zip.browser_download_url
    download.querySelector('.size').textContent = `, ${Math.round(zip.size / 1e6)} MB`
  })
  .catch(() => {})

for (const b of document.querySelectorAll('.copy')) {
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.previousElementSibling.textContent)
      b.textContent = 'copied'
      setTimeout(() => (b.textContent = 'copy'), 1500)
    } catch {
      b.textContent = 'select it'
    }
  })
}
