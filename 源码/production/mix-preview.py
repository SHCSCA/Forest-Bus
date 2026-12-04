"""Re-render the scheduled WebAudio tones and voices from the Canvas playback."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io.wavfile import write

root=Path(__file__).resolve().parents[1]
dest=Path(sys.argv[1])
rate=44100
wave=np.zeros(rate*15,dtype='float32')
noise_rng=np.random.default_rng(131)

def sequence(points,t,base):
 if not points:return np.full(len(t),base)
 vals=np.full(len(t),points[0][1])
 previous=points[0]
 for k,end,kind in points[1:]:
  at,start,_=previous
  mask=(t>=at)&(t<k)
  part=(t[mask]-at)/max(.000001,k-at)
  if kind=='linear': vals[mask]=(1-part)*start+part*end
  elif kind=='exp': vals[mask]=np.exp((1-part)*np.log(max(start,.00001))+part*np.log(max(end,.00001)))
  else:vals[mask]=start
  vals[t>=k]=end
  previous=(k,end,kind)
 return vals

for evt in json.loads((dest/'preview.audio.json').read_text()):
 start=round(evt['at']*rate)
 if start>=len(wave) or start<0:continue
 if evt['kind'] in ('voice','call'):
  folder='voice' if evt['kind']=='voice' else 'calls'
  file=root/'assets'/folder/f"{evt['key']}.mp3"
  cmd=['ffmpeg','-loglevel','error','-i',str(file),'-f','f32le','-ar',str(rate),'-ac','1','pipe:1']
  sound=np.frombuffer(subprocess.check_output(cmd),'float32')*evt['volume']*.73
  limit=len(wave)-start if 'end' not in evt else round((evt['end']-evt['at'])*rate)
  n=max(0,min(len(sound),len(wave)-start,limit))
  wave[start:start+n]+=sound[:n]
  continue
 n=min(round((evt['end']-evt['at'])*rate),len(wave)-start)
 if n<=0:continue
 t=np.arange(n)/rate+evt['at']
 envelope=sequence(evt.get('envelope',[]),t,.13)
 if evt['kind']=='noise':
  f=evt['noiseFreq']
  sos=butter(2,[max(50,f*.48),min(rate*.42,max(150,f*1.8))],fs=rate,btype='bandpass',output='sos')
  samples=sosfilt(sos,noise_rng.uniform(-1,1,n))
 else:
  freq=sequence(evt.get('frequency',[]),t,440)
  phase=np.cumsum(freq/rate)
  samples=1-4*np.abs(phase%1-.5) if evt.get('shape')=='triangle' else np.sin(phase*2*np.pi)
 wave[start:start+n]+=evt['gain']*envelope*samples
wave=np.tanh(wave*1.61)*.91
write(dest/'preview.wav',rate,(wave*32760).astype('int16'))
