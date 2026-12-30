export function translate(dict,key,locale='ar'){
 const lang=locale.split('-')[0]
 const row=Object.hasOwn(dict,key)?dict[key]:null
 if(!row||typeof (row[lang]??row.en)!=='string')throw Error('Missing translation')
 return {text:row[lang]??row.en,dir:lang==='ar'&&row.ar?'rtl':'ltr'}
}

export function language(root,locale,dict={},directions={ar:'rtl',en:'ltr'}){
 if(!Object.hasOwn(directions,locale)||!['rtl','ltr'].includes(directions[locale]))throw RangeError('locale')
 const updates=Array.from(root.querySelectorAll('[data-i18n]'),el=>[el,translate(dict,el.dataset.i18n,locale)])
 root.lang=locale
 root.dir=directions[locale]
 for(const [el,value] of updates){el.textContent=value.text;el.dir=dict[el.dataset.i18n][locale]?directions[locale]:value.dir}
}

// Check the entire catalog in CI, including keys outside the current view.
export function missingTranslations(dict,locales=['ar','en']){
 return Object.keys(dict).flatMap(key=>locales.filter(l=>typeof dict[key]?.[l]!=='string'||!dict[key][l].trim()).map(locale=>({key,locale})))
}
