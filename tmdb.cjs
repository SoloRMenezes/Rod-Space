'use strict';
const {execFileSync}=require('node:child_process');
let token;
function readToken() {
  if(token)return token;
  try {
    const value=process.env.TMDB_READ_TOKEN || execFileSync('/usr/bin/security',
      ['find-generic-password','-s','RodScreen-TMDB-Read-Token','-a','rodscreen','-w'],
      {encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:5000}).trim();
    if(!/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value))throw Error();
    token=value;return token;
  }catch{throw Error('tmdb_not_configured');}
}
async function tmdbRequest(path,params={}) {
  const url=new URL('https://api.themoviedb.org/3/'+path);
  for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  const response=await fetch(url,{headers:{Authorization:'Bearer '+readToken(),Accept:'application/json'},signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw Error('tmdb_upstream_'+response.status);
  return response.json();
}
const genreNames={12:'Adventure',14:'Fantasy',16:'Animation',18:'Drama',27:'Horror',35:'Comedy',36:'History',37:'Western',53:'Thriller',80:'Crime',99:'Documentary',878:'Science Fiction',9648:'Mystery',10402:'Music',10749:'Romance',10751:'Family',10752:'War',10759:'Action & Adventure',10762:'Kids',10763:'News',10764:'Reality',10765:'Sci-Fi & Fantasy',10766:'Soap',10767:'Talk',10768:'War & Politics',28:'Action'};
const image=(size,path)=>{
  if(typeof path!=='string' || !/^\/[A-Za-z0-9_.-]+$/.test(path))return undefined;
  const width=size==='w1280'?1280:300;
  return 'https://wsrv.nl/?'+new URLSearchParams({url:'https://image.tmdb.org/t/p/'+size+path,w:String(width),output:'webp',q:'74'});
};
function normalize(x,type) {
  return {moviedb_id:x.id,type:type==='tv'?'series':'movie',name:x.title||x.name,
    description:x.overview||'',year:(x.release_date||x.first_air_date||'').slice(0,4),
    releaseDate:x.release_date||x.first_air_date,releaseStatus:x.status, voteCount:x.vote_count,
    certification:type==='movie'?(x.release_dates?.results||[]).find(c=>c.iso_3166_1==='US')?.release_dates?.find(c=>c.certification)?.certification:(x.content_ratings?.results||[]).find(c=>c.iso_3166_1==='US')?.rating,
    ratingSource:'TMDB',imdbRating:x.vote_average?Number(x.vote_average).toFixed(1):undefined,
    poster:image('w342',x.poster_path),background:image('w1280',x.backdrop_path),
    genre:x.genres?x.genres.map(g=>g.name):(x.genre_ids||[]).map(id=>genreNames[id]).filter(Boolean),runtime:x.runtime?x.runtime+' min':undefined,
    cast:(x.credits?.cast||[]).slice(0,20).map(c=>c.name),
    director:(x.credits?.crew||[]).filter(c=>c.job==='Director').map(c=>c.name),
    seasons:(x.seasons||[]).filter(s=>s.season_number>0).map(s=>s.season_number)};
}
async function handleTMDB(url) {
  const parts=url.pathname.split('/').filter(Boolean);
  if(parts[0]!=='api'||parts[1]!=='tmdb')return null;
  const [, ,action,type,id,season]=parts;
  if(!['movie','tv'].includes(type))return {status:400,body:{error:'invalid_type'}};
  const lang='en-US';
  if(action==='popular' && parts.length===4) {
    const data=await tmdbRequest(type+'/popular',{language:lang});
    return {status:200,body:{results:(data.results||[]).map(x=>normalize(x,type))}};
  }
  if(action==='search' && parts.length===4) {
    const query=(url.searchParams.get('query')||'').trim();
    if(!query || query.length>200)return {status:400,body:{error:'invalid_query'}};
    const data=await tmdbRequest('search/'+type,{query,language:lang,include_adult:'false'});
    return {status:200,body:{results:(data.results||[]).map(x=>normalize(x,type))}};
  }
  if(!/^[1-9]\d{0,8}$/.test(id||''))return {status:400,body:{error:'invalid_id'}};
  if(action==='detail' && parts.length===5) {
    const data=await tmdbRequest(type+'/'+id,{language:lang,append_to_response:type==='movie'?'credits,release_dates':'credits,content_ratings'});
    return {status:200,body:normalize(data,type)};
  }
  if(action==='season' && type==='tv' && parts.length===6 && /^[1-9]\d{0,2}$/.test(season||'')) {
    const data=await tmdbRequest('tv/'+id+'/season/'+season,{language:lang});
    return {status:200,body:{videos:(data.episodes||[]).map(e=>({season:Number(season),episode:e.episode_number,title:e.name}))}};
  }
  return {status:404,body:{error:'not_found'}};
}
module.exports={handleTMDB};
