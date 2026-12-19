import { invokeSocial } from './socialBackend';
// Bond: how close a member is with a host (grows with Gifts and paid calls).
export const bondService=Object.freeze({
 get:(otherUid)=>invokeSocial('getHostBond',{otherUid}),
});
// Short label for a header or badge, or '' when there is no bond yet.
export const bondLabel=(bond)=>bond?.available!==false&&bond?.level>0?`💗 ${bond.name} · Bond ${bond.level}`:'';
