// 全镇地图
const world = findOne('.world')
const mapView = findOne('.world-map')
const hint = findOne('.world-tip')
const statusLine = findOne('.world-status')
const rail = findAll('.floor-rail button')
const layers = findAll('.world-floor')
const regions = findAll('.zone-link')
const namesLayer = findOne('.room-names')
const locate = findOne('.world-find input')
const choices = findOne('#world-hits')
const expand = findOne('[data-expand]')
const labels = findOne('[data-labels]')
const fit = findOne('[data-fit]')
const zoomKeys = findAll('[data-zoom]')
const limit = (n,low,high) => Math.max(low,Math.min(n,high))
const floorText = n => n<0 ? 'B'+(-n) : n+'F'
let floor,rooms,selected,scale
let cx = 2000, cy = 1125, zoom = 1
const maxZoom = 16

// 纸张纹理的楼层偏移
const paperOffsets = {1:[0,0,.5,.18],2:[.25,.4,0,.527],3:[.6,.87,1,.18],4:[.1,.3,0,.527],5:[.45,.18,.5,.18],'-1':[.7,.9,0,.527]}
function setPaper(level) {
    if (level===-2) return
    const [u,v,x,y] = paperOffsets[level]
    document.getElementById('3DMapPaperTexture01').setAttribute('patternTransform','translate('+(-4000*x/1.5)+' '+(2250*(y-.14)/.86)+')')
    document.getElementById('3DMapPaperTexture02').setAttribute('patternTransform','translate('+(-4000*u/15)+' '+(2250*v/15)+')')
}

// 房间和地区索引
const index = new Map()
for (const link of world.querySelectorAll('a[href^="levels.html#"]')) {
    link.setAttribute('href',link.getAttribute('href').replace('.html#','.html'+location.search+'#'))
}
for (const area of regions) {
    const zone = area.textContent.trim()
    index.set(zone,{name:zone,zone,link:area.getAttribute('href'),floors:new Set()})
}
for (const room of findAll('.world-room')) {
    const name = room.getAttribute('aria-label')
    const level = Number(room.parentElement.dataset.layer)
    if (!index.has(name)) index.set(name,{name,zone:room.dataset.zone,floors:new Set(),url:room.getAttribute('href')})
    index.get(name).floors.add(level)
    index.get(room.dataset.zone).floors.add(level)
}
const mapEntries = [...index.values()]
const places = [...mapEntries].sort((a,b)=>a.name.length-b.name.length)

function selectRoom(entry) {
    selected = entry
    for (const room of rooms) room.classList.toggle('located',entry?.url===room.getAttribute('href'))
    statusLine.innerHTML = '<b>'+floorText(floor)+'</b>'
    if (entry) {
        const link = document.createElement('a')
        link.href = entry.url || entry.link
        link.textContent = entry.name+' ↗'
        statusLine.append(link)
    } else statusLine.append(rooms.length===1 ? tr('1 个地点') : rooms.length + ' '+tr('个地点'))
}

function setFloor(level) {
    floor = level
    setPaper(level)
    mapView.dataset.stratum = floor===1 ? 'ground' : floor>1 ? 'above' : 'below'
    for (const button of rail) button.setAttribute('aria-pressed',button.dataset.floor==floor)
    for (const layer of layers) {
        layer.classList.toggle('current',layer.dataset.layer==floor)
        layer.classList.toggle('under',layer.dataset.layer==(floor===1 ? -1 : floor-1))
    }
    mapView.insertBefore(findOne('.world-floor.current'),findOne('.landmarks'))
    rooms = findAll('.world-floor.current .world-room')
    for (const area of regions) {
        const zone = index.get(area.textContent.trim())
        area.style.display = floor===1 || zone.floors.has(floor) ? '' : 'none'
    }
    selectRoom(selected?.floors.has(floor) ? selected : null)
    if (!selected) locate.value = ''
    hint.hidden = true
}

