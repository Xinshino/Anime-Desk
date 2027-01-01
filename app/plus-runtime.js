// The supplied userscript expects the page's jQuery and a small userscript API.
function buildPlusBootstrap(source, info) {
  return '(function(){ const GM_info = ' + JSON.stringify({ script: info }) + ';' +
    'const unsafeWindow=window;const alert=window.alert.bind(window);' +
    'const GM_getValue=(k,d)=>{try{const v=localStorage.getItem("anime-desk-plus:"+k);return v===null?d:JSON.parse(v)}catch{return d}};' +
    'const GM_setValue=(k,v)=>localStorage.setItem("anime-desk-plus:"+k,JSON.stringify(v));try{\n' +
    source + '\nreturn {ok:true}}catch(e){return {ok:false,error:String(e.message||e)}}})();';
}
module.exports = { buildPlusBootstrap };
