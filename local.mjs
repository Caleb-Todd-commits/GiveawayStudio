import http from 'node:http';
import {readFileSync} from 'node:fs';
import {api} from './handler.mjs';
http.createServer(async(req,res)=>{
 try{
 if(req.method==='GET'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(readFileSync(new URL('./index.html',import.meta.url)))}
 let body='';for await(const chunk of req){body+=chunk;if(body.length>20000)throw Error()}
 const result=await api(req.url,JSON.parse(body));res.setHeader('content-type','application/json');res.end(JSON.stringify(result));
 }catch{res.writeHead(400);res.end('{"error":"Check the position and try again."}')}
}).listen(4550,'127.0.0.1',()=>console.log('Open http://localhost:4550'));
