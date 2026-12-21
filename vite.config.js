import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
const proxy={'/api/v1':{target:'https://kinetic-cut-backend-fastapi.vercel.app',changeOrigin:true}};
export default defineConfig({plugins:[react(),VitePWA({registerType:'autoUpdate',workbox:{globPatterns:['**/*.{js,css,html,png,jpg,woff2,svg,ico}']},includeAssets:['icon-192.png','icon-512.png','apple-touch-icon.png'],manifest:{name:'Kinetic Cut',short_name:'KineticCut',description:'Your voice-first fitness and calorie deficit tracker.',theme_color:'#000000',background_color:'#000000',display:'standalone',start_url:'/',icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]}})],server:{host:'0.0.0.0',allowedHosts:true,proxy},preview:{host:'0.0.0.0',allowedHosts:true,proxy}});
