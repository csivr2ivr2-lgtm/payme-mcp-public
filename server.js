import express from 'express';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {z} from 'zod';
import {createPayme} from './payme.js';
const e=process.env;
for(const k of ['PAYME_SELLER_ID','PAYME_ENV','MCP_RESOURCE_URL','OAUTH_ISSUER','OAUTH_JWKS_URL','OAUTH_ALLOWED_SUB']) if(!e[k]) throw Error('Missing '+k);
for(const k of ['MCP_RESOURCE_URL','OAUTH_ISSUER','OAUTH_JWKS_URL']) if(new URL(e[k]).protocol!=='https:') throw Error('HTTPS required: '+k);
const resource=new URL(e.MCP_RESOURCE_URL);
if(resource.pathname!=='/mcp'||resource.search||resource.hash) throw Error('Resource must be HTTPS /mcp');
const jwks=createRemoteJWKSet(new URL(e.OAUTH_JWKS_URL));
const query=createPayme({seller:e.PAYME_SELLER_ID,environment:e.PAYME_ENV});
const app=express();
app.disable('x-powered-by');
app.use((req,res,next)=>{res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');next();});
const metadata={resource:resource.href,authorization_servers:[e.OAUTH_ISSUER],scopes_supported:['payme:read'],bearer_methods_supported:['header']};
app.get(['/.well-known/oauth-protected-resource','/.well-known/oauth-protected-resource/mcp'],(_,res)=>res.json(metadata));
app.get('/health',(_,res)=>res.json({status:'ok'}));
const challenge='Bearer resource_metadata="'+resource.origin+'/.well-known/oauth-protected-resource/mcp", scope="payme:read"';
async function auth(req,res,next){
 try{
  const token=/^Bearer ([^\s]+)$/i.exec(req.get('Authorization')??'')?.[1];
  if(!token) throw Error('missing token');
  const {payload}=await jwtVerify(token,jwks,{issuer:e.OAUTH_ISSUER,audience:resource.href,algorithms:['RS256','ES256'],requiredClaims:['exp','sub','iat']});
  if(payload.sub!==e.OAUTH_ALLOWED_SUB||typeof payload.scope!=='string'||!payload.scope.split(' ').includes('payme:read')) throw Error('not authorized');
  next();
 }catch{res.set('WWW-Authenticate',challenge).status(401).json({error:'unauthorized'});}
}
const tools=[
 ['payme_balance','Read ILS balance, released and pending amounts, withdrawal plan and approval status.','get-sellers',false],
 ['payme_future_withdrawals','Read expected ILS payout dates and amounts.','get-future-withdrawals',false],
 ['payme_withdrawal_history','Read payout history and bank batch references; a payout does not prove receipt.','get-withdrawals',true],
 ['payme_sales','Read recent sales and net amounts, without buyer or card details.','get-sales',true],
 ['payme_subscriptions','Read subscription statuses, amounts and charge dates without buyer or card details.','get-subscriptions',true]
];
function makeServer(){
 const server=new McpServer({name:'Aharon PayMe',version:'0.1.0'});
 for(const [name,description,endpoint,paged] of tools) server.registerTool(name,{description,inputSchema:paged?{page:z.number().int().min(1).max(1000).optional()}:{},annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:true}},async(args)=>{
  try{return {content:[{type:'text',text:JSON.stringify(await query(endpoint,args))}]};}
  catch{return {isError:true,content:[{type:'text',text:'PayMe query failed. No funds were moved. Check API configuration and try again.'}]};}
 });
 return server;
}
app.use('/mcp',auth);
app.post('/mcp',express.json({limit:'64kb'}),async(req,res)=>{
 if(req.get('Origin') && req.get('Origin')!==resource.origin) return res.status(403).end();
 const server=makeServer();
 const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
 res.on('close',()=>{void transport.close();void server.close();});
 try{await server.connect(transport);await transport.handleRequest(req,res,req.body);}
 catch{if(!res.headersSent)res.status(500).json({error:'MCP request failed'});}
});
app.all('/mcp',(_,res)=>res.set('Allow','POST').status(405).end());
app.listen(Number(e.PORT||3000),'0.0.0.0');
