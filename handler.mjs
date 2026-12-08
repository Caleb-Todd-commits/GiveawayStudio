import {start,read,inspect} from './game.mjs';
import {makeFen} from 'chessops/fen';
import {analyse} from './engine.mjs';
export async function api(path,body){
 const state=inspect(body);
 if(path==='/state')return state;
 if(!['/hint','/bot'].includes(path)||state.result)throw Error('No search available');
 const level=path==='/hint'?5:Number(body.level);
 if(!Number.isInteger(level)||level<0||level>5)throw Error('Unknown level');
 if(level===0&&Math.random()<0.8)return {best:state.legal[Math.floor(Math.random()*state.legal.length)]};
 return analyse(state,makeFen(read(body.fen||start).toSetup()),body.moves||[],level,path==='/hint');
}
export async function handler(event){
 try{
  if((event.requestContext?.http?.method ?? event.httpMethod)==='GET'){
   const {S3Client,GetObjectCommand}=await import('@aws-sdk/client-s3');
   const r=await new S3Client({}).send(new GetObjectCommand({Bucket:process.env.BUCKET,Key:'index.html'}));
   return {statusCode:200,headers:{'content-type':'text/html; charset=utf-8'},body:await r.Body.transformToString()};
  }
  return {statusCode:200,headers:{'content-type':'application/json'},body:JSON.stringify(await api(event.rawPath ?? event.path,JSON.parse(event.body)))};
 }catch{ return {statusCode:400,body:JSON.stringify({error:'Unable to load this position or complete the request.'})} }
}
