"""既存のブラウザ版から描画と視線プレーヤーのみを再利用。Python 3.10 以上。"""
from pathlib import Path
import sys, re, zipfile, hashlib, zlib, struct

src = Path(__file__).resolve().parent
base = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else src.parent
out = Path(sys.argv[2]).resolve() if len(sys.argv)>2 else src/'dist'
page = (base/'demo/index.html').read_text('utf8')
parts = re.split('<script>(.*?)</script>',page,flags=re.S)
if len(parts)!=9 or 'prepareDuel' not in parts[5] or 'syncSoto' not in parts[7]:
    raise ValueError('対応するデモ版を指定してください')
files={}
def add(key, data):
    files[key]=data.encode('utf8') if isinstance(data,str) else data
for key in ('manifest.json','worker.js','parse.js','parse.html','read.js','visit.js','board.css','board.js',
            'OFL-shipporimincho.txt','OFL-zenkakugothicnew.txt'):
    add(key,(src/key).read_bytes())
for key in ('01.mp3','02.mp3','wind.mp3'):
    add('focus/sound/'+key,(base/'focus/sound'/key).read_bytes())
for key in ['vision_bundle.mjs','face.task','Apache-2.0.txt','NOTICE.txt']+[
        'vision_wasm'+v+'_internal'+ext for v in ('','_nosimd') for ext in ('.js','.wasm')]:
    add('focus/lib/'+key,(base/'focus/lib'/key).read_bytes())
# 見本の履修データと仮提出処理を含むスクリプトは使用しない。
html = parts[0].replace('視線BGMつきデモ','課題討伐').replace('見本のデモ。通信はしません。','')
html = html.replace('</head>','<link rel="stylesheet" href="../board.css"></head>')
html += parts[2]+parts[6]+'<script src="../board.js"></script>'
for key,index in [('three',3),('battle',5),('player',7)]:
    add('demo/'+key+'.js',parts[index].replace('デモ内の画面移動中も判定は続きます。','このタブを開いたまま使います。'))
    html+='<script src="'+key+'.js"></script>'
add('demo/index.html',html+parts[8])
def chunk(name,data):
    return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data))
def pixel(x,y):
    a,b=abs(x-63.5),y-63.5
    if a/44+abs(b)/55<1:
        return bytes((255,236,174,255) if b<-8 else (241,178,78,255) if x<64 else (188,101,45,255))
    return bytes((30,23,48,255 if max(a,abs(b))<52 or (a-51)**2+(abs(b)-51)**2<156 else 0))
pixels=b''.join(b'\0'+b''.join(pixel(x,y) for x in range(128)) for y in range(128))
add('icon.png',b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',128,128,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(pixels))+chunk(b'IEND',b''))
out.mkdir(parents=True,exist_ok=True)
archive=out/'UTOL-RPG-Chrome.zip'
with zipfile.ZipFile(archive,'w') as package:
    for key,data in sorted(files.items()):
        dest=out/'UTOL-RPG'/key
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(data)
        package.writestr(zipfile.ZipInfo('UTOL-RPG/'+key),data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=4)
with zipfile.ZipFile(archive) as package:
    assert not package.testzip()
    assert all(package.read('UTOL-RPG/'+key)==data for key,data in files.items())
print(archive, len(files), hashlib.sha256(archive.read_bytes()).hexdigest())
