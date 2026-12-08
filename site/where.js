// Where an install goes: the home folder, a folder chosen in the Mac's folder chooser when
// it installs (--choose), or a folder named here (--into). A web page can't read a folder's
// path from the computer, so the chooser opens from Terminal, where install.sh runs.
// Every install line on the page follows the choice, and its copy button copies it.
const lines = [...document.querySelectorAll('.cmd code')].filter((c) => c.textContent.includes('/install.sh'))
if (lines.length) {
  for (const c of lines) c.dataset.base = c.textContent

  const box = document.createElement('fieldset')
  box.className = 'where'
  box.innerHTML = `
    <legend>where it goes</legend>
    <label><input type="radio" name="where" value="home" checked> your home folder</label>
    <label><input type="radio" name="where" value="choose"> a folder you choose when it installs <span class="muted">(the Mac's folder chooser opens)</span></label>
    <label><input type="radio" name="where" value="into"> this folder: <input type="text" class="where__path" placeholder="/Volumes/My Drive" spellcheck="false" autocomplete="off" aria-label="the folder to put it in"></label>
    <p class="note where__how" hidden>To get a folder's path: select it in Finder, press option-cmd-C, then paste it here. A folder for it is made inside.</p>`
  lines[0].closest('.cmd').after(box)
  const path = box.querySelector('.where__path')
  const how = box.querySelector('.where__how')

  // A path in single quotes, so spaces and any other character reach install.sh as they are.
  const quoted = (p) => `'${p.replace(/'/g, `'\\''`)}'`
  // The whole of Variable Machine is `| bash`; its options need `-s --` before them.
  const withOption = (base, option) => (/\| bash$/.test(base) ? `${base} -s -- ${option}` : `${base} ${option}`)

  const update = () => {
    const where = box.querySelector('input[name="where"]:checked').value
    const p = path.value.trim()
    how.hidden = where !== 'into'
    for (const c of lines) {
      const base = c.dataset.base
      c.textContent = where === 'choose' ? withOption(base, '--choose') : where === 'into' && p ? withOption(base, `--into ${quoted(p)}`) : base
    }
  }
  box.addEventListener('change', update)
  path.addEventListener('input', () => {
    box.querySelector('input[value="into"]').checked = true
    update()
  })
}