// 放大后的房间名
function showLabels() {
    namesLayer.replaceChildren()
    if (scale<.58 || mapView.classList.contains('no-labels')) return
    const markers = findAll('.current .floor-change').map(mark=>mark.transform.baseVal[0].matrix)
    for (const room of rooms) {
        const name = room.getAttribute('aria-label').slice(room.dataset.zone.length+3)
        const tile = [...room.children].sort((a,b)=>b.getBBox().width-a.getBBox().width)[0]
        const box = tile.getBBox()
        const center = tile.transform.baseVal[0].matrix
        if (box.width*scale<name.length*8+20 || box.height*scale<21) continue
        const label = document.createElementNS(mapView.namespaceURI,'text')
        label.setAttribute('transform','translate('+center.e+' '+center.f+') scale('+1/scale+')')
        label.setAttribute('y',4.5)
        label.textContent = name
        namesLayer.append(label)
        const half = label.getComputedTextLength()/2+5
        if (half*2>(box.width-6)*scale || markers.some(m=>Math.abs(m.e-center.e)<half/scale+10 && Math.abs(m.f-center.f)<9/scale+10)) label.remove()
    }
}

// 地图视野
function draw() {
    const w = mapView.clientWidth, h = mapView.clientHeight
    const last = scale
    scale = Math.min(w/4000,h/2250)*zoom
    const dx = w/scale/2, dy = h/scale/2
    cx = dx>=2000 ? 2000 : limit(cx,dx,4000-dx)
    cy = dy>=1125 ? 1125 : limit(cy,dy,2250-dy)
    mapView.setAttribute('viewBox',[cx-dx,cy-dy,2*dx,2*dy].join(' '))
    const t = limit((160/zoom-18)/142,0,1)
    mapView.style.setProperty('--detail',1-.19453*t-1.26577*t*t+.8103*t*t*t)
    mapView.style.setProperty('--grain',.7+.30516*t-.00615*t*t+.00099*t*t*t)
    mapView.style.setProperty('--zone-scale',limit(w/1070,.65,1)/scale)
    findOne('.zone-names').style.display = zoom>2.4 ? 'none' : ''
    if (last!==scale || namesLayer.dataset.level!==String(floor)) {
        namesLayer.dataset.level = floor
        showLabels()
    }
    fit.textContent = Math.round(zoom*100)+'%'
    zoomKeys[0].disabled = zoom<=1
    zoomKeys[1].disabled = zoom>=maxZoom
    hint.hidden = true
}

function changeZoom(value,x=0,y=0) {
    const next = limit(value,1,maxZoom)
    cx += x/scale*(1-zoom/next)
    cy += y/scale*(1-zoom/next)
    zoom = next
    draw()
}

function focusRooms(nodes) {
    const bounds = nodes.map(node=>node.getBBox())
    const x = Math.min(...bounds.map(b=>b.x)), y = Math.min(...bounds.map(b=>b.y))
    const w = Math.max(...bounds.map(b=>b.x+b.width))-x
    const h = Math.max(...bounds.map(b=>b.y+b.height))-y
    cx = x+w/2
    cy = y+h/2
    zoom = limit(Math.min(mapView.clientWidth/(w+360),mapView.clientHeight/(h+220))*zoom/scale,1,maxZoom)
    draw()
}

function resetView() {
    selectRoom(null)
    locate.value = ''
    changeZoom(1)
}

