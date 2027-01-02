const pages=new Set(['home','discover','search','bookmarks','tv']);
export function parseRoute(hash){
  const raw=(hash||'').replace(/^#\/?/,'');
  const [path,query='']=raw.split('?'), parts=path.split('/').filter(Boolean);
  const params=new URLSearchParams(query), type=params.get('type');
  if(parts.length===0)return {page:'home'};
  if(parts.length===1 && pages.has(parts[0]))return {page:parts[0],...(parts[0]==='search'?{query:(params.get('q')||'').slice(0,200)}:parts[0]==='discover'&&params.get('row')?{row:params.get('row').slice(0,40)}:{})};
  const valid=(n,max)=>/^[1-9]\d*$/.test(n||'') && Number(n)<=max;
  if((type && !['movie','tv'].includes(type)) || !valid(parts[1],999999999))return null;
  if(parts[0]==='detail' && parts.length===2)return {page:'detail',id:Number(parts[1]),type:type||null};
  if(parts[0]==='watch' && parts.length===4 && valid(parts[2],999) && valid(parts[3],9999))
    return {page:'watch',id:Number(parts[1]),type:type||null,season:Number(parts[2]),episode:Number(parts[3])};
  return null;
}
export function routeHash(r){
  if(r.page==='detail'||r.page==='watch'){
    const path=r.page==='detail'?'detail/'+r.id:'watch/'+r.id+'/'+r.season+'/'+r.episode;
    return '#/'+path+(r.type?'?type='+r.type:'');
  }
  return '#/'+r.page+(r.page==='search' && r.query?'?'+new URLSearchParams({q:r.query}):r.page==='discover' && r.row?'?'+new URLSearchParams({row:r.row}):'');
}
export function createRouter(onRoute){
  let current='', revision=0;
  const apply=()=>{
    let route=parseRoute(location.hash);
    if(!route){route={page:'home'};history.replaceState({rodScreen:true},'',routeHash(route));}
    const hash=routeHash(route);
    if(hash===current)return;
    current=hash;onRoute(route,++revision,()=>revision);
  };
  const go=(route,{replace=false}={})=>{
    const hash=routeHash(route);
    if(hash===current)return;
    history[replace?'replaceState':'pushState']({rodScreen:true,from:current},'',hash);
    apply();
  };
  window.addEventListener('popstate',apply);
  window.addEventListener('hashchange',apply);
  const updateSearch=query=>{
    const route={page:'search',query};
    const hash=routeHash(route);
    history.replaceState(history.state,'',hash);
    current=hash;
  };
  return {go,updateSearch,start:apply,current:()=>parseRoute(location.hash)};
}
