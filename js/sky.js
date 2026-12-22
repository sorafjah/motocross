// 空：雲と遠くの山なみを1回だけ描いてテクスチャにし、ドームに貼る。映りこみ（環境光）にも使う
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
export const TEST = { badSky: false };
export const THEMES = {
  day: {
    sun: [0.52, 0.62, 0.45], sunC: 0xfff0d8, sunI: 3.5, envI: 0.34, hemi: [0xc4daf0, 0x6b5a3c, 0.95], fog: 0xb9cbd9, fogD: 0.0021, exp: 0.92,
    zen: [0.09, 0.24, 0.58], hor: [0.62, 0.76, 0.9], glow: [1.0, 0.86, 0.62], cloud: [1.0, 0.99, 0.97], cloudD: [0.5, 0.57, 0.68], cover: 0.5,
    m1: [0.36, 0.49, 0.62], m2: [0.2, 0.32, 0.36], m3: [0.075, 0.15, 0.085], mesa: 0,
    dA: [0.098, 0.052, 0.027], dB: [0.30, 0.185, 0.10], dE: [0.36, 0.235, 0.135], gA: [0.075, 0.125, 0.022], gB: [0.17, 0.20, 0.055], gS: 1.0, dust: 0x9a7553, clod: 0x4a2f1c, dirt: [0.17, 0.1, 0.055],
  },
  sunset: {
    sun: [-0.72, 0.30, 0.42], sunC: 0xffb478, sunI: 4.1, envI: 0.34, hemi: [0xd8b4b0, 0x8a4f32, 1.0], fog: 0xe0a676, fogD: 0.0024, exp: 0.92,
    zen: [0.1, 0.2, 0.5], hor: [1.0, 0.58, 0.3], glow: [1.5, 0.75, 0.3], cloud: [1.35, 0.72, 0.42], cloudD: [0.5, 0.3, 0.34], cover: 0.46,
    m1: [0.62, 0.36, 0.33], m2: [0.44, 0.2, 0.15], m3: [0.27, 0.1, 0.055], mesa: 1,
    dA: [0.2, 0.082, 0.034], dB: [0.48, 0.24, 0.105], dE: [0.55, 0.29, 0.13], gA: [0.42, 0.205, 0.092], gB: [0.5, 0.29, 0.14], gS: 0.0, dust: 0xc58a5a, clod: 0x7a4322, dirt: [0.33, 0.155, 0.07],
  },
};
export function makeSky(renderer, th, hi) {
  const W = hi ? 4096 : 2048, H = hi ? 1024 : 640, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
  const v = a => new THREE.Vector3(...a), sun = v(th.sun).normalize();
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { sun: { value: sun }, zen: { value: v(th.zen) }, hor: { value: v(th.hor) }, glow: { value: v(th.glow) }, cl: { value: v(th.cloud) }, cd: { value: v(th.cloudD) }, cover: { value: th.cover }, m1: { value: v(th.m1) }, m2: { value: v(th.m2) }, m3: { value: v(th.m3) }, mesa: { value: th.mesa } },
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float; varying vec2 u; uniform vec3 sun,zen,hor,glow,cl,cd,m1,m2,m3; uniform float cover,mesa;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<7;i++){s+=a*n(p);p=m*p+7.3;a*=.5;}return s;}
float cloud(vec2 p){vec2 w=vec2(fb(p*.7+3.),fb(p*.7+11.));float d=fb(p+w*1.1);return smoothstep(1.-cover,1.-cover+.27,d);}
float ridge(float a,float f,float s,float sharp){ // 円にそってつながるノイズ
 vec2 c=vec2(cos(a),sin(a))*f; float v=0.,m=.5; for(int i=0;i<6;i++){float q=n(c+s);v+=m*mix(q,1.-abs(q*2.-1.),sharp);c=c*2.03+3.1;m*=.5;} return v;}
