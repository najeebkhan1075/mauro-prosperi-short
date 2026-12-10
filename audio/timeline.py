# Mauro Prosperi picture/sound timeline. DUR is measured voice.wav.
import json, os, wave
FPS=30
_HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(_HERE)
VOICE=os.path.join(ROOT,"voice","voice.wav")
def _voice_dur():
    with wave.open(VOICE,"rb") as w: return w.getnframes()/w.getframerate()
DUR=_voice_dur(); TOTAL=int(round(DUR*FPS)); fr=lambda f:f/FPS
WORDS=json.load(open(os.path.join(ROOT,"voice","words.json"),encoding="utf-8"))
def word_start(word,occurrence=0):
    return float([w for w in WORDS if w["word"]==word][occurrence]["start"])
def word_end(word,occurrence=0):
    return float([w for w in WORDS if w["word"]==word][occurrence]["end"])
SENT={0:0.0,1:3.801,2:9.444,3:13.346,4:16.591,5:19.155,6:20.558,7:24.51,8:28.892,9:32.314,10:37.377,11:40.218,12:43.186,13:46.684,14:51.04,15:53.175,16:55.436,17:59.741,18:63.517,19:65.273}
HOOK_END=SENT[1]; SETTING_END=SENT[2]; HOOP=SENT[2]; SLIP=13.346
BURST=SENT[5]; BURST_SENT=SENT[6]; BLAST=SENT[10]; WALL=SENT[9]
GALLONS=SENT[6]; WAVE=SENT[8]; TEA=SENT[2]; WAKE=SENT[16]; SNAP=16.138
DIED2=SENT[19]; LUCKILY=SENT[5]; UNLUCKY=SENT[6]; VAT=SENT[12]; HOOPS=SENT[12]
STRAIN=44.934; BALLOON=SENT[14]; POP=52.329; AFTER=SENT[13]; CENTURY=SENT[19]
THEATRE=SENT[19]; STILL=SENT[19]; END=DUR
QUAKE=16.138  # "sandstorm." music dead stop
DROPOUT_START=QUAKE; RETURN=SENT[5]; CRASH=SNAP; BOWL_ANALOGY=SENT[12]; LAKE=SENT[17]
SECTIONS=[("hook",0.0,HOOK_END),("setting",HOOK_END,SETTING_END),("action",SETTING_END,QUAKE),("dropout",QUAKE,RETURN),("return",RETURN,BOWL_ANALOGY),("bowl",BOWL_ANALOGY,AFTER),("consequence",AFTER,LAKE),("callback",LAKE,DUR)]
def words(path): return json.load(open(path,encoding="utf-8"))
