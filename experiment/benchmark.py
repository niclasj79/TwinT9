"""Reproduce from the project root after node experiment/export.mjs. See START.txt."""
import re, json, glob, math, random, itertools, urllib.request, collections
import numpy as np
from wordfreq import top_n_list, word_frequency
from pathlib import Path
w=Path('experiment')
pins={'en':('UD_English-EWT','491be069d36e378f67c29f183699eea88308ea42','en_ewt'),'sv':('UD_Swedish-Talbanken','0185ae1fb4728ae501bf2a329b958e6c6acb9c8d','sv_talbanken')}
langs=['en','sv']
rng=random.Random(9217)
order=json.loads((w/'order.json').read_text())
alphabet='abcdefghijklmnopqrstuvwxyzåäö'
initial=['abcåä','def','ghi','jkl','mnoö','pqrs','tuv','wxyz']
dev={};freq={};mix={};orig={};wide={}
def bare(t):return t.replace("'","")
for l in langs:
    good=re.compile(r"[a-z]+(?:'[a-z]+)?" if l=='en' else '[a-zåäö]+')
    orig[l]=[s for s in order[l] if good.fullmatch(s)]
    words=[t for t in top_n_list(l,55000) if good.fullmatch(t)]
    F={t:word_frequency(t,l) for t in words}
    freq[l]=F
    mix[l]=sorted(orig[l],key=lambda t:-F.get(t,0))
    wide[l]=sorted(dict.fromkeys(orig[l]+[t for t in words if 1<len(t)<=24 and chr(39) not in t]),key=lambda t:-F.get(t,0))
    known=set(orig[l]);dev[l]=[(bare(t),F[t]) for t in words[:5000] if t in known]
    print(l,len(orig[l]),len(words),len(dev[l]),flush=True)
(w/'wide.json').write_text(json.dumps(wide,ensure_ascii=False,separators=(',',':')))
(w/'adapted.json').write_text(json.dumps(mix,ensure_ascii=False,separators=(',',':')))
def key(groups):return {c:str(i) for i,g in enumerate(groups) for c in g}
def partition_score(gr):
    tr=str.maketrans(key(gr));v=0
    for l in langs:
        seen={}
        for t,p in dev[l]:
            if len(t)>8:continue
            k=t.translate(tr);at=seen.get(k,0)
            if at:v+=p*(1 if at==1 else 1.4 if at==2 else 1.75+len(t)*.5)
            seen[k]=at+1
    return v
groups=initial.copy();score=partition_score(groups);best=groups[:];elite=score
for t in range(1200):
    a,b=rng.sample(range(8),2);g=groups.copy()
    x,y=rng.choice(g[a]),rng.choice(g[b])
    if (x in 'åäö') or (y in 'åäö'):continue
    g[a]=g[a].replace(x,y);g[b]=g[b].replace(y,x)
    v=partition_score(g)
    if v<score or rng.random()<math.exp((score-v)/(.006*(1-t/1200)+.0001)):groups,score=g,v
    if v<elite:best,elite=g[:],v
best=[''.join(sorted(g)) for g in best]
def table(gr,l,ranking):
    k=key(gr)
    bucket=collections.defaultdict(list)
    for t in ranking:
        try:s=''.join(k[c] for c in bare(t))
        except KeyError:continue
        bucket[s].append(t)
    return bucket
def assign(gr):
    # Physical slots 0–3: left ← ↑ → ↓, then right. Include the accept tap after each word.
    k=key(gr);rows=np.array(list(itertools.permutations(range(8))),dtype=np.int16)
    left=rows<4;same=left[:,:,None]==left[:,None,:]
    opp=same & ((np.abs(rows[:,:,None]-rows[:,None,:])==2))
    moved=(rows!=np.arange(8)).sum(1)/8
    costs=.016*moved
    for l in langs:
        g=np.zeros(8);pair=np.zeros((8,8));edge=np.zeros(8);words=0.
        for t,p in dev[l]:
            z=[int(k[c]) for c in t]
            for i in z:g[i]+=p
            for i,j in zip(z,z[1:]):pair[i,j]+=p
            edge[z[-1]]+=p;words+=p
        den=g.sum()+words
        L=(left@g+words)/den
        rep=((same*pair).sum((1,2))+left@edge)/g.sum()
        rev=(opp*pair).sum((1,2))/g.sum()
        costs+=.5*(1.15*abs(L-.5)+.47*rep+.13*rev)
    return [gr[i] for i in rows[costs.argmin()].argsort()]
