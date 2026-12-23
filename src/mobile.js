import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { createFile } from 'mp4box'
import { analyze } from './analysis'

async function frameRate(file) {
  try {
    const mp4=createFile()
    let fps
    mp4.onReady=info=>{
      const v=info.videoTracks[0]
      if(v) fps=v.nb_samples*v.timescale/v.duration
    }
    const bytes=await file.arrayBuffer()
    bytes.fileStart=0
    mp4.appendBuffer(bytes)
    if(fps>=5 && fps<=240) return fps
  } catch {}
  return 30
}
async function sound(file,duration) {
  const ctx=new OfflineAudioContext(1,1,16000)
  try {
    const audio=await ctx.decodeAudioData(await file.arrayBuffer())
    const samples=audio.getChannelData(0)
    const wave=Array.from({length:Math.ceil(duration*100)},(_,i)=>{
      let sum=0
      for(let j=i*160;j<(i+1)*160;j++) sum+=(samples[j]||0)**2
      return Math.sqrt(sum/160)
    })
    const max=Math.max(...wave,0.00001)
    const peaks=[]
    for(let i=1;i<wave.length-1;i++){
      const window=wave.slice(Math.max(0,i-18),i+19)
      const avg=window.reduce((a,b)=>a+b,0)/window.length
      if(wave[i]>Math.max(.09*max,avg*1.65) && wave[i]===Math.max(...wave.slice(Math.max(0,i-7),i+8)) && i/100-(peaks.at(-1)??-1)>.14) peaks.push(i/100)
    }
    return {wave:wave.map(x=>Math.sqrt(x/max)),peaks}
  } catch {return {wave:[],peaks:[]}}
}
const joints=[0,11,12,13,14,15,16,23,24,25,26,27,28,31,32]
function people(result) {
  return result.landmarks.map((pose,i)=>{
    const points=joints.map(j=>{
      const p=pose[j],w=result.worldLandmarks[i][j]
      return [p.x,p.y,p.visibility??1,w.x,w.y,w.z]
    })
    const middle=k=>(points[1][k]+points[2][k]+points[7][k]+points[8][k])/4
    return {points,x:middle(0),y:middle(1),size:Math.hypot(points[1][0]-points[7][0],points[1][1]-points[7][1])}
  })
}
// Select a continuous path through candidate poses. Manual taps constrain both directions.
function track(frames,anchors,dt,aspect){
 const dist=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y)
 let last=[]
 for(const [i,row] of frames.entries()){
   if(!row.length)continue
   const target=anchors.find(a=>Math.round(a.t/dt)===i)
   for(const p of row){
     p.i=i
     let best=-Infinity
     for(const q of last){
       const gap=i-q.i,d=dist(p,q)
       const motion=[5,6,11,12].reduce((s,k)=>s+Math.min(.13,dist({x:p.points[k][0],y:p.points[k][1]},{x:q.points[k][0],y:q.points[k][1]})),0)
       const score=q.score-3*d/Math.sqrt(gap)-Math.abs(q.size-p.size)*2+motion*.35
       if(score>best){best=score;p.prev=q}
     }
     p.score=(last.length?best:0)+p.size*.18-(target?dist(p,target)*100:0)
   }
   last=row
 }
 const poses=frames.map(()=>[])
 let p=last.sort((a,b)=>b.score-a.score)[0]
 while(p){
   const target=anchors.find(a=>Math.abs(a.t-p.i*dt)<=dt)
   if(!target||dist(p,target)<target.size*.65) poses[p.i]=p.points
   p=p.prev
 }
 return poses
}
function mediaEvent(video,name,signal,action){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>finish(new Error('Decodifica video troppo lenta. Prova un MP4 H.264.')),15000)
  function finish(error){
   clearTimeout(timer)
   signal.removeEventListener('abort',cancel)
   video.onerror=video['on'+name]=null
   error?reject(error):resolve()
  }
  const cancel=()=>finish(signal.reason)
  signal.addEventListener('abort',cancel)
  video.onerror=()=>finish(new Error('Formato non supportato. Usa MP4 H.264 con audio AAC.'))
  video['on'+name]=()=>finish()
  action()
 })
}
export async function mobileAnalysis(file,event,level,anchors,signal,progress){
 const start=performance.now(),video=document.createElement('video'),url=URL.createObjectURL(file)
 video.muted=true
 video.playsInline=true
 video.preload='auto'
 let model
 try{
  signal.throwIfAborted()
  await mediaEvent(video,'loadeddata',signal,()=>video.src=url)
  const {duration,videoWidth:w,videoHeight:h}=video
  if(!(duration>=.4&&duration<=30&&w&&h))throw new Error('Scegli una clip da 0,4 a 30 secondi.')
  const fps=await frameRate(file),step=Math.max(1,Math.ceil(fps/20)),dt=step/fps
  const audio=await sound(file,duration)
  signal.throwIfAborted()
  model=await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/wasm'),{
    baseOptions:{modelAssetPath:'/pose.task',delegate:'CPU'},runningMode:'IMAGE',numPoses:4,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4
  })
  const canvas=document.createElement('canvas'),scale=Math.min(1,800/Math.max(w,h))
  canvas.width=Math.round(w*scale)
  canvas.height=Math.round(h*scale)
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),frames=[]
  for(let i=0;i*dt<duration-.0001;i++){
    signal.throwIfAborted()
    progress('Analisi sul telefono · '+Math.floor(100*i*dt/duration)+'%')
    if(i)await mediaEvent(video,'seeked',signal,()=>video.currentTime=i*dt)
    ctx.drawImage(video,0,0,canvas.width,canvas.height)
    frames.push(people(model.detect(canvas)))
  }
  const poses=track(frames,anchors,dt,w/h)
  const coverage=Math.round(100*poses.filter(p=>p.length).length/poses.length)
  const data={duration,fps,step,aspect:w/h,poses,...audio,tracking:{manual:!!anchors.length,coverage}}
  return {data,report:analyze(data,event,level),stats:{mobile:true,ms:performance.now()-start,bytes:0,native:true}}
 }finally{
  model?.close()
  video.removeAttribute('src')
  video.load()
  URL.revokeObjectURL(url)
 }
}
