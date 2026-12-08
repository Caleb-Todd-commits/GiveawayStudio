import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {notation} from './game.mjs';
const require=createRequire(import.meta.url);
const stockfish=require('fairy-stockfish-nnue.wasm/stockfish.js');
let ready,queue=Promise.resolve();
async function search(state,root,moves,level,analysis){
  if(!ready)ready=stockfish({wasmBinary:readFileSync(require.resolve('fairy-stockfish-nnue.wasm/stockfish.wasm'))});
  const engine=await ready;
  return new Promise((resolve,reject)=>{
    const lines=new Map();
    function listen(s){
      const i=s.match(/info depth (\d+).*?multipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)/);
      if(i)lines.set(+i[2],{depth:+i[1],score:i[3]==='mate'?'#'+i[4]:(Number(i[4])/100).toFixed(2),uci:i[5].split(' ')[0],line:notation(state.fen,i[5].split(' ').slice(0,8))});
      if(s.startsWith('bestmove ')){
        engine.removeMessageListener(listen);
        const best=s.split(' ')[1];if(!state.legal.includes(best))return reject(Error('Engine returned an illegal move'));
        resolve({best,lines:[...lines.values()]});
      }
    }
    engine.addMessageListener(listen);
    for(const cmd of ['ucinewgame','setoption name UCI_Variant value antichess','setoption name Use NNUE value false','setoption name MultiPV value '+(analysis?3:1),'setoption name Skill Level value '+[-20,-12,-4,5,13,20][level],'position fen '+root+(moves.length?' moves '+moves.join(' '):''),'go movetime '+[50,90,200,400,850,2300][level]])engine.postMessage(cmd);
  });
}
export function analyse(...args){const task=queue.then(()=>search(...args));queue=task.catch(()=>{});return task}
