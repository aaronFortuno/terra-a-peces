import {worldLandscape} from './landscape.js';
import {overview,chunkSize} from './world-mesh.js';
import {bambuLot} from './bambu.js';

let board;
self.onmessage=async({data})=>{
  try{
    if(data.type==='start'){
      board=worldLandscape(data.recipe);
      for(let i=0;i<board.tiles.length;i+=chunkSize){
        const part=overview(board,i);
        self.postMessage({type:'part',...part},[part.position.buffer,part.color.buffer,part.faces.buffer]);
      }
      self.postMessage({type:'ready'});
    }else if(data.type==='detail'){
      self.postMessage({type:'detail',tiles:data.ids.map(i=>[i,board.tiles[i]])});
      for(const i of data.around){
        const part=overview(board,i,32,1);
        self.postMessage({type:'around',...part},[part.position.buffer,part.color.buffer,part.faces.buffer]);
      }
    }else if(data.type==='print'){
      const file=await bambuLot(board,data.ids,data.capacity,true,null,(_p,_count,k,n)=>{
        self.postMessage({type:'progress',k,n});
      });
      self.postMessage({type:'file',file});
    }
  }catch(error){self.postMessage({type:'error',message:error.message})}
};
