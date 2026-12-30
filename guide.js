localizePage()
const findOne = query => document.querySelector(query)
const findAll = query => [...document.querySelectorAll(query)]

// 房间详情与地图的往返链接
function roomUrl(href,view) {
    const url = new URL(href,document.baseURI)
    url.searchParams.set('map',view)
    return url.href
}
const returnView = new URLSearchParams(location.search).get('map')
const mapBack = findOne('.back[href^="levels.html"]')
if (mapBack && returnView) {
    mapBack.textContent = '← '+tr('地图')
    for (const link of findAll('a[href^="levels.html"]')) link.href = localUrl('levels.html')+'#map='+returnView
    for (const link of findAll('a[href^="rooms/"]')) link.setAttribute('href',roomUrl(link.getAttribute('href'),returnView))
}

const searchBox = findOne('.lookup input')
const results = findOne('#results')
const simplify = value => value.normalize('NFKC').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC').replace(/[\s·.。—\-()]/g,'')
    .replace(/散弹/g,'霰弹').replace(/喷子/g,'霰弹枪').replace(/boss/g,'首领').replace(/压血/g,'半血')
const searchGroups = {'rooms':'地图','mechanics.html':'游戏机制','player.html':'主角机制','unlocks.html':'通关调整项',
    'mementos.html':'纪念品','records.html':'记录','unused.html':'疑似废案','monsters.html':'怪物'}
