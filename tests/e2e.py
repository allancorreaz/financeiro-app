# teste de ponta a ponta com dados fictícios e Supabase simulado
import http.server,threading,functools,json,time,os,uuid,re
from playwright.sync_api import sync_playwright
import tempfile;W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web');S=tempfile.mkdtemp()
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8123),functools.partial(Q,directory=W));threading.Thread(target=srv.serve_forever,daemon=True).start()
B='http://127.0.0.1:8123';res=[]
def t(n,c):res.append((n,bool(c)));print('ok  ' if c else 'FALHOU',n)
SEED="""()=>{db=fresh();db.cats.forEach((c,i)=>c.id="c"+i);db.accounts[0].id="a1";db.accounts[0].initial=150000;db.accounts.push({id:'a2',name:'Carteira',initial:5000});
db.cards.push({id:'k1',name:'Nubank',bank:'nubank',final:'1234',limit:300000,close:28,due:5,acc:db.accounts[0].id});
db.goals.push({id:'g1',name:'Reserva',target:600000,saved:120000});db.cats[0].budget=80000;
const c=db.cats[0].id,r=db.cats.find(c=>c.type==='r').id,a=db.accounts[0].id,d=today(),m=d.slice(0,7);
const x=(i,o)=>({id:i,type:'d',desc:'x',val:100,date:d,time:'10:00',acc:a,card:'',inv:'',cat:c,sub:'',paid:true,...o});
db.tx.push(x('t1',{desc:'Mercado; "semana"',val:23590,sub:'Mercado'}),x('t2',{type:'r',desc:'Salário fictício',val:420000,cat:r}),x('t3',{desc:'=SOMA teste',val:999,paid:false}),
x('t4',{desc:'Fone 1/2',val:15000,acc:'',card:'k1',inv:m,group:'gr',n:1,of:2}),x('t5',{type:'t',desc:'Transferência',val:5000,to:'a2',cat:''}),x('t6',{type:'a',desc:'Reajuste de saldo',val:-1234,cat:''}));
db.invPaid['k1|'+m]=true;save();render()}"""
NORM="""()=>{const o={};for(const k of LISTAS)o[k]=[...db[k]].sort((a,b)=>a.id<b.id?-1:1).map(x=>{const y={};for(const[p,v]of Object.entries(x))if(!(v===''||v===undefined||v===null||(p==='budget'&&v===0)||(p==='subs'&&!v.length)))y[p]=v;return y});o.invPaid=db.invPaid;return estavel(o)}"""
with sync_playwright() as p:
    br=p.chromium.launch()
    pg=br.new_page(viewport={'width':390,'height':780},accept_downloads=True);errs=[];ext=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('request',lambda r:ext.append(r.url) if not r.url.startswith((B,'data:','blob:')) else None)
    reqs=[];pg.on('request',lambda r:reqs.append(r.url))
    pg.goto(B+'/index.html');pg.wait_for_selector('#cookies')
    t('banner aparece; medição não carrega antes',not any('insights' in u for u in reqs))
    pg.click('#cookies [data-c="0"]');t('rejeitar fecha e não carrega',pg.query_selector('#cookies') is None and not any('insights' in u for u in reqs))
    t('sem recurso de terceiros',not ext)
    pg.evaluate(SEED);orig=pg.evaluate(NORM)
    def go(v):pg.evaluate("v=>{view=v;close();render()}",v)
    for v in pg.evaluate("MENU"):go(v)
    t('todas as telas abrem',not errs)
    go('Importar e Exportar')
    files={}
    for v in ['xlsx','json','pdf','ofx']:
        with pg.expect_download() as d:pg.click(f'[data-a="exp"][data-v="{v}"]')
        files[v]=f'{S}/exp.{v}';d.value.save_as(files[v])
    csvs=[]
    print('erros',errs)
    pg.reload();go('Importar e Exportar')
    for m in pg.evaluate("Object.keys(MOD)"):
        pg.select_option('#modcsv',m)
        with pg.expect_download() as d:pg.click('[data-a="exp"][data-v="csv"]')
        f=f'{S}/exp-{m}.csv';d.value.save_as(f);csvs.append(f)
    def imp(f):
        go('Importar e Exportar');pg.evaluate("$('#toast').textContent=''");pg.set_input_files('#arq',f);time.sleep(1.5);print('DBG',pg.inner_text('#toast'),'|',pg.inner_text('#modal')[:200],errs,flush=True);return pg.inner_text('#toast')
    for k in ['xlsx','json']:
        m=imp(files[k]);t(f'{k}: reimportar não duplica ({m})',pg.evaluate(NORM)==orig)
        pg.evaluate("db=fresh();save()");imp(files[k]);n=pg.evaluate(NORM);t(f'{k}: aparelho limpo recupera tudo',pg.evaluate("db.tx.length===6&&db.cards.length===1&&db.goals.length===1&&db.accounts.length>=2&&db.cats[0]!==undefined"))
        if k=='json': t('json: idêntico ao original',n==orig)
        pg.evaluate(SEED)
    m=imp(files['ofx']);t(f'ofx: não duplica ({m})',pg.evaluate("db.tx.length")==6)
    pg.evaluate("db.tx=db.tx.filter(t=>t.id!=='t1');save()");imp(files['ofx']);t('ofx: recupera o que falta',pg.evaluate("db.tx.length===6&&db.tx.find(t=>t.id==='t1').val===23590"))
    pg.evaluate(SEED);orig=pg.evaluate(NORM)
    for f in csvs:imp(f)
    t('csv: reimportar todos não duplica',pg.evaluate(NORM)==orig)
    pg.evaluate("db.tx=[];db.goals=[];save()");[imp(f) for f in csvs if re.search('transacoes|objetivos',f)];t('csv: recupera lançamentos e objetivos',pg.evaluate(NORM)==orig)
    t('pdf válido',open(files['pdf'],'rb').read(5)==b'%PDF-')
    q=f'{S}/x.qif';open(q,'w').write('!Type:Bank\nD05/12/2026\nT-12.50\nPPadaria\n^\n')
    go('Importar e Exportar');pg.set_input_files('#arq',q);pg.wait_for_selector('#f');pg.click('#f button.btn:not(.sec)');t('qif importa',pg.evaluate("db.tx.some(t=>t.desc==='Padaria'&&t.val===1250&&t.type==='d')"))
    t('sem erro de JavaScript',not errs);print(errs)
    pg.close()
    # ---- nuvem simulada: dois aparelhos ----
    srvdb={}
    def api(route):
        rq=route.request;u=rq.url;me=rq.headers.get('authorization','Bearer anon')[7:]
        def j(x,s=200):route.fulfill(status=s,content_type='application/json',body=json.dumps(x))
        body=json.loads(rq.post_data or 'null')
        if '/auth/v1/signup' in u or '/auth/v1/token' in u:
            uid='u-'+body.get('email','x').split('@')[0];return j({'access_token':uid,'refresh_token':'r','expires_in':3600,'user':{'id':uid,'email':body.get('email')}})
        if 'consentimentos' in u:return j([{'id':1}])
        if 'minha_situacao' in u:return j({'admin':False,'plano':'gratis','situacao':'ativo'})
        if '/rpc/' in u or 'logout' in u:return j(None)
        if '/rest/v1/dados' in u:
            row=srvdb.get(me)
            if rq.method=='GET':return j([row] if row else [])
            if rq.method=='POST':srvdb[me]={'doc':body['doc'],'rev':1};return j([srvdb[me]])
            rev=int(re.search(r'rev=eq\.(\d+)',u).group(1))
            if row['rev']!=rev:return j([])
            srvdb[me]={'doc':body['doc'],'rev':body['rev']};return j([srvdb[me]])
        return j({},404)
    def device():
        c=br.new_context(service_workers='block');c.route('**/config.js',lambda r:r.fulfill(content_type='application/javascript',body=open(W+'/config.js').read().replace("SUPABASE_URL:''","SUPABASE_URL:'https://falso.supabase.co'").replace("SUPABASE_KEY:''","SUPABASE_KEY:'pk'")))
        c.route('https://falso.supabase.co/**',api);g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.goto(B+'/index.html');g.click('#cookies [data-c="0"]');return g
    def login(g,email,criar=False):
        g.evaluate("view='Conta';render()");g.fill('#email',email);g.fill('#senha','senha-ficticia')
        if criar:g.check('input[name=termos]');g.click('button[value=criar]')
        else:g.click('button[value=entrar]')
        g.wait_for_function("estado.startsWith('Sincron')",timeout=5000)
    def sync(g):g.evaluate("sincronizar()");time.sleep(.3)
    d1=device();d1.evaluate(SEED)
    d1.evaluate("view='Conta';render()");d1.fill('#email','ana@exemplo.test');d1.fill('#senha','senha-ficticia');d1.click('button[value=criar]');time.sleep(.3)
    t('sem aceite não cria conta',d1.evaluate("!ses"))
    login(d1,'ana@exemplo.test',True);t('migrou dados do aparelho',len(srvdb['u-ana']['doc']['tx'])==6)
    d2=device();d2.evaluate("db.tx.push({id:'n2',type:'d',desc:'No aparelho 2',val:700,date:today(),acc:db.accounts[0].id,card:'',cat:db.cats[0].id,paid:true});save()")
    login(d2,'ana@exemplo.test');doc=srvdb['u-ana']['doc']
    t('2º aparelho une sem perder',len(doc['tx'])==7);t('sem duplicar categorias/contas',len({c['name']+c['type'] for c in doc['cats']})==len(doc['cats']) and len(doc['accounts'])==2)
    sync(d1);d1.evaluate("db.tx=db.tx.filter(t=>t.id!=='t1');save()");sync(d1);sync(d2)
    t('exclusão propaga e não volta',d2.evaluate("!db.tx.some(t=>t.id==='t1')&&db.tx.length===6"))
    d2.evaluate("sair(false)");time.sleep(.5);login(d2,'bia@exemplo.test',True)
    t('outra conta no mesmo aparelho não herda dados',len(srvdb['u-bia']['doc']['tx'])==0)
    t('sem erro na nuvem',not errs);print(errs)
    # páginas públicas
    g=br.new_page(viewport={'width':360,'height':740})
    for f in ['conheca','privacidade','cookies','termos','cancelamento','obrigado','404']:
        g.goto(f'{B}/{f}.html');t(f'{f}: 1 h1 e sem rolagem lateral',len(g.query_selector_all('h1'))==1 and g.evaluate('document.documentElement.scrollWidth<=360'))
    br.close()
srv.shutdown();print(sum(c for _,c in res),'/',len(res))
