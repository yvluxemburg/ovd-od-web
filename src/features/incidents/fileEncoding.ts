export function encodeFile(bytes:Uint8Array){
  let binary=''
  for(let offset=0;offset<bytes.length;offset+=8192){
    binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192))
  }
  return btoa(binary)
}

export const decodeFile=(base64:string)=>Uint8Array.from(atob(base64),char=>char.charCodeAt(0))

export function decodeBoundedFile(value:unknown,limit:number){
  if(typeof value!=='string'||value.length>Math.ceil(limit/3)*4||value.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))return
  const bytes=decodeFile(value)
  return bytes.length<=limit?bytes:undefined
}
