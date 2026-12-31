// Slow northern lights behind every screen, drawn small and stretched so it costs little battery.
export function sky(cv){
  const gl=cv.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});if(!gl)return;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},P=gl.createProgram();
  gl.attachShader(P,sh(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(P,sh(gl.FRAGMENT_SHADER,`precision highp float;uniform vec2 r;uniform float t;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float ribbon(vec2 u,float y,float s,float k){float w=y+.16*sin(u.x*1.7+t*s+k)+.13*n(vec2(u.x*2.3+k,t*s*1.3));float d=u.y-w;
float rays=.55+.45*n(vec2(u.x*13.+k*5.,t*s*2.+u.y*.6));return rays*(d>0.?exp(-d*4.2):exp(d*26.));}
void main(){vec2 u=gl_FragCoord.xy/r.y;float y=gl_FragCoord.y/r.y;
vec3 c=mix(vec3(.055,.10,.27),vec3(.018,.028,.105),smoothstep(0.,.9,y));
c+=vec3(.10,.78,.66)*ribbon(u,.50,.10,0.)*.62;
c+=vec3(.86,.26,.58)*ribbon(u,.62,.07,3.1)*.40;
c+=vec3(.26,.40,.95)*ribbon(u,.36,.05,6.4)*.42;
c+=vec3(1.,.66,.30)*exp(-y*7.)*.13;
gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)*.012,1.);}`));
  gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))return;gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.bindAttribLocation(P,0,'p');gl.vertexAttribPointer(gl.getAttribLocation(P,'p'),2,gl.FLOAT,false,0,0);
  const R=gl.getUniformLocation(P,'r'),Tm=gl.getUniformLocation(P,'t'),calm=matchMedia('(prefers-reduced-motion: reduce)');let last=0;
  const draw=ts=>{gl.viewport(0,0,cv.width,cv.height);gl.uniform2f(R,cv.width,cv.height);gl.uniform1f(Tm,ts/1000+40);gl.drawArrays(gl.TRIANGLES,0,3)};
  const size=()=>{cv.width=Math.ceil(innerWidth/2.2);cv.height=Math.ceil(innerHeight/2.2);draw(last)};addEventListener('resize',size);size();
  const loop=ts=>{if(!calm.matches&&ts-last>40){last=ts;draw(ts)}requestAnimationFrame(loop)};requestAnimationFrame(loop);
}