void main(){ float el=mix(-.18,1.5708,u.y*u.y*.75+u.y*.25), az=(u.x-.5)*6.28318; vec3 d=vec3(cos(el)*sin(az),sin(el),cos(el)*cos(az));
 float y=max(d.y,0.), mu=max(dot(d,sun),0.); vec3 c=mix(hor,zen,1.-exp(-y*3.4)); vec3 hz=hor;
 vec2 sh=normalize(sun.xz); float az2=max(dot(d.xz/(length(d.xz)+1e-4),sh),0.); c+=glow*(pow(mu,5.)*(.14+mesa*.16)+pow(mu,40.)*.3+pow(mu,400.)*.8)+glow*pow(az2,3.)*exp(-y*5.)*.18*(.4+mesa);
 c+=glow*smoothstep(.99972,.9999,mu)*26.;
 if(d.y>.015){ vec2 p=d.xz/(d.y+.16)*1.25+vec2(3.1,1.7); float k=cloud(p); if(k>.003){ vec2 s2=sun.xz/(sun.y+.3)*.11; float o=0.; for(int i=1;i<=4;i++)o+=cloud(p+s2*float(i)*.6); float lit=exp(-o*.62); vec3 cc=mix(cd,cl,lit)+glow*pow(mu,10.)*(1.-k)*.9; cc=mix(cc,mix(hz,cc,.35),exp(-y*7.)); c=mix(c,cc,k*smoothstep(.015,.13,d.y)*.95);} 
  float ci=smoothstep(.5,.85,fb(vec2(p.x*.35,p.y*1.5)+20.)); c=mix(c,cl*.95+.05,ci*.22*smoothstep(.05,.35,d.y)); }
 // 遠くの山
 float r1=.045+.085*ridge(az,3.2,4.,.8), r2=.02+.075*ridge(az,5.1,13.,.7), r3=.004+.04*ridge(az,11.,27.,.3);
 if(mesa>.5){ float q=ridge(az,3.4,31.,.0); float t=smoothstep(.47,.5,q)*.055+smoothstep(.55,.57,q)*.045; r1=.02+t+.012*ridge(az,30.,2.,.3); q=ridge(az,4.1,8.,.0); r2=.012+smoothstep(.5,.53,q)*.075*(.85+.15*n(vec2(az*40.,1.))); r3=.004+.026*ridge(az,9.,5.,.4); }
 float e=d.y, px=.0022; vec3 L=vec3(0.);
 float s1=.72+.55*n(vec2(az*70.,e*150.))*(.6+mesa*.6), s2=.65+.7*fb(vec2(az*60.,e*220.)), s3=.45+1.1*fb(vec2(az*130.,e*300.));
 if(mesa>.5){ s1*=.92+.1*sin(e*420.+n(vec2(az*20.,0.))*3.); s2*=.9+.13*sin(e*330.+n(vec2(az*14.,3.))*4.); }
 float face=.8+.35*az2;
 c=mix(c,mix(m1*s1*face,hz,.42-mesa*.2),smoothstep(r1+px,r1-px,e)); c=mix(c,mix(m2*s2*face,hz,.28),smoothstep(r2+px,r2-px,e)); c=mix(c,mix(m3*s3*face,hz,.2),smoothstep(r3+px,r3-px,e));
 c=mix(c,hz*.94,smoothstep(.02,-.03,e)); gl_FragColor=vec4(max(c,0.),1.); }`,
  });
  const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; s.add(q); const cam = new THREE.Camera(), old = renderer.getRenderTarget(), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; 
  // 重いので、たてに分けて少しずつ描く（古い端末で1回の処理が長くなりすぎないように）
  const ac = renderer.autoClear; renderer.autoClear = false; rt.scissorTest = true; for (let i = 0; i < 12; i++) { rt.scissor.set(Math.round(i * W / 12), 0, Math.ceil(W / 12) + 1, H); renderer.setRenderTarget(rt); renderer.render(s, cam); renderer.getContext().flush(); } rt.scissorTest = false; renderer.autoClear = ac; renderer.setRenderTarget(old);
  const dm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec3 d; void main(){d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*400.,1.); gl_Position=vec4(p.xy,p.w*.99999,p.w);}', fragmentShader: `uniform sampler2D t; varying vec3 d; void main(){vec3 v=normalize(d); float el=asin(clamp(v.y,-1.,1.)); float k=clamp((el+.18)/(1.5708+.18),0.,1.); float y=(-.25+sqrt(.0625+3.*k))/1.5; float x=atan(v.x,v.z)/6.28318+.5; gl_FragColor=textureGrad(t,vec2(x,y),vec2(0.),vec2(0.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), dm); dome.frustumCulled = false; dome.renderOrder = -10;
  // ちゃんと描けたかを小さく描いて確かめ、まっ黒なら かんたんな空に切りかえる
  let bad = false; { const t = new THREE.WebGLRenderTarget(8, 8), c = new THREE.PerspectiveCamera(80, 1, 0.1, 1000), e = new THREE.Scene(), px = new Uint8Array(256); c.lookAt(sun.x, 0.5, sun.z); e.add(dome); renderer.setRenderTarget(t); renderer.render(e, c); renderer.readRenderTargetPixels(t, 0, 0, 8, 8, px); renderer.setRenderTarget(old); let m = 0; for (let i = 0; i < 256; i += 4) m += px[i] + px[i + 1] + px[i + 2]; t.dispose(); e.remove(dome); bad = m < 3000 || TEST.badSky; }
  if (bad) { dm.dispose(); dome.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: v(th.hor) }, b: { value: v(th.zen) } }, vertexShader: dm.vertexShader, fragmentShader: 'uniform vec3 a,b; varying vec3 d; void main(){ gl_FragColor=vec4(mix(a,b,1.-exp(-max(normalize(d).y,0.)*3.4)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }); }
  const es = new THREE.Scene(); es.add(dome); const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(es, 0.02, 0.1, 10); pm.dispose(); renderer.toneMapping = tm; es.remove(dome); mat.dispose();
  return { dome, bad, env: env.texture, sun, dispose() { rt.dispose(); env.dispose(); dome.material.dispose(); dome.geometry.dispose(); } };
}
