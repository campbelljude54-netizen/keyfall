"""Stores big float32 weights as float16 (half the download); the runtime widens them again on load."""
import onnx,sys,numpy as np
from onnx import numpy_helper as nh,helper as h
m=onnx.load(sys.argv[1]);g=m.graph;casts=[]
def halve(t,name):
    a=nh.to_array(t)
    if a.dtype!=np.float32 or a.size<256 or abs(a).max()>6e4: return None
    casts.append(h.make_node('Cast',[name+'_h'],[name],to=1)); return nh.from_array(a.astype(np.float16),name+'_h')
for i,t in enumerate(list(g.initializer)):
    n=halve(t,t.name)
    if n: g.initializer[i].CopyFrom(n)
nodes=casts+list(g.node); del g.node[:]; g.node.extend(nodes)
onnx.checker.check_model(m); onnx.save(m,sys.argv[2])
