import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { COOKIE, validToken } from '../lib/own-auth';

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const url=new URL(request.url);
    const publicPath=url.pathname==='/login'||['/manifest.webmanifest','/sw.js'].includes(url.pathname)||url.pathname.startsWith('/pwa/')||['/api/auth/login','/api/auth/status','/api/auth/setup'].includes(url.pathname)||url.pathname.startsWith('/downloads/')||url.pathname.startsWith('/_next/')||/^\/(favicon\.svg|icon\.svg|logo\.png|robots\.txt)$/.test(url.pathname);
    if(!['GET','HEAD','OPTIONS'].includes(request.method)){
      const origin=request.headers.get('origin');
      if(origin&&origin!==url.origin)return Response.json({success:false,error:'Nguồn yêu cầu không hợp lệ'},{status:403});
    }
    if(!publicPath){
      const token=request.headers.get('cookie')?.split(';').map(c=>c.trim()).find(c=>c.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
      let authorized=false;
      if(token){try{const row=await env.DB?.prepare("SELECT passwordHash FROM AppConfig WHERE id='default'").first<{passwordHash:string}>();const hash=row?.passwordHash||(env as unknown as {INITIAL_PASSWORD_HASH?:string}).INITIAL_PASSWORD_HASH;authorized=!!hash&&await validToken(token,hash);}catch{}}
      if(!authorized){
        if(url.pathname.startsWith('/api/'))return Response.json({success:false,error:'Vui lòng đăng nhập bằng mật khẩu ứng dụng'},{status:401,headers:{'Cache-Control':'no-store'}});
        const login=new URL('/login',url);login.searchParams.set('from',url.pathname+url.search);return Response.redirect(login,302);
      }
    }
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },
};

export default worker;