function roomInView(room) {
    const box = room.getBBox()
    const frame = mapView.viewBox.baseVal
    return box.x+box.width>frame.x && box.x<frame.x+frame.width &&
        box.y+box.height>frame.y && box.y<frame.y+frame.height
}
fit.addEventListener('click',resetView)
labels.addEventListener('click',()=>{
    labels.setAttribute('aria-pressed',!mapView.classList.toggle('no-labels'))
    showLabels()
})
for (const key of zoomKeys) key.addEventListener('click',()=>changeZoom(zoom*2**Number(key.dataset.zoom)))
for (const button of rail) button.addEventListener('click',()=>{
    setFloor(Number(button.dataset.floor))
    const matches = rooms.filter(room=>room.classList.contains('located'))
    if (matches.length) focusRooms(matches)
    else if (rooms.length<=6 || (zoom>1 && !rooms.some(roomInView))) focusRooms(rooms)
    else draw()
})
function enlarge(on) {
    world.classList.toggle('expanded',on)
    expand.title = tr(on ? '退出大图' : '展开地图')
    expand.setAttribute('aria-label',expand.title)
    expand.querySelector('path').setAttribute('d',on ? 'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3' : 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')
}
expand.addEventListener('click',()=>enlarge(!world.classList.contains('expanded')))
world.addEventListener('click',e=>{
    const link = e.target.closest('a')
    if (link?.getAttribute('href').startsWith('levels.html')) enlarge(false)
})

// 地点定位
function goTo(entry) {
    const layer = [floor,1,-1,2,3,4,5,-2].find(n=>entry.floors.has(n))
    setFloor(layer)
    locate.value = entry.name
    choices.hidden = true
    selectRoom(entry)
    focusRooms(rooms.filter(room=>entry.url ? room.classList.contains('located') : room.dataset.zone===entry.zone))
}
function matchPlaces() {
    const words = locate.value.split(/\s+/).filter(Boolean).map(simplify)
    choices.replaceChildren()
    choices.hidden = !words.length
    if (selected && locate.value!==selected.name) selectRoom(null)
    if (!words.length) return
    for (const entry of places) {
        const name = simplify(entry.name)+(entry.name==='赤熊旅馆 · 平房 3' ? ' 3号房' : '')
        if (!words.every(word=>name.includes(word))) continue
        const button = document.createElement('button')
        const floors = document.createElement('small')
        floors.textContent = entry.url ? [...entry.floors].map(floorText).join(' / ') : tr('地区')
        button.append(entry.name,floors)
        button.addEventListener('click',()=>goTo(entry))
        choices.append(button)
    }
    if (!choices.childElementCount) choices.innerHTML = '<p>'+tr('原图无匹配地点，请查阅')+' <a href="'+localUrl('levels.html#关卡地图')+'">'+tr('关卡列表')+' ↗</a></p>'
}
locate.addEventListener('input',matchPlaces)
locate.addEventListener('focus',()=>{ locate.select(); matchPlaces() })
for (const type of ['pointerdown','focusin']) document.addEventListener(type,e=>{
    if (!e.target.closest('.world-find')) choices.hidden = true
})
document.addEventListener('keydown',e=>{
    if (e.isComposing) return
    if (e.key==='Escape') {
        if (!choices.hidden) choices.hidden = true
        else if (world.classList.contains('expanded')) enlarge(false)
    }
    if (e.target.closest('.world-find')) {
        if (e.key==='Enter' && e.target===locate && !choices.hidden) choices.firstElementChild.click()
        if (['ArrowDown','ArrowUp'].includes(e.key)) {
            e.preventDefault()
            choices.hidden = false
            const cells = [locate,...choices.children]
            cells[(cells.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+cells.length)%cells.length].focus()
        }
    }
    if (e.target!==mapView || e.ctrlKey || e.metaKey) return
    const dir = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if (dir) {
        e.preventDefault()
        cx += dir[0]*80/scale
        cy += dir[1]*80/scale
        draw()
    }
    if (['+','='].includes(e.key)) changeZoom(zoom*2)
    if (e.key==='-') changeZoom(zoom/2)
    if (e.key==='0') resetView()
})

// 拖动与双指缩放
const pointers = new Map()
let moved = false
function distance() {
    const [a,b] = pointers.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
}
mapView.addEventListener('wheel',e=>{
    const box = mapView.getBoundingClientRect()
    if (e.ctrlKey || (zoom===1 && (e.deltaY>0 || box.top<0) && !world.classList.contains('expanded'))) return
    e.preventDefault()
    changeZoom(zoom*(e.deltaY<0 ? 1.35 : 1/1.35),e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2)
},{passive:false})
mapView.addEventListener('pointerdown',e=>{
    if (e.button!==0) return
    if (!pointers.size) moved = false
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
})
mapView.addEventListener('dragstart',e=>e.preventDefault())
mapView.addEventListener('pointermove',e=>{
    const a = pointers.get(e.pointerId)
    const x = e.clientX, y = e.clientY
    const box = mapView.getBoundingClientRect()
    if (!a) {
        const target = e.target.closest('.world-room,.floor-change')
        hint.hidden = !target || e.pointerType==='touch'
        if (!hint.hidden) {
            hint.textContent = target.getAttribute('aria-label')
            hint.style.left = Math.min(x-box.left+13,box.width-hint.offsetWidth-6)+'px'
            hint.style.top = Math.max(y-box.top-hint.offsetHeight-11,4)+'px'
        }
        return
    }
    const dx = x-a.x, dy = y-a.y
    if (!moved && pointers.size===1 && Math.hypot(dx,dy)<5) return
    moved = true
    mapView.setPointerCapture(e.pointerId)
    mapView.classList.add('dragging')
    const span = pointers.size===2 ? distance() : 0
    pointers.set(e.pointerId,{x,y})
    cx -= dx/scale/pointers.size
    cy -= dy/scale/pointers.size
    if (span) {
        const [p,q] = pointers.values()
        changeZoom(zoom*distance()/span,(p.x+q.x-box.width)/2-box.left,(p.y+q.y-box.height)/2-box.top)
    } else draw()
})
mapView.addEventListener('pointerleave',()=>{ hint.hidden = true })
for (const type of ['pointercancel','pointerup']) window.addEventListener(type,e=>{
    pointers.delete(e.pointerId)
    if (!pointers.size) mapView.classList.remove('dragging')
})
mapView.addEventListener('click',e=>{
    if (moved && e.detail) {
        e.preventDefault()
        return
    }
    const mark = e.target.closest('.floor-change')
    if (!mark) return
    setFloor(Number(mark.dataset.to))
    cx = Number(mark.dataset.x)
    cy = Number(mark.dataset.y)
    draw()
})

// 返回地图时保留房间和视野
function saveView() {
    const group = chips.findIndex(chip=>chip.getAttribute('aria-pressed')==='true')
    const town = [floor,cx,cy,zoom,+world.classList.contains('expanded'),+mapView.classList.contains('no-labels'),
        mapEntries.indexOf(selected),scrollY,group,+recordsOnly.checked].join(',')
    history.replaceState({town},'')
    return town
}
function rememberRoom(event) {
    const link = event.target.closest('a[href^="rooms/"]')
    if (!link || event.defaultPrevented || event.button>1) return
    const href = link.getAttribute('href')
    link.setAttribute('href',roomUrl(href,saveView()))
    setTimeout(()=>link.setAttribute('href',href),0)
}
document.addEventListener('click',rememberRoom)
document.addEventListener('auxclick',rememberRoom)

const previousView = location.hash.startsWith('#map=') ? location.hash.slice(5) : history.state?.town
if (previousView) {
    const [level,x,y,magnification,expanded,hidden,entry,scroll,group,onlyRecords] = previousView.split(',').map(Number)
    cx = x
    cy = y
    zoom = magnification
    enlarge(Boolean(expanded))
    mapView.classList.toggle('no-labels',Boolean(hidden))
    labels.setAttribute('aria-pressed',!hidden)
    selected = mapEntries[entry]
    setFloor(level)
    if (selected) locate.value = selected.name
    recordsOnly.checked = Boolean(onlyRecords)
    const tag = chips[group].dataset.filter
    filterGroups(tag)
    history.replaceState({town:previousView},'',location.pathname+location.search+(group ? '#'+encodeURIComponent(tag) : ''))
    window.addEventListener('pageshow',()=>window.scrollTo(0,scroll),{once:true})
} else setFloor(1)
new ResizeObserver(draw).observe(mapView)
