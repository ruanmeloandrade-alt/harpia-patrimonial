import {useEffect,useState} from 'react';
import {recoveryRequests,recoveryStorageKey} from '../../core/auth/recovery';

export function useRecoveryWait(enabled:boolean, busy:boolean) {
  const [seconds,setSeconds]=useState(()=>enabled?recoveryRequests.remaining():0);
  useEffect(()=>{
    if(!enabled){setSeconds(0);return;}
    let timer:number|undefined;
    const update=()=>{
      window.clearTimeout(timer);
      const left=recoveryRequests.remaining();
      setSeconds(left);
      if(left) timer=window.setTimeout(update,1000);
    };
    const refresh=(event:StorageEvent)=>{if(event.key===recoveryStorageKey)update()};
    update();
    window.addEventListener('storage',refresh);
    return ()=>{window.clearTimeout(timer);window.removeEventListener('storage',refresh)};
  },[enabled,busy]);
  return enabled?seconds:0;
}