const entries = guideEntries.map(([source,category,path,words,icon],i) => {
    const [title,tag,keywords] = localized ? localePack.lookup[i] : [source,category,words]
    const group = category.startsWith('疑似废案 ·') ? '疑似废案' : searchGroups[path.split(/[/#]/)[0]] || category.split(' · ')[0]
    return {title,tag,path,icon,group,keywords,heading:simplify(title),label:simplify(tag+title)+' '+simplify(category+source),
        effect:group==='纪念品' ? simplify(keywords.split('\n',1)[0]) : '',
        text:keywords.split('\f').map(simplify)}
})

// 名称、地点与原文可组合搜索
function showResults() {
    const terms = searchBox.value.normalize('NFKC').replace(/(\d)\s+号/g,'$1号').split(/\s+/).map(simplify).filter(Boolean)
    const term = terms.join('')
    results.replaceChildren()
    results.hidden = !term
    if (!term) return
    const groups = new Map()
    const hits = []
    for (const entry of entries) {
        const {heading,label,text,group} = entry
        const rest = terms.filter(word => !label.includes(word))
        const page = rest.length ? text.findIndex(body => rest.every(word => body.includes(word))) : 0
        if (page < 0) continue
        const rank = heading === term || label.split(' ').includes(term) ? 0 : heading.startsWith(term) ? 1 : heading.includes(term) ? 2 :
            !rest.length ? 3 : terms.some(word => heading.includes(word)) ? 4 : rest.every(word => entry.effect.includes(word)) ? 5 :
            group === '记录' ? 8 : text[page].startsWith(term) ? 6 : 7
        hits.push({entry,rank,page,rest})
    }
    hits.sort((a,b) => a.rank-b.rank)
    for (const hit of hits) {
        const group = hit.entry.group
        if (!groups.has(group)) groups.set(group,[])
        groups.get(group).push(hit)
    }
    for (const [group,rows] of groups) {
        const header = document.createElement('div')
        header.className = 'result-group'
        header.textContent = tr(group) + '　' + rows.length
        results.append(header)
        for (const {entry,page,rest} of rows) {
            const {title,tag,path,icon,keywords} = entry
            const row = document.createElement('a')
            row.href = localUrl(page ? path.replace('.html','·第'+(page+1)+'页.html') : path)
            const image = document.createElement('img')
            image.alt = ''
            image.loading = 'lazy'
            image.src = icon
            const name = document.createElement('span')
            name.textContent = title
            const caption = document.createElement('small')
            caption.textContent = tag.replace(tr(group)+' · ','') + (page ? ' · '+tr('第 {0} 页',page+1) : '')
            row.append(image,name,caption)
            if (path.startsWith('items/')) {
                const lines = keywords.split('\n')
                const relevant = rest.length && lines.find(line => /[·→]/.test(line) && rest.some(word => simplify(line).includes(word)))
                const hint = relevant || (group === '纪念品' || rest.length ? lines[0] : '')
                if (hint) {
                    const detail = document.createElement('p')
                    detail.textContent = hint
                    row.append(detail)
                }
            }
            results.append(row)
        }
    }
    results.scrollTop = 0
    if (!hits.length) results.textContent = tr('没有找到相关条目，试试缩短关键词或用空格分开。')
}

results.addEventListener('click',() => { results.hidden = true })
searchBox.addEventListener('input',showResults)
searchBox.addEventListener('focus',showResults)
document.addEventListener('keydown', event => {
    if (event.isComposing) return
    if (event.key === '/' && event.target !== searchBox && !event.ctrlKey && !event.metaKey) {
        event.preventDefault()
        searchBox.focus()
        searchBox.select()
    }
    if (event.key === 'Escape') {
        results.hidden = true
        searchBox.blur()
    }
    if (results.hidden) return
    if (event.key === 'Enter' && event.target === searchBox) results.querySelector('a')?.click()
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const cells = [searchBox, ...results.querySelectorAll('a')]
        const i = cells.indexOf(document.activeElement)
        cells[(i + (event.key === 'ArrowDown' ? 1 : -1) + cells.length) % cells.length].focus()
    }
})
function closeResults(event) {
    if (!event.target.closest('.lookup')) results.hidden = true
}
document.addEventListener('pointerdown',closeResults)
document.addEventListener('focusin',closeResults)

const quickLinks = findOne('.quick')
if (quickLinks) {
    function pickPages() {
        const pages = entries.filter(entry => entry.group!=='疑似废案' && !entry.path.includes('#'))
        const links = new Map()
        while (links.size < 4) {
            const [{title, tag, path}] = pages.splice(Math.floor(Math.random() * pages.length), 1)
            const entry = document.createElement('a')
            entry.href = localUrl(path)
            entry.textContent = title
            entry.title = tag
            links.set(title, entry)
        }
        quickLinks.replaceChildren(...links.values())
    }
    pickPages()
    window.addEventListener('pageshow', event => {
        if (event.persisted) pickPages()
    })
}

const chips = findAll('[data-filter]')
const recordsOnly = findOne('#records-only')
function filterGroups(tag) {
    for (const chip of chips) chip.setAttribute('aria-pressed', chip.dataset.filter === tag)
    let count = 0
    for (const group of findAll('[data-group]')) {
        group.hidden = tag !== '全部' && group.dataset.group !== tag
        if (!recordsOnly || group.hidden) continue
        const rooms = [...group.querySelectorAll('[data-records]')]
        for (const room of rooms) room.hidden = recordsOnly.checked && room.dataset.records === '0'
        const shown = rooms.filter(room => !room.hidden).length
        group.hidden = !shown
        count += shown
    }
    if (recordsOnly) {
        const total = findOne('#record-total')
        total.hidden = !recordsOnly.checked
        total.textContent = count ? tr('有记录的房间共 {0} 间。',count)+' '+tr('每间按记录份数统计，含仅现场阅读的记录。') : tr('该区域没有带记录的房间。取消筛选可查看全部房间。')
    }
}
function currentGroup() {
    const tag = decodeURIComponent(location.hash.slice(1))
    const previous = {'弹药':'ammo.html','纪念品':'mementos.html','武器':'weapons.html',
        '治疗':'items.html#治疗与补给','消耗品':'items.html#消耗与维修','钥匙':'items.html#钥匙与门卡',
        '改装':'items.html#武器改装','剧情物品':'items.html#剧情与解谜'}
    for (const topic of ['鸟与雕像','奖章、硬币与饰物','面具与陶艺','机械与电路','铃铛与镜片','工具与材料','线索与其他物件']) previous[topic] = 'items.html#剧情与解谜'
    if (document.body.classList.contains('items') && previous[tag]) {
        location.replace(localUrl(previous[tag]))
        return
    }
    const target = document.getElementById(tag)
    const subset = target?.closest('[data-group]')
    filterGroups(subset?.dataset.group || target?.dataset.filter || '全部')
    if (subset) target.scrollIntoView()
}
if (chips.length) {
    currentGroup()
    if (recordsOnly) recordsOnly.addEventListener('change',currentGroup)
    for (const chip of chips) chip.addEventListener('click',() => {
        const tag = chip.dataset.filter
        filterGroups(tag)
        history.replaceState(history.state,'',location.pathname + location.search + (tag === '全部' ? '' : '#' + encodeURIComponent(tag)))
    })
    window.addEventListener('hashchange',currentGroup)
}

function setDifficulty(level) {
    for (const value of findAll('[data-values]')) value.textContent = tr(value.dataset.values.split('|')[level])
    for (const list of findAll('.places:has([data-places])')) {
        const rows = [...list.querySelectorAll('a')]
        const active = []
        for (const row of rows) {
            const url = row.dataset.places.split('|')[level]
            row.hidden = !url
            if (url) {
                row.setAttribute('href',localUrl(url))
                active.push(row)
            }
        }
        const extra = list.querySelector('details')
        if (extra) {
            const ordered = [...active,...rows.filter(row => row.hidden)]
            for (const row of ordered.slice(0,6)) list.insertBefore(row,extra)
            for (const row of ordered.slice(6)) extra.append(row)
            extra.hidden = active.length <= 6
            extra.querySelector('summary').textContent = active.length===7 ? tr('另外 1 处') : tr('另外 {0} 处',Math.max(0,active.length-6))
        }
    }
}
const difficultyPicker = findOne('.difficulty select')
if (difficultyPicker) {
    difficultyPicker.selectedIndex = Number(localStorage.getItem('guideDifficulty') ?? 2)
    setDifficulty(difficultyPicker.selectedIndex)
    difficultyPicker.addEventListener('change', () => {
        localStorage.setItem('guideDifficulty',difficultyPicker.selectedIndex)
        setDifficulty(difficultyPicker.selectedIndex)
    })
}

for (const figure of findAll('.atlas')) {
    figure.addEventListener('change',event => {
        const toggle = event.target
        if (toggle.className.startsWith('cat')) {
            for (const mark of figure.querySelectorAll('.type' + toggle.className.slice(3))) mark.style.display = toggle.checked ? '' : 'none'
        }
    })
}
function revealMarker() {
    const target = findOne('.map-window :target')
    if (!target) return
    const mark = target.closest('a')
    const atlas = target.closest('.atlas')
    atlas.querySelector('.empty').checked = false
    const toggle = atlas.querySelector('.cat'+mark.getAttribute('class').slice(4))
    toggle.checked = true
    toggle.dispatchEvent(new Event('change',{bubbles:true}))
    mark.scrollIntoView({block:'center', inline:'center'})
}
if (findOne('.atlas')) {
    window.addEventListener('hashchange',revealMarker)
    window.addEventListener('load',revealMarker)
}
findOne('[data-top]').addEventListener('click',() => window.scrollTo({top:0}))

// 记录翻页
const sheet = findOne('.sheet')
if (sheet) {
    const turnPage = direction => findOne('.pager [rel=' + direction + ']')?.click()
    document.addEventListener('keydown', event => {
        if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey || event.target.closest('.lookup,select')) return
        if (event.key === 'ArrowRight') turnPage('next')
        if (event.key === 'ArrowLeft') turnPage('prev')
    })
    let start
    sheet.addEventListener('touchstart', event => {
        start = event.touches.length === 1 ? event.touches[0] : null
    }, {passive:true})
    sheet.addEventListener('touchend', event => {
        if (!start || !getSelection().isCollapsed) return
        const end = event.changedTouches[0]
        const dx = end.clientX - start.clientX
        const dy = end.clientY - start.clientY
        if (Math.abs(dx)>55 && Math.abs(dx)>1.6*Math.abs(dy)) turnPage(dx<0 ? 'next' : 'prev')
    })
}

// 通关判定旧链接
if (document.body.classList.contains('unlocks')) {
    const tag = decodeURIComponent(location.hash.slice(1))
    if (['隐藏判定','远程击杀','治疗统计'].includes(tag)) {
        location.replace(localUrl('mechanics.html#' + (tag === '隐藏判定' ? '通关判定' : tag)))
    }
}

// 近战伤害对照
const sampleWeapon = findOne('#sample-weapon')
if (sampleWeapon) {
    function showWeapon() {
        for (const sample of findAll('[data-sample]')) sample.hidden = sample.dataset.sample !== sampleWeapon.value
    }
    const preset = document.getElementById(decodeURIComponent(location.hash.slice(1)))?.dataset.sample
    if (preset) sampleWeapon.value = preset
    showWeapon()
    sampleWeapon.addEventListener('change', () => {
        showWeapon()
        history.replaceState(null,'',location.pathname + location.search + '#近战·' + sampleWeapon.value)
    })
}

// 专题目录定位
const menu = findAll('.rule-layout aside a, .player-nav a')
if (menu.length) {
    const groups = menu.map(entry => document.getElementById(decodeURIComponent(entry.hash.slice(1))))
    function showCategory() {
        const last = innerHeight + scrollY >= document.documentElement.scrollHeight - 2
        const target = findOne('.rule-layout :target, .player main :target')
        const selected = last && target && target.getBoundingClientRect().top >= findOne('header').offsetHeight
        const group = selected ? target.closest('section, .player-sheet') : last ? groups.at(-1) : groups.findLast(el => el.getBoundingClientRect().top <= 180)
        const current = menu[groups.indexOf(group || groups[0])]
        if (!current.hasAttribute('aria-current')) {
            for (const entry of menu) entry.removeAttribute('aria-current')
            current.setAttribute('aria-current','location')
        }
    }
    window.addEventListener('hashchange',showCategory)
    window.addEventListener('scroll',showCategory)
    showCategory()
}

// 远程击杀门槛
const kills = findOne('#kills')
if (kills) {
    const result = findOne('output[for="kills"]')
    const updateKills = () => {
        const total = kills.valueAsNumber
        result.textContent = total === 0 ? tr('至少需要 1 次击杀') :
            total > 0 && Number.isInteger(total) ? tr('远程至少 {0} 次',Math.floor(total * .75) + 1) : tr('请输入总击杀数')
    }
    kills.addEventListener('input',updateKills)
    updateKills()
}

// 主角属性试算
const playerSheet = findOne('.player-sheet')
if (playerSheet && decodeURIComponent(location.hash) === '#格挡与招架') {
    location.replace(localUrl('unused.html' + location.hash))
} else if (playerSheet && decodeURIComponent(location.hash) === '#纪念品加成') {
    location.replace(localUrl('mementos.html'))
} else if (playerSheet) {
    const coffee = findOne('#coffee')
    const weapon = findOne('#melee')
    const frames = findOne('#frames')
    const toggles = findAll('.player-sheet input')
    const gear = findAll('.gear-options input')
    const rates = playerSheet.dataset.rates.split('|').map(Number)
    const costs = JSON.parse(findOne('.costs').dataset.costs)
    const rounded = n => Number(n.toFixed(7))

    function calculatePlayer() {
        const difficulty = difficultyPicker.selectedIndex
        const active = new Set(toggles.filter(el => el.checked).map(el => el.value))
        const count = gear.filter(el => el.checked).length
        for (const el of gear) el.disabled = count >= 5 && !el.checked
        findOne('[data-slots]').textContent = count + ' / 5'
        const base = Number(playerSheet.dataset.base) + coffee.value * playerSheet.dataset.increment
        const bonus = active.has('bear') || active.has('ball') ? 10 : 0
        const capacity = (base + bonus) * (active.has('poison') ? .6 : 1)
        const speed = playerSheet.dataset.sprint * (active.has('compass') ? 1.2 : 1) * (active.has('fast') ? 1.25 : 1)
        const move = active.has('collar') ? 'roll' : difficulty < 2 ? 'easy' : 'standard'
        for (const row of findAll('.motion')) row.classList.toggle('current',row.dataset.motion === move)
        for (const row of findAll('.mode-list tbody tr')) row.classList.toggle('current',row.sectionRowIndex === difficulty)
        const current = findOne('.motion.current')
        const amount = active.has('unlimited') ? .0001 : 1
        const dodge = rates[difficulty] * amount * (active.has('doll') ? .75 : 1)
        const weaponRate = amount * weapon.value * (active.has('coin') ? .7 : 1)
        const melee = rates[difficulty] * weaponRate
        const values = {
            capacity:rounded(capacity), speed:rounded(speed), window:current.dataset.window,
            dodge:rounded(costs.dodge*dodge), back:rounded(costs.back*dodge), jump:rounded(costs.jump*amount),
            stomp:rounded(costs.stomp*rates[difficulty]*amount), sprint:costs.sprint,
            quick:rounded(costs.quick*melee), heavy:rounded(costs.heavy*melee), charge:rounded(costs.charge*melee),
            swim:rounded(costs.swim*(active.has('glass') ? .1 : 1)*(active.has('unlimited') ? .1 : 1))
        }
        for (const value of findAll('[data-result]')) value.textContent = values[value.dataset.result]
        const threshold = weapon.selectedOptions[0].dataset.charge * weaponRate * (active.has('gloves') ? .5 : 1)
        const duration = threshold / (costs.charge * melee)
        findOne('[data-charge-report]').textContent = threshold ?
            tr('约 {0} 秒蓄满。蓄力消耗 {1}，出手再扣 {2}，共约 {3} 点体力。',Number(duration.toFixed(3)),rounded(threshold),values.heavy,rounded(threshold+values.heavy)) :
            tr('这把武器未设置额外蓄力档位。')
        const sum = base + (bonus ? ' + 10' : '')
        const formula = active.has('poison') ? (bonus ? '（' + sum + '）' : sum) + ' × 60%' : sum
        findOne('[data-report]').textContent = tr('体力上限')+'　' + formula + (bonus || active.has('poison') ? ' = ' + values.capacity : ' '+tr('点'))
        findOne('[data-move]').textContent = current.querySelector('strong').textContent + '  ' +
            current.querySelector('.track-wrap small').textContent + ' · '+tr('速度')+' ' + (move === 'roll' ? '3.5' : '2.6')
    }
    for (const el of [difficultyPicker,coffee,weapon,...toggles]) el.addEventListener('change',calculatePlayer)
    findOne('[data-reset]').addEventListener('click',() => {
        for (const el of toggles) el.checked = false
        coffee.selectedIndex = 0
        weapon.selectedIndex = 0
        calculatePlayer()
    })
    calculatePlayer()

    function updateFrames() {
        for (const el of findAll('[data-seconds]')) el.textContent = (el.dataset.seconds*frames.value).toFixed(2)
    }
    frames.addEventListener('change',updateFrames)
    updateFrames()

    // 伤势与头像
    const health = findOne('#health')
    const faces = findAll('[data-hp]')
    function updateHealth() {
        const level = faces.findIndex(el => health.valueAsNumber >= Number(el.dataset.hp))
        faces.forEach((el,i) => el.hidden = i !== level)
        for (const row of findAll('.health-preview tbody tr')) row.classList.toggle('current',row.sectionRowIndex === level)
        findOne('[data-watch]').textContent = tr(health.valueAsNumber <= 50 ? '生效，近战攻速和伤害各 +20%' : '未生效')
        findOne('.health-face output').textContent = faces[level].dataset.label
        findOne('.health-control output').textContent = health.value + ' / 100'
    }
    health.addEventListener('input',updateHealth)
    updateHealth()
}
