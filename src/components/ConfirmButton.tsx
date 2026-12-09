'use client';
export default function ConfirmButton({children,msg,className}:{children:React.ReactNode;msg:string;className?:string}){
 return <button className={className} onClick={e=>{if(!confirm(msg))e.preventDefault()}}>{children}</button>}
