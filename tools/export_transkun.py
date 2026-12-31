"""Exports the MIT-licensed Transkun 2.0 piano model to three small ONNX graphs.
  backbone: mel features -> per-pitch context    scorer: context -> interval scores    heads: velocity + timing refinement
pip install torch transkun onnx onnxscript onnxruntime"""
import torch
if not hasattr(torch.jit,"script"): torch.jit.script=lambda f,*a,**k:f   # removed in new torch
import moduleconf, transkun, os, sys, numpy as np, json
torch.set_grad_enabled(False)
P=os.path.dirname(transkun.__file__); out=sys.argv[1]; os.makedirs(out,exist_ok=True)
cm=moduleconf.parseFromFile(P+'/pretrained/2.0.conf')
m=cm['Model'].module.TransKun(conf=cm['Model'].config)
ck=torch.load(P+'/pretrained/2.0.pt',map_location='cpu',weights_only=False)
print(m.load_state_dict(ck.get('best_state_dict',ck.get('state_dict')),strict=False)); m.eval()
m.backbone.useGradientCheckpoint=False
pitches=torch.tensor(m.targetMIDIPitch)
class Backbone(torch.nn.Module):
    def __init__(s): super().__init__(); s.b=m.backbone
    def forward(s,x): return s.b(x,outputIndices=pitches)[0]          # [90,T,D]
class Scorer(torch.nn.Module):
    def __init__(s): super().__init__(); s.map=m.scorer.map[0]; s.size=m.scorer.size
    def forward(s,ctx):
        q,k,d=s.map(ctx).split([s.size,s.size,1],-1)
        return (q/(s.size**.5))@k.transpose(-1,-2), d.squeeze(-1)       # x |e-b| and diagonal are added in JS
class Heads(torch.nn.Module):
    def __init__(s): super().__init__(); s.v=m.velocityPredictor; s.o=m.refinedOFPredictor
    def forward(s,a,b):
        x=torch.cat([a,b,a*b],-1); return s.v(x).argmax(-1).to(torch.int32), s.o(x)
sec=float(sys.argv[2]) if len(sys.argv)>2 else 16
import math
T=math.ceil(math.ceil(sec*44100)/1024)+1; D=256
def ex(mod,args,name,ins,outs,dyn):
    torch.onnx.export(mod,args,f'{out}/{name}.onnx',input_names=ins,output_names=outs,dynamic_axes=dyn,opset_version=17,dynamo=False)
ex(Backbone(),(torch.randn(1,T,229,6),),'backbone',['x'],['ctx'],None)
ex(Scorer(),(torch.randn(10,T,D),),'scorer',['ctx'],['s','d'],{'ctx':{0:'p',1:'t'}})
ex(Heads(),(torch.randn(7,D),torch.randn(7,D)),'heads',['a','b'],['vel','of'],{'a':{0:'n'},'b':{0:'n'}})
f=m.framewiseFeatureExtractor
wins=[v for k,v in f.named_buffers()]; print([(k,v.shape) for k,v in f.named_buffers()],[(k,v.shape) for k,v in f.named_parameters()])
torch.save(f,out+'/frontend.pt')
print('T',T)
