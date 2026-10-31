'use client';

export type RemoteCommand={id:string;command:string;payload:string;createdAt:string};
export type CommandFrame={success:true;commands:RemoteCommand[];sortDirection:'asc'|'desc';serverTime?:number;display?:{online:boolean;surface:string;lastSeen:string|null}};
type Listener=(frame:CommandFrame)=>void|Promise<void>;
type Health={connected:boolean;lastSuccess:number;error:string};
const listeners=new Map<Listener,{busy:boolean;pending:CommandFrame|null}>();
const healthListeners=new Set<(health:Health)=>void>();
let health:Health={connected:false,lastSuccess:0,error:''};
let timer:ReturnType<typeof setTimeout>|null=null;
let controller:AbortController|null=null;
let active=false;let failures=0;let generation=0;

function publishHealth(next:Health){const changed=next.connected!==health.connected||next.error!==health.error;health=next;if(changed)for(const listener of healthListeners)listener(health);}
async function deliver(listener:Listener,frame:CommandFrame){const state=listeners.get(listener);if(!state)return;if(state.busy){state.pending=frame;return;}state.busy=true;
  try{await listener(frame);}catch(error){console.error('Không xử lý được cập nhật Remote:',error);}
  finally{state.busy=false;const next=state.pending;state.pending=null;if(next&&listeners.has(listener))void deliver(listener,next);}
}
function schedule(delay:number){if(timer)clearTimeout(timer);if(active)timer=setTimeout(poll,delay);}
async function poll(){if(!active||controller)return;const run=generation;
  if(!navigator.onLine){publishHealth({...health,connected:false,error:'Không có Internet'});schedule(3000);return;}
  controller=new AbortController();const request=controller;const timeout=setTimeout(()=>request.abort(),6000);
  try{const response=await fetch('/api/commands',{cache:'no-store',signal:request.signal});if(response.status===401&&location.pathname!=='/login'){location.replace('/login?from='+encodeURIComponent(location.pathname+location.search));return;}if(!response.ok)throw Error(response.status===401||response.status===403?'Cần đăng nhập lại':'Chưa kết nối được máy chủ');
    const frame=await response.json<CommandFrame>();if(!frame.success||!Array.isArray(frame.commands))throw Error('Phản hồi đồng bộ chưa hợp lệ');
    if(run!==generation)return;
    // A reconnect must not start a draw or toggle a projector with an old tap.
    const transient=new Set(['START_SPIN','STOP_SPIN','RESET_WINNERS','TOGGLE_AUTO_SCROLL','TOGGLE_IMAGE_POPUP','TOGGLE_IMAGE_1','TOGGLE_IMAGE_2','NAVIGATE_DISPLAY','MARK_ALL_RECEIVED','MARK_ALL_NOT_RECEIVED']);
    const serverTime=frame.serverTime??Date.now();
    frame.commands=frame.commands.filter(command=>!transient.has(command.command)||serverTime-new Date(command.createdAt).getTime()<=5000);
    failures=0;publishHealth({connected:true,lastSuccess:Date.now(),error:''});for(const listener of listeners.keys())void deliver(listener,frame);
  }catch(error){if(run!==generation)return;failures++;publishHealth({...health,connected:false,error:error instanceof Error&&error.name!=='AbortError'?error.message:'Kết nối chậm. Đang thử lại…'});}
  finally{clearTimeout(timeout);if(controller===request)controller=null;if(run===generation)schedule(document.hidden?5000:failures?Math.min(8000,800*2**failures):600);}
}
function wake(){if(!active)return;if(timer)clearTimeout(timer);if(!navigator.onLine){publishHealth({...health,connected:false,error:'Không có Internet'});controller?.abort();schedule(3000);return;}if(!controller)void poll();}
function stop(){active=false;generation++;if(timer)clearTimeout(timer);timer=null;controller?.abort();controller=null;window.removeEventListener('online',wake);window.removeEventListener('offline',wake);document.removeEventListener('visibilitychange',wake);}
export function subscribeCommands(listener:Listener){listeners.set(listener,{busy:false,pending:null});if(!active){active=true;generation++;window.addEventListener('online',wake);window.addEventListener('offline',wake);document.addEventListener('visibilitychange',wake);void poll();}return()=>{listeners.delete(listener);if(!listeners.size)stop();};}
export function subscribeCommandHealth(listener:(health:Health)=>void){healthListeners.add(listener);listener(health);return()=>{healthListeners.delete(listener);};}
export function refreshCommands(){wake();}
