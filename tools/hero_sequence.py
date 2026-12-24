#!/usr/bin/env python3
"""Rebuild the hero sequence (sequence/d for desktop, sequence/m for phones) from the source video.

Dev only: needs ffmpeg, Pillow, numpy and opencv-python-headless. It skips the still opening of the
video, spreads the motion evenly over 160 frames with optical flow and bakes the blue studio light in,
so the browser only has to draw pictures. Run tools/generate_seo.py afterwards.
"""
import subprocess
import tempfile
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
VIDEO = ROOT / '5dae82990e6d41dab0c886ad8da88529.mp4'
SOURCE = tempfile.TemporaryDirectory()  # workers inherit it (fork)
cv2.setNumThreads(1)

def load(n):
    return cv2.imread(f'{SOURCE.name}/s{n:03d}.png')[240:1680]
def flows(a,b):
    ga,gb=[cv2.resize(cv2.cvtColor(x,cv2.COLOR_BGR2GRAY),(540,720),interpolation=cv2.INTER_AREA) for x in (a,b)]
    d=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM);d.setFinestScale(1)
    up=lambda f:cv2.resize(cv2.GaussianBlur(f,(0,0),2),(1080,1440))*2
    return up(d.calc(ga,gb,None)),up(d.calc(gb,ga,None))
gy,gx=np.mgrid[0:1440,0:1080].astype(np.float32)
def mid(a,b,fl,t):
    f,g=fl
    w=lambda im,fx:cv2.remap(im,gx+fx[...,0].astype(np.float32),gy+fx[...,1].astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    A=w(a,-t*f);B=w(b,-(1-t)*g)
    # forward/backward consistency
    gb=w(g,f);err=np.linalg.norm(f+gb,axis=2);mag=np.linalg.norm(f,axis=2)
    c=np.clip(1-(err-2)/(4+.3*mag),0,1);c=cv2.GaussianBlur(c.astype(np.float32),(0,0),9)[...,None]
    # reject pixels that neither neighbour has nearby (flow gone wild) or where both warps disagree
    k=np.ones((49,49),np.uint8);W=cv2.addWeighted(A,1-t,B,t,0)
    lo=np.minimum(cv2.erode(a,k),cv2.erode(b,k)).astype(np.float32);hi=np.maximum(cv2.dilate(a,k),cv2.dilate(b,k)).astype(np.float32)
    out=np.maximum(lo-W,W-hi).max(axis=2);bad=np.clip((out-6)/14,0,1)
    dis=cv2.GaussianBlur(np.abs(A.astype(np.float32)-B).max(axis=2),(0,0),3);bad=np.maximum(bad,np.clip((dis-26)/30,0,1))
    bad=cv2.GaussianBlur(cv2.dilate(bad.astype(np.float32),np.ones((21,21),np.uint8)),(0,0),9)[...,None]
    c=c*(1-np.clip(bad,0,1))
    warped=A.astype(np.float32)*(1-t)+B.astype(np.float32)*t
    plain=a.astype(np.float32)*(1-t)+b*t
    return np.clip(warped*c+plain*(1-c),0,255).astype(np.uint8),float(mag.mean())

A,B,N=8,120,160
OUT={'d':ROOT/'sequence/d','m':ROOT/'sequence/m'}
def step(n):
    a,b=load(n),load(n+1);f=flows(a,b)[0];return float(np.median(np.linalg.norm(f,axis=2)))
def ramp(w,h,cx,cy,rx,ry,stops):
    y,x=np.mgrid[0:h,0:w].astype(np.float32);d=np.sqrt(((x/w-cx)/rx)**2+((y/h-cy)/ry)**2)
    p=[s[0] for s in stops];return np.stack([np.interp(d,p,[int(s[1][i:i+2],16)/255 for s in stops]) for i in (4,2,0)],-1).astype(np.float32)
GD=ramp(1080,1200,.66,.46,.66,.72,[(0,'a5dbf5'),(.4,'4aa3d3'),(.72,'17547c'),(1,'05080d')])
GM=ramp(720,960,.52,.42,.54,.48,[(0,'b9e4f8'),(.34,'3a8dbd'),(.68,'0b2a42'),(1,'05080d')])
def save(im,grade,g,path,q):
    im=im.astype(np.float32);im=im+.3*(im-cv2.GaussianBlur(im,(0,0),1.1))
    im=im*(1-g+g*grade);im=np.clip(im,0,255).astype(np.uint8)
    Image.fromarray(im[...,::-1]).save(path,'WEBP',quality=q,method=6)
def make(job):
    i,pos=job;n=min(int(pos),B-1);t=pos-n
    a,b=load(n),load(n+1)
    im=a if t<.04 else b if t>.96 else mid(a,b,flows(a,b),t)[0]
    g=max(0,1-1.7*i/(N-1));name=f'f{i+1:03d}.webp'
    save(im[35:1235],GD,g,f"{OUT['d']}/{name}",82 if i<45 else 68)
    save(cv2.resize(im,(720,960),interpolation=cv2.INTER_AREA),GM,g,f"{OUT['m']}/{name}",74 if i<45 else 62)
    return i
if __name__=='__main__':
    for d in OUT.values(): d.mkdir(parents=True,exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-i',str(VIDEO),'-vsync','0',f'{SOURCE.name}/s%03d.png'],check=True)
    with Pool(4) as p:
        w=np.array(p.map(step,range(A,B)));lim=np.percentile(w,85);w=np.minimum(w,lim)
        w=w+.35*w.mean()  # even motion, with a gentle floor
        c=np.concatenate([[0],np.cumsum(w)]);want=np.linspace(0,c[-1],N)
        pos=A+np.interp(want,c,np.arange(len(c)))
        for k in p.imap_unordered(make,list(enumerate(pos))): pass
    print('listo')
