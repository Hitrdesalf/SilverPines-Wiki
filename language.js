// 离线语言选择
const languageCodes = {zh:'简中','zh-Hant':'繁中',en:'EN',ja:'日本語',fr:'FR',de:'DE','pt-BR':'PT-BR',ru:'RU',es:'ES','es-MX':'ES-MX'}
const requestedLanguage = new URLSearchParams(location.search).get('lang')
const choice = requestedLanguage || localStorage.getItem('wikiLanguage')
const language = Object.hasOwn(languageCodes,choice) ? choice : 'zh'
const localized = language !== 'zh'
if (requestedLanguage) localStorage.setItem('wikiLanguage',language)
if (localized) {
    document.documentElement.lang = language
    document.write('<script defer src="lang/'+language+'.js"><\/script>')
}

function localUrl(path) {
    return localized ? path.replace(/\.html(?=#|$)/,'.html?lang='+language) : path
}
function tr(text,...values) {
    const key = text.trim()
    const result = localized && Object.hasOwn(localePack.text,key) ? text.replace(key,()=>localePack.text[key]) : text
    return values.length ? result.replace(/\{(\d+)\}/g,(_,i)=>values[i]) : result
}

// 显示文字与固定链接分离
function localizePage() {
    const picker = document.querySelector('.language select')
    picker.value = language
    document.querySelector('.language span').textContent = languageCodes[language]
    picker.addEventListener('change',()=>{
        localStorage.setItem('wikiLanguage',picker.value)
        const target = new URL(location.href)
        target.searchParams.set('lang',picker.value)
        location.replace(target)
    })
    if (!localized) return
    const root = document.documentElement
    for (const [key,label] of Object.entries({current:'当前',unlock:'解锁',reward:'效果'})) root.style.setProperty('--'+key,JSON.stringify(tr(label)))
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
        const node = walker.currentNode
        if (/[\u3400-\u9fff]/.test(node.data) && !node.parentElement.closest('.language,[data-copy],[data-reading]')) node.data = tr(node.data)
    }
    for (const span of root.querySelectorAll('[data-copy]')) span.innerHTML = localePack.notes[span.dataset.copy]
    for (const sheet of root.querySelectorAll('[data-reading]')) sheet.innerHTML = localePack.reading[sheet.dataset.reading]
    for (const attr of ['title','placeholder','alt','aria-label','data-label']) {
        for (const el of root.querySelectorAll('['+attr+']')) el.setAttribute(attr,tr(el.getAttribute(attr)))
    }
    for (const link of root.querySelectorAll('a[href*=".html"]')) link.setAttribute('href',localUrl(link.getAttribute('href')))
    for (const room of root.querySelectorAll('.world-room')) room.dataset.zone = tr(room.dataset.zone)
    for (const area of root.querySelectorAll('.zone-link')) {
        const rect = area.querySelector('rect')
        const label = area.querySelector('text')
        const width = Math.min(155,label.getComputedTextLength()+18)
        rect.setAttribute('width',width)
        rect.setAttribute('x',-width/2)
        if (label.getComputedTextLength()>width-10) {
            label.setAttribute('textLength',width-10)
            label.setAttribute('lengthAdjust','spacingAndGlyphs')
        }
    }
    for (const label of root.querySelectorAll('.map-window svg a text:not(.idtxt)')) {
        let caption = label.closest('a').getAttribute('aria-label').split(' · ').slice(1).join(' · ')
        const width = label.parentElement.querySelector('.panel').width.baseVal.value-label.x.baseVal[0].value-6
        for (const prefix of [tr('前往'),tr('通往')]) {
            if (caption.startsWith(prefix)) caption = caption.slice(prefix.length).trim()
        }
        label.textContent = caption
        if (label.getComputedTextLength()>width*1.23) {
            let end = caption.length
            while (end>1 && label.getSubStringLength(0,end)>width*1.23-14) end--
            label.textContent = caption.slice(0,end).trimEnd()+'…'
        }
        if (label.getComputedTextLength()>width) {
            label.setAttribute('textLength',width)
            label.setAttribute('lengthAdjust','spacingAndGlyphs')
        }
    }
}
