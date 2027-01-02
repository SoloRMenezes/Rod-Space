import {allowed,readCookie,sessionCookie,signSession,verifySession,verifyFirebaseToken} from './auth.mjs';
import {createTMDB} from './tmdb.mjs';
import {resolve,proxy,iframeProbe} from './resolver.mjs';

const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{
  'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
async function identity(request,env){
  const session=await verifySession(readCookie(request),env.SESSION_SECRET);
  return session && await allowed(session,env.RODSCREEN_ACCESS)?session:null;
}
export default {
  async fetch(request,env){
    const url=new URL(request.url),path=url.pathname,method=request.method;
    try{
      if(path==='/api/session'){
        if(method==='GET'){
          const user=await identity(request,env);
          return user?json({uid:user.uid}):json({error:'unauthorized'},401);
        }
        if(!['POST','DELETE'].includes(method))return json({error:'method_not_allowed'},405);
        if(request.headers.get('Origin')!==url.origin)return json({error:'invalid_origin'},403);
        if(method==='DELETE')return json({ok:true},200,{'Set-Cookie':sessionCookie('',0)});
        const auth=request.headers.get('Authorization')||'';
        if(!auth.startsWith('Bearer '))return json({error:'unauthorized'},401);
        const user=await verifyFirebaseToken(auth.slice(7),env.FIREBASE_PROJECT_ID);
        if(!user)return json({error:'invalid_identity'},401);
        if(!await allowed(user,env.RODSCREEN_ACCESS))return json({error:'access_denied'},403);
        const cookie=await signSession(user,env.SESSION_SECRET);
        return json({uid:user.uid},200,{'Set-Cookie':sessionCookie(cookie)});
      }
      if(path.startsWith('/api/')){
        if(!await identity(request,env))return json({error:'unauthorized'},401);
        if(method!=='GET')return json({error:'method_not_allowed'},405);
        if(path.startsWith('/api/tmdb/')){
          const result=await createTMDB(env)(url);return json(result.body,result.status);
        }
        if(path==='/api/resolve'){
          try{return json(await resolve(url.searchParams,env.SESSION_SECRET));}
          catch(e){
            const status=e.message==='invalid_context'?400:e.message==='provider_dropped_no_tmdb_hls_api'?410:502;
            const diagnostic=/^resolve_failed:(api|embed|manifest):([a-z0-9_]+)$/.exec(e.message);
            return json({error:diagnostic?'resolve_failed':e.message,...(diagnostic?{reason:diagnostic[1]+'_'+diagnostic[2]}:{}),
              provider:url.searchParams.get('provider')||'vixsrc'},status);
          }
        }
        if(path==='/api/proxy'){
          const r=await proxy(url.searchParams,env.SESSION_SECRET);
          const headers=new Headers(r.headers);headers.set('Cache-Control','private, no-store');
          headers.set('X-Content-Type-Options','nosniff');
          return new Response(r.body,{status:r.status,headers});
        }
        if(path==='/api/iframe-probe'){
          try{return json(await iframeProbe(url.searchParams));}catch{return json({error:'invalid_context'},400);}
        }
        return json({error:'not_found'},404);
      }
      if(method!=='GET' && method!=='HEAD')return new Response('Method not allowed',{status:405});
      return env.ASSETS.fetch(request);
    }catch{return json({error:'service_unavailable'},503);}
  }
};
