// In-place radix-2 complex FFT, shared by the converter and the microphone listener.
const plans={};
export function fft(re,im){
  const n=re.length,{cos,sin,rev}=plans[n]||=plan(n);
  for(let i=0;i<n;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let s=2;s<=n;s*=2){const h=s/2,k=n/s;
    for(let i=0;i<n;i+=s)for(let j=0,w=0;j<h;j++,w+=k){const a=i+j,b=a+h,x=re[b]*cos[w]+im[b]*sin[w],y=im[b]*cos[w]-re[b]*sin[w];re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}
}
function plan(n){
  const cos=new Float64Array(n/2),sin=new Float64Array(n/2),rev=new Uint32Array(n),bits=Math.log2(n);
  for(let i=0;i<n/2;i++){cos[i]=Math.cos(2*Math.PI*i/n);sin[i]=Math.sin(2*Math.PI*i/n)}
  for(let i=0;i<n;i++)rev[i]=(rev[i>>1]>>1)|((i&1)<<(bits-1));
  return {cos,sin,rev};
}
