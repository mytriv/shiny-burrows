export interface LeaderboardUser {
    submitScore?(entry:{score:number; encryptedScore:string}): void | Promise<void>;
}

// Client-side CrazyGames protocol. The portal's client key is shipped with
// the game. Never use a server API credential here.
export async function submitMineScore(user:LeaderboardUser | undefined, key:string | undefined, score:number){
    if (!key || !user?.submitScore || !Number.isSafeInteger(score) || score<1 || score>1000000000) return false;
    const bytes=Uint8Array.from(atob(key),ch=>ch.charCodeAt(0));
    if(bytes.length!==32) throw Error('Invalid CrazyGames leaderboard client key');
    const aes=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const message=new TextEncoder().encode(String(score));
    const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,message);
    const encryptedScore=btoa(String.fromCharCode(...iv,...new Uint8Array(ciphertext)));
    await user.submitScore({score,encryptedScore});
    return true;
}
