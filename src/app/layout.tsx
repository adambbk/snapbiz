import './globals.css';import type {Metadata} from 'next';
export const metadata:Metadata={title:'SnapBiz',description:"Le business de tes réseaux sociaux, organisé au même endroit."};
export default function L({children}:{children:React.ReactNode}){return <html lang="fr"><body>{children}</body></html>}