motion=assign(initial);new=assign(best)
schemes={'Original':initial,'Motion':motion,'Frequency':initial,'Orbit':new,'OrbitRank':new,'Bridge':initial,'OrbitPlus':new}
ranks={'Original':orig,'Motion':orig,'Frequency':mix,'Orbit':mix,'OrbitRank':orig,'Bridge':wide,'OrbitPlus':wide}
print(schemes,flush=True)
def stats(gr,l,ranking,batch,examples=False):
    dic=table(gr,l,ranking);k=key(gr)
    ct=collections.Counter();demo=[]
    for t,n in batch.items():
        if not n:continue
        s=''.join(k[c] for c in bare(t));keys=[int(c) for c in s]
        match=dic.get(s,[])
        ix=match.index(t) if t in match else -1
        ct['words']+=n;ct['letters']+=n*len(keys);ct['top1']+=n*(ix==0);ct['top3']+=n*(0<=ix<3)
        ct['oov']+=n*(ix==-1);ct['ambiguous']+=n*(len(match)>1)
        ct['ring']+=n*(ix in (1,2));ct['spell']+=n*(ix<0 or ix>=3)
        # One swipe per letter. One confirm or one ring selection. Spell needs a ring, re-entry and confirm.
        fallback=ix<0 or ix>=3
        ct['extra']+=n*((len(keys)+1) if fallback else 0)
        ct['repeat']+=n*sum(x==y for x,y in zip(keys,keys[1:]))
        ct['reversal']+=n*sum(x//4==y//4 and abs(x-y)==2 for x,y in zip(keys,keys[1:]))
        hand=[x//4 for x in keys]+[1 if ix in (1,2) or fallback else 0]
        if fallback:hand +=[x//4 for x in keys]+[0]
        ct['left']+=n*hand.count(0);ct['actions']+=n*len(hand)
        ct['within']+=n*(len(hand)-1)
        ct['same']+=n*sum(x==y for x,y in zip(hand,hand[1:]))
        if examples and ix>0:demo.append([int(n),t,match[:3]])
    r={k:int(v) for k,v in ct.items()};r['examples']=sorted(demo,reverse=True)[:8]
    return r
def evaluation(l):
    repo,rev,slug=pins[l]
    source=Path('..')/repo/(slug+'-ud-test.conllu')
    if not source.exists():
        source.parent.mkdir(parents=True,exist_ok=True)
        source.write_bytes(urllib.request.urlopen('https://raw.githubusercontent.com/UniversalDependencies/'+repo+'/'+rev+'/'+source.name).read())
    text=[x[9:] for x in source.read_text().splitlines() if x.startswith('# text = ')]
    pat=r"[a-z]+(?:'[a-z]+)?" if l=='en' else '[a-zåäö]+'
    samples=[re.findall(pat,s.lower().replace('’',"'")) for s in text]
    hold=collections.Counter(t for sentence in samples for t in sentence)
    # Bootstrap by sentence so repeated terms in one sentence move together.
    crit=[];pairs=[]
    for name in schemes:
        groups=schemes[name];lookup=key(groups);tab=table(groups,l,ranks[name][l])
        crit.append(np.array([sum(tab.get(''.join(lookup[c] for c in bare(t)),[None])[0]==t for t in a) for a in samples]))
    generator=np.random.default_rng(832)
    total=np.array(list(map(len,samples)))
    for i in range(1500):
        ix=generator.integers(0,len(samples),len(samples));pairs.append([float(c[ix].sum()/total[ix].sum()) for c in crit])
    pair=np.array(pairs)*100
    ci={name:np.quantile(pair[:,j]-pair[:,0],[.025,.975]).tolist() for j,name in enumerate(schemes)}
    ww=list(freq[l]);p=np.array(list(freq[l].values()))
    sim=dict(zip(ww,np.random.default_rng(401).multinomial(1000000,p/p.sum()).tolist()))
    return dict(n=len(samples),ci=ci,external={name:stats(g,l,ranks[name][l],hold,True) for name,g in schemes.items()},model={name:stats(g,l,ranks[name][l],sim) for name,g in schemes.items()})
summary={'sizes':{l:{'stock':len(orig[l]),'expanded':len(wide[l])} for l in langs},'schemes':schemes,'pins':pins,'data':{l:evaluation(l) for l in langs}}
(w/'results.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False))
for l,d in summary['data'].items():
 for a,r in d['external'].items():
    print(l,a,r['words'],[round(100*r[k]/r[z],2) for k,z in [('top1','words'),('top3','words'),('left','actions'),('same','within'),('spell','words')]],d['ci'][a])
