import {AfterViewInit,Component,ElementRef,OnDestroy,ViewChild} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ObservatoryComponent} from './observatory.component';
import {SpaceGuideComponent} from './space-guide.component';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
type Vector3Au={xAu:number;yAu:number;zAu:number};
type EphemerisBody={id:string;horizonsId:string;positionsAu:Vector3Au[]};
type Ephemeris={date:string;source:string;sampleDates:string[];bodies:EphemerisBody[];staleCache?:boolean};
type Planet={id:string;name:string;radiusKm:number;meanDistanceAu:number;orbitalPeriodDays:number;description:string};
const planets:Planet[]=[
{id:'mercury',name:'Mercury',radiusKm:2439.7,meanDistanceAu:.387,orbitalPeriodDays:87.97,description:'A heavily cratered rocky world.'},
{id:'venus',name:'Venus',radiusKm:6051.8,meanDistanceAu:.723,orbitalPeriodDays:224.7,description:'A bright planet beneath thick clouds.'},
{id:'earth',name:'Earth',radiusKm:6371,meanDistanceAu:1,orbitalPeriodDays:365.25,description:'Our ocean world, wrapped in clouds and a thin atmosphere.'},
{id:'mars',name:'Mars',radiusKm:3389.5,meanDistanceAu:1.524,orbitalPeriodDays:686.98,description:'The red planet, carved by canyons and volcanoes.'},
{id:'jupiter',name:'Jupiter',radiusKm:69911,meanDistanceAu:5.203,orbitalPeriodDays:4332.59,description:'A gas giant with spectacular cloud bands.'},
{id:'saturn',name:'Saturn',radiusKm:58232,meanDistanceAu:9.537,orbitalPeriodDays:10759.22,description:'A giant encircled by brilliant icy rings.'},
{id:'uranus',name:'Uranus',radiusKm:25362,meanDistanceAu:19.19,orbitalPeriodDays:30688.5,description:'A pale ice giant tipped on its side.'},
{id:'neptune',name:'Neptune',radiusKm:24622,meanDistanceAu:30.07,orbitalPeriodDays:60182,description:'A distant blue world with powerful winds.'}
];
@Component({selector:'app-root',standalone:true,imports:[CommonModule,ObservatoryComponent,SpaceGuideComponent],template:`
<div class="shell" [class.astra-open]="astraOpen" [class.left-collapsed]="!leftPanelOpen" [class.right-collapsed]="!rightPanelOpen"><header><div class="logo">✦ ORBIT<span>LAB</span> <small>EXPLORER / 09</small></div><div class="status">● LOCAL RENDER ENGINE / SOL SYSTEM</div></header>
<div #viewport class="viewport"></div><div class="performance-hud" aria-live="off"><span>RENDER</span><strong>{{fps}} FPS</strong><span>{{renderQuality | uppercase}} QUALITY</span></div>
<button type="button" class="panel-tab panel-tab-left" (click)="leftPanelOpen=!leftPanelOpen" [attr.aria-expanded]="leftPanelOpen" [attr.aria-label]="leftPanelOpen?'Collapse planet navigation':'Expand planet navigation'" title="Toggle planet navigation"><span class="tab-chevron" aria-hidden="true">{{leftPanelOpen?'‹':'›'}}</span><span class="tab-label">PLANETS</span></button><button type="button" class="panel-tab panel-tab-right" (click)="rightPanelOpen=!rightPanelOpen" [attr.aria-expanded]="rightPanelOpen" [attr.aria-label]="rightPanelOpen?'Collapse planet details':'Expand planet details'" title="Toggle planet details"><span class="tab-label">DETAILS</span><span class="tab-chevron" aria-hidden="true">{{rightPanelOpen?'›':'‹'}}</span></button><nav class="intro"><div class="eyebrow">IMMERSIVE SPACE EXPLORATION</div><h1>BEYOND<br><i>THE HORIZON.</i></h1><p>Travel between worlds. Explore the Solar System.</p><div class="planet-list"><button *ngFor="let p of planets;index as i" [class.active]="selected===p.id" (click)="focus(p.id)"><span class="index">{{i+1}}</span>{{p.name}}<span class="arrow">↗</span></button></div></nav>
<aside><small>NOW EXPLORING / {{planetIndex+1}} OF 8</small><h2>{{active.name | uppercase}}</h2><p>{{active.description}}</p><div class="stat"><span>MEAN RADIUS</span><b>{{active.radiusKm | number}} km</b></div><div class="stat"><span>MEAN SOLAR DISTANCE</span><b>{{active.meanDistanceAu}} AU</b></div><div class="stat"><span>ORBITAL PERIOD</span><b>{{active.orbitalPeriodDays | number}} days</b></div><button class="next" (click)="focus(planets[(planetIndex+1)%8].id)">NEXT DESTINATION ↗</button><button class="obs-open" (click)="observatoryVisible=true">★ OPEN MY OBSERVATORY</button><div class="notice">{{textureStatus}}</div></aside>
<app-space-guide [selectedPlanet]="selected" (navigatePlanet)="focus($event)" (openChange)="astraOpen=$event"></app-space-guide><app-observatory *ngIf="observatoryVisible" [selectedId]="selected" [selectedName]="active.name" (close)="observatoryVisible=false"></app-observatory><section class="asteroid-data" *ngIf="asteroidsVisible"><h3>NEAR-EARTH APPROACHES <button (click)="asteroidsVisible=false">✕</button></h3><p>Real NASA/JPL close-approach records — not impact predictions.</p><div class="asteroid-entry" *ngFor="let a of asteroids"><b>{{a["fullname"] || a["des"]}}</b><span>{{a["cd"]}}</span><span>{{a["dist"]}} AU · {{a["v_rel"]}} km/s</span></div><div class="notice">{{asteroidStatus}}</div></section><div class="controls"><label class="quality-label">GRAPHICS <select aria-label="Graphics quality" [value]="renderQuality" (change)="setQuality($event)"><option value="low">LOW</option><option value="balanced">BALANCED</option><option value="high">HIGH</option></select></label><button (click)="overview()">⊙ SYSTEM VIEW</button><button (click)="observatoryVisible=true" class="dock-observatory" aria-label="Open personal observatory">★ OBSERVATORY</button><button (click)="toggleAsteroids()">NASA ASTEROIDS</button><span>TIME</span><button *ngFor="let s of [0,1,10,100]" (click)="speed=s" [class.active]="speed===s">{{s===0?'PAUSE':s+'×'}}</button><button (click)="changeDate(-1)" aria-label="Previous UTC day">−1 DAY</button><input type="date" [value]="simulationDate" (change)="setDate($event)" aria-label="Simulation date in UTC" min="1900-01-02" max="2099-12-30"><button (click)="changeDate(1)" aria-label="Next UTC day">+1 DAY</button><button (click)="showOrbits=!showOrbits" [class.active]="showOrbits" title="Illustrative orbital guides (not NASA measured trajectories)">ORBITS</button><button (click)="focus(selected)">FOCUS</button><button (click)="toggleAutoOrbit()" [class.active]="autoOrbit">AUTO ORBIT</button></div><footer>DRAG TO ORBIT · SCROLL TO ZOOM · CLICK PLANETS · {{scienceStatus}} · DISPLAY DISTANCES COMPRESSED · ORBIT RINGS ARE VISUAL GUIDES</footer></div>`})
export class AppComponent implements AfterViewInit,OnDestroy{
 @ViewChild('viewport',{static:true}) viewport!:ElementRef<HTMLDivElement>;
 planets=planets;selected='earth';astraOpen=false;leftPanelOpen=true;rightPanelOpen=true;renderQuality:'low'|'balanced'|'high'='balanced';fps=0;private fpsFrames=0;private fpsStart=0;speed=1;showOrbits=true;autoOrbit=false;simulationDate=new Date().toISOString().slice(0,10);scienceStatus='CONNECTING TO NASA/JPL...';ephemerisReady=false;private ephemeris?:Ephemeris;private fraction=0;private requestCounter=0;observatoryVisible=false;asteroidsVisible=false;asteroids:Record<string,string>[]=[];asteroidStatus='Not loaded';textureStatus='Loading local planetary textures...';
 get active(){return this.planets.find(p=>p.id===this.selected)??planets[2];}get planetIndex(){return this.planets.findIndex(p=>p.id===this.selected);}
 private scene=new THREE.Scene();private camera=new THREE.PerspectiveCamera(48,1,.1,3000);private renderer?:THREE.WebGLRenderer;private controls?:OrbitControls;private frame=0;private observer?:ResizeObserver;private last=0;
 private worlds:{p:Planet,mesh:THREE.Mesh,group:THREE.Group,orbit:number,radius:number,angle:number,cloud?:THREE.Mesh}[]=[];private lines:THREE.LineLoop[]=[];
 private orbitLayers:{id:string;core:THREE.LineLoop;glow:THREE.Mesh;halo:THREE.Mesh}[]=[];
 private starField?:THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>;
 private starUniforms={uTime:{value:0},uPixelRatio:{value:1},uBrightness:{value:1}};
 private travelTarget=new THREE.Vector3();private travelOffset=new THREE.Vector3(12,6,18);private overviewActive=false;private flight?:{elapsed:number,duration:number,fromPos:THREE.Vector3,fromTarget:THREE.Vector3,toPos:THREE.Vector3,toTarget:THREE.Vector3};private followedPosition=new THREE.Vector3();private textures:THREE.Texture[]=[];private down={x:0,y:0};
 private pointer=new THREE.Vector2();private ray=new THREE.Raycaster();private earthNight?:THREE.Texture;private earthShader?:THREE.ShaderMaterial;private ringTexture?:THREE.Texture;
 ngAfterViewInit(){
 const host=this.viewport.nativeElement;
 this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:true});
 this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.outputColorSpace=THREE.SRGBColorSpace;
 this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.2;host.appendChild(this.renderer.domElement);
 this.scene.background=new THREE.Color(0x020611);
 this.camera.position.set(30,18,40);this.controls=new OrbitControls(this.camera,this.renderer.domElement);
 this.controls.enableDamping=true;this.controls.dampingFactor=.055;this.controls.rotateSpeed=.55;this.controls.zoomSpeed=.85;this.controls.enablePan=false;this.controls.minPolarAngle=.08;this.controls.maxPolarAngle=Math.PI-.08;this.controls.minDistance=2;this.controls.maxDistance=500;this.controls.addEventListener('start',()=>{this.flight=undefined;this.controls!.enabled=true;});
 this.scene.add(new THREE.AmbientLight(0x8c9dc0,.07));
 this.scene.add(new THREE.PointLight(0xffecd6,7000,0,1.3));
 this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(5,64,48),new THREE.MeshBasicMaterial({color:0xffdb87})));
 this.createStarField();
 const loader=new THREE.TextureLoader();const colors=[0xada69c,0xdfbe8c,0xffffff,0xbb7052,0xd3b18e,0xcdbb91,0x8fd5df,0x4e83d5];let loaded=0;
 planets.forEach((p,i)=>{
 const orbit=14+Math.pow(i+1,1.38)*9;const radius=Math.min(7,Math.max(1.4,Math.pow(p.radiusKm/6371,.42)*2.4));
 const group=new THREE.Group();this.scene.add(group);
 const mat=new THREE.MeshStandardMaterial({color:colors[i],roughness:1});
 if(p.id==='earth'){
 this.earthShader=new THREE.ShaderMaterial({
  uniforms:{day:{value:null},night:{value:null},hasNight:{value:0},lightDirection:{value:new THREE.Vector3(1,0,0)}},
  vertexShader:'varying vec2 texUv;varying vec3 wn;void main(){texUv=uv;wn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform sampler2D day;uniform sampler2D night;uniform float hasNight;uniform vec3 lightDirection;varying vec2 texUv;varying vec3 wn;void main(){float cosA=dot(normalize(wn),normalize(lightDirection));float blend=smoothstep(-.12,.17,cosA);vec3 d=texture2D(day,texUv).rgb*(.13+.92*max(0.,cosA));vec3 n=hasNight>0.5?texture2D(night,texUv).rgb*.9:d*.045;gl_FragColor=vec4(mix(n,d,blend),1.);}'
 });
}
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,96,64),p.id==='earth'?this.earthShader!:mat);group.add(mesh);
 const world={p,group,mesh,orbit,radius,angle:1.5+i*2.35} as {p:Planet,group:THREE.Group,mesh:THREE.Mesh,orbit:number,radius:number,angle:number,cloud?:THREE.Mesh};this.worlds.push(world);
 loader.load('/textures/'+p.id+'.jpg',tex=>{tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,this.renderer!.capabilities.getMaxAnisotropy());if(p.id==='earth'){this.earthShader!.uniforms['day'].value=tex;}else{mat.map=tex;mat.color.set(0xffffff);mat.needsUpdate=true;}this.textures.push(tex);loaded++;this.textureStatus='LOCAL PLANET TEXTURES '+loaded+'/8';},undefined,()=>{this.textureStatus='MAPS NOT INSTALLED: RUN npm run assets:download';});
 if(p.id==='earth'){
 const cloudMat=new THREE.MeshStandardMaterial({transparent:true,opacity:.26,depthWrite:false,roughness:1});
 const cloud=new THREE.Mesh(new THREE.SphereGeometry(radius*1.018,80,56),cloudMat);group.add(cloud);world.cloud=cloud;
 loader.load('/textures/earth-clouds.jpg',tex=>{tex.colorSpace=THREE.SRGBColorSpace;cloudMat.map=tex;cloudMat.alphaMap=tex;cloudMat.needsUpdate=true;this.textures.push(tex);},undefined,()=>{cloud.visible=false;});
 loader.load('/textures/earth-night.jpg',tex=>{tex.colorSpace=THREE.SRGBColorSpace;this.earthNight=tex;this.earthShader!.uniforms['night'].value=tex;this.earthShader!.uniforms['hasNight'].value=1;this.textures.push(tex);},undefined,()=>console.info('Optional night map missing'));
 const atmosphereMat=new THREE.ShaderMaterial({
  side:THREE.BackSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{lightDirection:{value:new THREE.Vector3(1,0,0)}},
  vertexShader:'varying vec3 normalW;varying vec3 eyeW;void main(){vec4 world=modelMatrix*vec4(position,1.);normalW=normalize(mat3(modelMatrix)*normal);eyeW=normalize(cameraPosition-world.xyz);gl_Position=projectionMatrix*viewMatrix*world;}',
  fragmentShader:'uniform vec3 lightDirection;varying vec3 normalW;varying vec3 eyeW;void main(){vec3 n=normalize(normalW);float rim=pow(1.-abs(dot(n,normalize(eyeW))),3.5);float sun=smoothstep(-.25,.5,dot(n,normalize(lightDirection)));gl_FragColor=vec4(.18,.49,1.,rim*(.07+.48*sun));}'
 });group.add(new THREE.Mesh(new THREE.SphereGeometry(radius*1.075,80,56),atmosphereMat));
 }
 if(p.id==='saturn'){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=4;const ctx=canvas.getContext('2d')!;
 const data=ctx.createImageData(1024,4);
 for(let x=0;x<1024;x++){const u=x/1023;const band=Math.abs(Math.sin(u*88)+.4*Math.sin(u*271));const gap=(u>.50&&u<.59)?.07:1;const fade=Math.min(1,u*15,(1-u)*15);for(let y=0;y<4;y++){const k=(y*1024+x)*4;data.data[k]=207;data.data[k+1]=188;data.data[k+2]=154;data.data[k+3]=Math.round((78+band*80)*gap*fade);}}ctx.putImageData(data,0,0);
 const ringTex=new THREE.CanvasTexture(canvas);ringTex.colorSpace=THREE.SRGBColorSpace;this.ringTexture=ringTex;
 const geo=new THREE.RingGeometry(radius*1.25,radius*2.45,256);
 const uv=geo.getAttribute('uv'),pos=geo.getAttribute('position');
 for(let k=0;k<uv.count;k++){const d=Math.hypot(pos.getX(k),pos.getY(k))/radius;uv.setXY(k,(d-1.25)/1.2,.5);}uv.needsUpdate=true;
 const ring=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:ringTex,side:THREE.DoubleSide,transparent:true,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.rotation.z=.28;group.add(ring);
 }
 this.createOrbitVisual(p.id,orbit);
 });
 window.addEventListener('keydown',this.onKeyDown);this.renderer.domElement.addEventListener('pointerdown',this.onDown);this.renderer.domElement.addEventListener('pointerup',this.onUp);
 this.observer=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;if(w&&h){this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer!.setSize(w,h);}});this.observer.observe(host);this.overviewActive=true;this.startFlight(new THREE.Vector3(0,155,215),new THREE.Vector3(),true);this.applyQuality();this.frame=requestAnimationFrame(this.renderFrame);void this.loadEphemeris(this.simulationDate);fetch('https://orbitlab-backend-git-main-ahmed-braieks-projects.vercel.app/api/planets').then(response=>response.ok?response.json():Promise.reject('Backend offline')).then((data:Planet[])=>{if(data.length===8)this.planets=data;}).catch(()=>{console.info('OrbitLab: backend unavailable, using local planet catalog');});
 }
 private createStarField(){
  // Stylized distance-layered stars: subtle independent scintillation, not actual atmospheric twinkling in space.
  const count=3500,positions=new Float32Array(count*3),colors=new Float32Array(count*3);
  const sizes=new Float32Array(count),phases=new Float32Array(count),rates=new Float32Array(count);
  const color=new THREE.Color();
  for(let i=0;i<count;i++){
   const azimuth=Math.random()*Math.PI*2,latitude=Math.asin(2*Math.random()-1);
   const radius=570+Math.random()*500;
   positions[i*3]=Math.cos(latitude)*Math.cos(azimuth)*radius;
   positions[i*3+1]=Math.sin(latitude)*radius;
   positions[i*3+2]=Math.cos(latitude)*Math.sin(azimuth)*radius;
   const tint=Math.random();
   color.set(tint<.68?0xe9f2ff:tint<.85?0xffedd1:tint<.96?0xbad6ff:0xffd2ad);
   colors[i*3]=color.r;colors[i*3+1]=color.g;colors[i*3+2]=color.b;
   const prominent=Math.random()<.035;
   sizes[i]=prominent?2.9+Math.random()*2.1:.85+Math.random()*1.5;
   phases[i]=Math.random()*Math.PI*2;
   rates[i]=.35+Math.random()*1.1;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
  geometry.setAttribute('aPhase',new THREE.BufferAttribute(phases,1));
  geometry.setAttribute('aRate',new THREE.BufferAttribute(rates,1));
  const material=new THREE.ShaderMaterial({
   uniforms:this.starUniforms,vertexColors:true,transparent:true,depthWrite:false,depthTest:true,
   blending:THREE.AdditiveBlending,
   vertexShader:`
    uniform float uTime;uniform float uPixelRatio;uniform float uBrightness;
    attribute float aSize;attribute float aPhase;attribute float aRate;
    varying vec3 vColor;varying float vLight;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.0);
      // Independent slow brightness changes: within roughly 12 percent.
      float flicker=.91+.09*sin(uTime*aRate+aPhase);
      vLight=flicker*uBrightness;
      vColor=color;
      gl_PointSize=clamp(aSize*uPixelRatio,1.0,8.0);
      gl_Position=projectionMatrix*mv;
    }
   `,
   fragmentShader:`
    varying vec3 vColor;varying float vLight;
    void main(){
      float r=length(gl_PointCoord-vec2(.5))*2.0;
      float core=1.0-smoothstep(.04,.36,r);
      float glow=(1.0-smoothstep(.15,1.0,r))*.25;
      float alpha=(core+glow)*vLight*.8;
      if(alpha<.012)discard;
      gl_FragColor=vec4(vColor,alpha);
    }
   `
  });
  this.starField=new THREE.Points(geometry,material);
  this.starField.frustumCulled=false;
  this.scene.add(this.starField);
 }
 private createOrbitVisual(id:string,radius:number){
  const segments=320;
  const points=Array.from({length:segments},(_,j)=>{
   const a=j/segments*Math.PI*2;
   return new THREE.Vector3(Math.cos(a)*radius,0,Math.sin(a)*radius);
  });
  const curve=new THREE.CatmullRomCurve3(points,true,'centripetal');
  const core=new THREE.LineLoop(
   new THREE.BufferGeometry().setFromPoints(points),
   new THREE.LineBasicMaterial({color:0x9dccf4,transparent:true,opacity:.42,depthWrite:false})
  );
  const glow=new THREE.Mesh(
   new THREE.TubeGeometry(curve,segments,.12,4,true),
   new THREE.MeshBasicMaterial({color:0x62baff,transparent:true,opacity:.095,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})
  );
  const halo=new THREE.Mesh(
   new THREE.TubeGeometry(curve,segments,.35,3,true),
   new THREE.MeshBasicMaterial({color:0x80c5ff,transparent:true,opacity:.04,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})
  );
  this.lines.push(core);
  this.orbitLayers.push({id,core,glow,halo});
  this.scene.add(core,glow,halo);
 }
 setQuality(event:Event){
 const value=(event.target as HTMLSelectElement).value;
 if(value!=='low'&&value!=='balanced'&&value!=='high')return;
 this.renderQuality=value;
 this.applyQuality();
 }
 private applyQuality(){
 if(!this.renderer)return;
 const ratio=this.renderQuality==='low'?1:this.renderQuality==='balanced'?1.5:2;
 this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,ratio));
 this.starUniforms.uPixelRatio.value=this.renderer.getPixelRatio();
 this.starUniforms.uBrightness.value=this.renderQuality==='low'?.78:this.renderQuality==='balanced'?1:1.16;
 for(const layer of this.orbitLayers){layer.glow.visible=this.renderQuality!=='low';layer.halo.visible=this.renderQuality==='high';}
 for(const w of this.worlds){
  w.cloud && (w.cloud.visible=this.renderQuality!=='low' && !!(w.cloud.material as THREE.MeshStandardMaterial).map);
 }
 }
 private onKeyDown=(event:KeyboardEvent)=>{
  const target=event.target as HTMLElement|null;
  if(target && ['INPUT','TEXTAREA','SELECT'].includes(target.tagName))return;
  if(event.key==='Escape'){this.observatoryVisible=false;this.asteroidsVisible=false;}
  else if(event.key.toLowerCase()==='f'){this.focus(this.selected);}
  else if(event.key.toLowerCase()==='o'){this.overview();}
  else if(event.code==='Space'){event.preventDefault();this.speed=this.speed===0?1:0;}
 };
 async loadEphemeris(date:string){
  const request=++this.requestCounter;this.scienceStatus='LOADING NASA/JPL HORIZONS VECTORS';this.ephemerisReady=false;this.speed=1;this.fraction=0;
  try {
   const response=await fetch('https://orbitlab-backend-git-main-ahmed-braieks-projects.vercel.app/api/ephemerides?date='+encodeURIComponent(date));
   if(!response.ok)throw new Error('JPL backend HTTP '+response.status);
   const data=await response.json() as Ephemeris;
   if(!Array.isArray(data.bodies)||data.bodies.length!==8||data.bodies.some(b=>b.positionsAu?.length!==3))throw Error('Incomplete ephemerides response');
   if(request!==this.requestCounter)return;
   this.ephemeris=data;this.ephemerisReady=true;
   this.scienceStatus=(data.staleCache?'CACHED':'NASA/JPL')+' HELIOCENTRIC POSITIONS · ECLIPTIC J2000 · '+date+' UTC';
   this.updateWorldPositions();
  }catch(e){if(request!==this.requestCounter)return;this.ephemerisReady=false;this.scienceStatus='JPL UNAVAILABLE — ILLUSTRATIVE ORBITS (NOT SCIENTIFIC)';console.warn('OrbitLab Horizons error',e);}
 }
 setDate(event:Event){const input=event.target as HTMLInputElement;if(/^\d{4}-\d{2}-\d{2}$/.test(input.value)){this.simulationDate=input.value;void this.loadEphemeris(input.value);}}
 changeDate(delta:number){
  const date=new Date(this.simulationDate+'T00:00:00Z');
  date.setUTCDate(date.getUTCDate()+delta);
  const next=date.toISOString().slice(0,10);
  if(next<'1900-01-02'||next>'2099-12-30')return;
  this.simulationDate=next;void this.loadEphemeris(next);
 }
 private displayPosition(vector:Vector3Au):THREE.Vector3{
  // Real heliocentric direction; compressed radial distance so inner and outer planets remain explorable.
  const r=Math.hypot(vector.xAu,vector.yAu,vector.zAu);
  const radius=10+28*Math.sqrt(r);
  const scale=radius/Math.max(r,.000001);
  return new THREE.Vector3(vector.xAu*scale,vector.zAu*scale,vector.yAu*scale);
 }
 private updateWorldPositions(){
  if(!this.ephemerisReady||!this.ephemeris)return;
  for(const world of this.worlds){
   const body=this.ephemeris.bodies.find(b=>b.id===world.p.id);
   if(!body)continue;
   const a=this.displayPosition(body.positionsAu[1]);
   const b=this.displayPosition(body.positionsAu[2]);
   world.group.position.copy(a.lerp(b,this.fraction));
  }
 }
 async toggleAsteroids(){this.asteroidsVisible=!this.asteroidsVisible;if(!this.asteroidsVisible)return;this.asteroidStatus='Loading from Spring Boot and NASA/JPL...';try{const res=await fetch('https://orbitlab-backend-git-main-ahmed-braieks-projects.vercel.app/api/asteroids/close-approaches');if(!res.ok)throw Error('Backend returned '+res.status);const payload=await res.json() as {asteroids:Record<string,string>[],cached?:boolean};this.asteroids=payload.asteroids??[];this.asteroidStatus=payload.cached?'Showing cached JPL data':'NASA/JPL data received from Java backend';}catch(e){this.asteroidStatus='Could not load JPL data. Check backend connection.';}}
 focus(id:string,immediate=false){
 this.selected=id;this.overviewActive=false;
 const w=this.worlds.find(x=>x.p.id===id);if(!w||!this.controls)return;
 const distance=Math.max(w.radius*5.2,12);
 const direction=this.camera.position.clone().sub(this.controls.target).normalize();
 if(direction.lengthSq()<.001)direction.set(.5,.3,1).normalize();
 const destination=w.group.position.clone().addScaledVector(direction,distance);
 const target=w.group.position.clone();
 this.followedPosition.copy(target);
 this.startFlight(destination,target,immediate);
 }
 overview(){
 this.overviewActive=true;this.startFlight(new THREE.Vector3(0,155,215),new THREE.Vector3(),false);
 }
 toggleAutoOrbit(){
 this.autoOrbit=!this.autoOrbit;if(this.controls)this.controls.autoRotate=this.autoOrbit;
 }
 private startFlight(position:THREE.Vector3,target:THREE.Vector3,immediate:boolean){
 if(!this.controls)return;
 if(immediate){this.flight=undefined;this.camera.position.copy(position);this.controls.target.copy(target);this.controls.update();return;}
 this.flight={elapsed:0,duration:1.45,fromPos:this.camera.position.clone(),fromTarget:this.controls.target.clone(),toPos:position,toTarget:target};
 this.controls.enabled=false;
 }
 private onDown=(e:PointerEvent)=>{this.down={x:e.clientX,y:e.clientY};};
 private onUp=(e:PointerEvent)=>{if(Math.hypot(e.clientX-this.down.x,e.clientY-this.down.y)>5)return;const rect=this.renderer!.domElement.getBoundingClientRect();this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);this.ray.setFromCamera(this.pointer,this.camera);const hit=this.ray.intersectObjects(this.worlds.map(w=>w.mesh),false)[0];const world=this.worlds.find(w=>w.mesh===hit?.object);if(world)this.focus(world.p.id);};
 private renderFrame=(now:number)=>{const dt=Math.min((now-this.last)/1000,.05);this.last=now;this.fpsFrames++;if(now-this.fpsStart>=1000){this.fps=Math.round(this.fpsFrames*1000/Math.max(1,now-this.fpsStart));this.fpsFrames=0;this.fpsStart=now;}
 if(this.ephemerisReady){
  if(this.speed>0){
   this.fraction=Math.min(1,this.fraction+dt*this.speed/120);
   if(this.fraction>=1){this.speed=0;this.scienceStatus='NASA/JPL END OF LOADED DAY · SELECT NEXT DAY';}
  }
  this.updateWorldPositions();
 }else{
  for(const w of this.worlds){w.angle+=dt*this.speed*90/w.p.orbitalPeriodDays;w.group.position.set(Math.cos(w.angle)*w.orbit,0,Math.sin(w.angle)*w.orbit);}
 }
 for(const w of this.worlds){w.mesh.rotation.y+=dt*.014;if(w.cloud)w.cloud.rotation.y+=dt*.022;}
 const earth=this.worlds.find(w=>w.p.id==='earth');if(earth){const sun=earth.group.position.clone().negate().normalize();this.earthShader?.uniforms['lightDirection'].value.copy(sun);const atmospheric=earth.group.children.find(x=>x!==earth.mesh&&x!==earth.cloud&&x instanceof THREE.Mesh&&x.material instanceof THREE.ShaderMaterial) as THREE.Mesh|undefined;if(atmospheric)(atmospheric.material as THREE.ShaderMaterial).uniforms['lightDirection'].value.copy(sun);}
 this.starUniforms.uTime.value=now*.001;
 for(const layer of this.orbitLayers){
  const selected=layer.id===this.selected;
  layer.core.visible=this.showOrbits;
  layer.glow.visible=this.showOrbits && this.renderQuality!=='low';
  layer.halo.visible=this.showOrbits && this.renderQuality==='high';
  (layer.core.material as THREE.LineBasicMaterial).opacity=selected?.77:.42;
  (layer.glow.material as THREE.MeshBasicMaterial).opacity=selected?.19:.095;
  (layer.halo.material as THREE.MeshBasicMaterial).opacity=selected?.085:.04;
 }
 const current=this.worlds.find(w=>w.p.id===this.selected);
 if(this.controls){
  if(this.flight){
   const f=this.flight;f.elapsed+=dt;const progress=Math.min(1,f.elapsed/f.duration);
   const eased=1-Math.pow(1-progress,3);
   const movingTarget=!this.overviewActive&&current?current.group.position:new THREE.Vector3();
   const target=f.toTarget.clone().lerp(movingTarget,progress);
   const pos=f.toPos.clone().add(movingTarget.clone().sub(f.toTarget));
   this.camera.position.copy(f.fromPos).lerp(pos,eased);this.controls.target.copy(f.fromTarget).lerp(target,eased);
   if(progress>=1){this.flight=undefined;this.controls.enabled=true;this.followedPosition.copy(this.controls.target);}
  }else if(!this.overviewActive&&current){
   const displacement=current.group.position.clone().sub(this.followedPosition);
   this.camera.position.add(displacement);this.controls.target.add(displacement);
   this.followedPosition.copy(current.group.position);
  }
  this.controls.update(dt);
 }
 this.renderer?.render(this.scene,this.camera);this.frame=requestAnimationFrame(this.renderFrame);};
 ngOnDestroy(){cancelAnimationFrame(this.frame);window.removeEventListener('keydown',this.onKeyDown);this.observer?.disconnect();this.renderer?.domElement.removeEventListener('pointerdown',this.onDown);this.renderer?.domElement.removeEventListener('pointerup',this.onUp);this.controls?.dispose();this.scene.traverse(o=>{const m=o as THREE.Mesh;m.geometry?.dispose();if(m.material)(Array.isArray(m.material)?m.material:[m.material]).forEach(x=>x.dispose());});this.textures.forEach(x=>x.dispose());this.ringTexture?.dispose();this.renderer?.dispose();}
}
