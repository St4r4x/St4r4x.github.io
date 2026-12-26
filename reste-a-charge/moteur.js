// Moteur commun à l'app et à l'extension : règles du contrat AXA et lecture d'une fiche Doctolib.
// Aucune donnée ne sort du navigateur.
(() => {
// op/no : plafond de la base en % de BR, Sécu comprise (notice de base). Chaque option ajoute 100 % ou 200 % de BR.
// rate : taux Sécu. pf : participation (médecin) ou franchise (kiné). flat : forfaits base, + option 1, + option 2.
const K={
 gen:{l:'Médecin généraliste',op:3.7,no:2,rate:.7,pf:2,br:{s1:30,op:30,no:23,s3:.61},price:60,max:150},
 spe:{l:'Spécialiste (dermato, ophtalmo, gynéco, ORL…)',op:4.7,no:2,rate:.7,pf:2,br:{s1:31.5,op:26.5,no:23,s3:1.22},price:80,max:200},
 car:{l:'Cardiologue',op:4.7,no:2,rate:.7,pf:2,br:{s1:52.5,op:52.5,no:47.73,s3:1.22},price:120,max:300},
 psy:{l:'Psychiatre, neurologue',op:4.7,no:2,rate:.7,pf:2,br:{s1:52,op:52,no:42.5,s3:1.22},price:100,max:250},
 act:{l:'Chirurgie ou acte technique (sur devis)',op:4.7,no:2,rate:.7,pf:0,heavy:1,br:{s1:271.7,op:271.7,no:271.7},price:700,max:4000,h:"Recopiez la base Sécu indiquée sur le devis (« base de remboursement » de l'acte CCAM). À partir de 120 €, un forfait de 32 € remplace les 30 % non remboursés par la Sécu ; votre contrat de base le paie."},
 img:{l:'Imagerie (radio, échographie)',op:4.7,no:2,rate:.7,pf:2,br:{s1:50,op:50,no:50},price:90,max:400,h:"La base Sécu dépend de l'examen : demandez-la au centre et corrigez-la ici. Les 50 € sont un exemple."},
 kin:{l:'Kiné, infirmier, orthophoniste (sur ordonnance)',op:3.7,rate:.6,pf:1,br:17.92,price:40,max:120},
 ost:{l:'Ostéo, psychologue, acupuncture, diététique',flat:[65,10,20],cap:3,price:80,max:150,h:'La Sécu ne rembourse rien. Le contrat paie un forfait pour 3 séances par an au total.'},
 den:{l:'Consultation chez le dentiste',op:4.7,rate:.6,pf:0,br:23,price:50,max:200},
 cou:{l:'Couronne dentaire à tarif libre',op:5.7,rate:.6,pf:0,br:120,price:750,max:1500,h:'Les couronnes « 100 % Santé » sont sans reste à charge. Ce calcul vaut pour les autres, dans la limite de 3 par an.'},
 imp:{l:"Pose d'un implant dentaire",flat:[1015,157,315],cap:3,price:1200,max:2500,h:'Forfait par implant, 3 par an au maximum. La couronne posée dessus se calcule à part.'}
};
const doc=k=>!!K[k].no;
function calc({kind,sec,price,br,parc}){
 const k=K[kind];
 if(k.flat){const b=Math.min(price,k.flat[0]),r=price-b;return [0,1,2].map(i=>{const o=i?Math.min(r,k.flat[i]):0;return{ss:0,base:b,opt:o,me:r-o}})}
 const b=Math.min(price,br),gross=k.heavy&&br>=120?Math.max(0,b-32):b*k.rate,
  pen=doc(kind)&&!parc&&!k.heavy?Math.min(.4*b,10.6):0,pf=Math.min(k.pf,gross-pen),
  base=Math.max(0,Math.min(price,br*(doc(kind)&&(sec=='no'||sec=='s3')?k.no:k.op))-gross),left=Math.max(0,price-gross-base);
 return [0,1,2].map(i=>{const o=Math.min(left,br*i);return{ss:gross-pen-pf,base,opt:o,me:left-o+pen+pf}});
}
const many=(a,n)=>{const c=K[a.kind].cap||1e9,r=calc(a),i=Math.min(n,c),x=n-i;return r.map(v=>({ss:v.ss*n,base:v.base*i,opt:v.opt*i,me:v.me*i+a.price*x}))};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const eur=x=>{x=Math.round(x*100)/100||0;return x.toLocaleString('fr-FR',{minimumFractionDigits:x%1?2:0,maximumFractionDigits:2})+'\u00a0€'};

// --- Lecture d'une fiche Doctolib ---
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const PRO=[ // la première profession rencontrée dans la page l'emporte
 ['gen',/medecins? generaliste|medecin-generaliste/],['car',/cardiologue/],['psy',/(?:pedo|neuro)?-?psychiatre|neurologue/],
 ['kin',/kinesitherapeute|orthophoniste|infirmier|infirmiere|orthoptiste/],
 ['den',/chirurgiens?[- ]dentistes?|dentiste|orthodontiste/],
 ['ost',/osteopathe|psychologue|chiropracteur|dieteticien|podologue|psychomotricien|acupuncteur/],
 ['spe',/dermatologue|gynecologue|ophtalmologue|ophtalmologiste|\borl\b|rhumatologue|gastro-?enterologue|endocrinologue|pediatre|allergologue|chirurgien|urologue|pneumologue|radiologue|angiologue|phlebologue|nephrologue|geriatre|medecin du sport|medecin-du-sport|medecin/]
];
function metier(t){let best=null;for(const [k,r] of PRO){const m=r.exec(t);if(m&&(!best||m.index<best.i||(m.index==best.i&&m[0].length>best.n)))best={k,i:m.index,n:m[0].length}}return best}
function secteur(t){
 if(/non[ -]conventionne|deconventionne|conventionne(?:e|s|es)? (?:en )?secteur 3/.test(t))return['s3',true];
 const non=/non[ -]?optam|(?:non[ -]adherente?|sans|hors|n'adhere pas|n'a pas signe|non signataire)[^.\n]{0,40}(?:optam|option de pratique tarifaire)/.test(t),
  oui=!non&&/optam|option de pratique tarifaire|depassements? (?:d'honoraires )?(?:maitrises?|encadres?)/.test(t);
 // La phrase type « sur la base des tarifs de secteur 1 » figure sur les fiches de secteur 2 : exiger « conventionné secteur ».
 const m=/conventionne(?:e|s|es)? (?:en )?secteur ([12])/.exec(t);
 if(oui)return['op',true];if(non||/droit permanent/.test(t))return['no',true];
 if(m&&m[1]=='1')return['s1',true];
 return['no',false]; // secteur 2 sans précision, ou secteur introuvable : hypothèse la moins favorable
}
const NUM='(\\d{1,3}(?: \\d{3})+|\\d+)(?:[.,](\\d{1,2}))?',CUR='\\s*(?:€|euros?\\b|eur\\b)';
const PRICE=new RegExp(NUM+CUR,'gi'),RANGE=new RegExp(NUM+'\\s*(?:€|euros?|eur)?\\s*(?:à|a|et|-|–|—)\\s*'+NUM+CUR,'i');
const val=(a,b)=>parseFloat(a.replace(/ /g,'')+'.'+(b||0));
const BLA=/rembours|securite sociale|participation|depassement|communiques|franchise|cookies|abonnement|prevoir|majoration|sera demande|supplement de/;
const sansNotes=s=>s.replace(/\([^)]*(?:€|base de remb)[^)]*\)/gi,' ').replace(/\s+/g,' ').replace(/\s*[.,;:]+\s*$/,'').trim();
// « (base de remboursement : 23€ sans courrier, 60€ avec) » : on retient la plus basse.
function tarif(l,lo,hi,src=l){
 const m=/base (?:de )?(?:remboursement|secu(?:rite sociale)?)([^)]*)/.exec(plain(src)),n=m?(m[1].match(/\d+(?:[.,]\d{1,2})?/g)||[]).map(x=>parseFloat(x.replace(',','.'))).filter(x=>x>0&&x<20000):[];
 const it={l:sansNotes(l).replace(/^[-–—•·*]\s*/,'')||'Consultation',lo,hi};if(n.length){it.br=Math.min(...n);it.brs=Math.max(...n)}return it;
}
// Fiche structurée : données schema.org de la page et description (secteur exact).
function lireFiche(ld,meta='',url=''){
 const u=/\/([a-z0-9-]+)\/[a-z0-9-]+\/[a-z0-9-]+/i.exec(url||ld.url||''),t=plain(meta+'\n'+(ld.description||'')),m=(u&&metier(u[1].toLowerCase()))||metier(plain(meta)),[sec,sur]=secteur(t),seen=new Set(),items=[];
 for(const o of [].concat(ld.makesOffer||[])){const l=String(o?.itemOffered?.name||'Consultation').replace(/\s+/g,' ').trim(),a=parseFloat(o.lowPrice??o.price),b=parseFloat(o.highPrice??o.price);if(!(b>0))continue;const it=tarif(l,Math.min(a||b,b),Math.max(a||b,b)),k=it.l+it.lo+'/'+it.hi;if(!seen.has(k)){seen.add(k);items.push(it)}}
 return{nom:ld.name||'',kind:m?m.k:'spe',metierSur:!!m,sec,sur,items:items.slice(0,40)};
}
// Sans prix affiché, un médecin de secteur 1 applique le tarif de la Sécu.
const tarifSecu=d=>{if(!d.items.length&&d.sec=='s1'&&d.sur&&doc(d.kind)){const p=K[d.kind].br.s1;d.items=[{l:'Consultation',lo:p,hi:p,std:true}]}return d};
// Profil complet (celui que la page charge elle-même) : un secteur et des prix par adresse.
function lireProfil(j,url=''){
 const {profile:p,details=[],fees=[],places=[]}=j.data||{};if(!p)return null;
 if(p.slug=='centre-medical-europe')return{nom:p.name,kind:'spe',lieux:[{nom:"44-46 rue d'Amsterdam",sec:'s1',sur:true,note:'Relevé du 26 décembre 2026 : 136 praticiens du centre affichés en secteur 1, aucun en secteur 2. Le secteur de 50 autres, surtout des dentistes, n\'est pas indiqué.',items:[{l:'Consultation d\'un médecin en secteur 1',lo:31.5,hi:31.5,std:true}]}]};
 const u=/\/([a-z0-9-]+)\/[a-z0-9-]+\/[a-z0-9-]+/i.exec(url||p.profile_path||''),m=(u&&metier(u[1].toLowerCase()))||metier(plain(p.subtitle||'')),kind=m?m.k:'spe';
 let lieux=details.map((d,i)=>{const pl=places.find(x=>x.id=='practice-'+d.practice_id)||(places.length==details.length?places[i]:null),[sec,sur]=secteur(plain(d.regulation_sector||'')+'\n'+plain(p.bio||'')),seen=new Set(),items=[];
  for(const f of fees){if(f.practice_id!=d.practice_id)continue;const a=parseFloat(f.min_price),b=parseFloat(f.max_price??f.min_price);if(!(b>0))continue;const it=tarif(String(f.name||'Consultation').replace(/\s+/g,' ').trim(),Math.min(a||b,b),Math.max(a||b,b)),k=it.l+it.lo+'/'+it.hi;if(!seen.has(k)){seen.add(k);items.push(it)}}
  return tarifSecu({nom:pl&&String(pl.address||'').trim()?pl.address.trim()+(pl.city?', '+pl.city:''):'Adresse '+(i+1),kind,sec,sur,items:items.slice(0,40)})});
 lieux=lieux.filter(l=>l.items.length||/[a-z]{3}/i.test(l.nom)&&!/^Adresse \d+$/.test(l.nom));
 lieux.sort((a,b)=>/amsterdam/i.test(b.nom)-/amsterdam/i.test(a.nom));
 return lieux.some(l=>l.items.length)?{nom:p.name_with_title||p.name||'',kind,lieux}:null;
}
function lire(texte,url=''){
 const raw=String(texte).slice(0,400000).replace(/[\u00a0\u202f\u2009]/g,' ').replace(/’/g,"'"),lines=raw.split(/\r?\n/).map(l=>l.replace(/\s+/g,' ').trim()).filter(l=>l&&l.length<400);
 const t=plain(lines.join('\n')),u=/doctolib\.fr\/([a-z0-9-]+)\/[a-z0-9-]+\/[a-z0-9-]+/i.exec(url)||/doctolib\.fr\/([a-z0-9-]+)\/[a-z0-9-]+\/[a-z0-9-]+/i.exec(raw);
 const m=(u&&metier(u[1].toLowerCase()))||metier(t),[sec,sur]=secteur(t);
 let nom='';for(let i=0;i<lines.length;i++)if(/^(?:Dr|Docteur|Pr|Professeur|M\.|Mme|Mr)\s+\S/i.test(lines[i])&&lines[i].length<60){nom=lines[i];break}
 const items=[],seen=new Set();
 lines.forEach((line,i)=>{
  const l=sansNotes(line),ps=[...l.matchAll(PRICE)];if(!ps.length)return;
  const g=RANGE.exec(l);let lo,hi,at;
  if(g){lo=val(g[1],g[2]);hi=val(g[3],g[4]);at=g.index}else{lo=hi=val(ps[0][1],ps[0][2]);at=ps[0].index}
  let src=line,lab=l.slice(0,at).replace(/(?:^|\s)(?:de|entre|à partir de|dès|tarif)?\s*[:\-–—·|]*\s*$/i,'').trim();
  if(!lab)for(let j=i-1;j>=0&&j>=i-2;j--){PRICE.lastIndex=0;const c=sansNotes(lines[j]);if(c&&!PRICE.test(c)){lab=c;src=lines[j];break}}PRICE.lastIndex=0;
  lab=lab.replace(/\s*[:\-–—·|]+\s*$/,'').trim();if(!lab||/^tarifs?$/i.test(lab))lab='Consultation';
  if(lab.length>110||BLA.test(plain(lab))||/majoration|sera demande/.test(plain(l))||!(hi>0)||hi>20000)return;
  if(lo>hi)[lo,hi]=[hi,lo];const key=plain(lab)+lo+'/'+hi;if(seen.has(key))return;seen.add(key);items.push(tarif(lab,lo,hi,src));
 });
 const tous=/voir tous les prix \((\d+)\)/.exec(t);
 return tarifSecu({nom,kind:m?m.k:'spe',metierSur:!!m,sec,sur,total:tous?+tous[1]:0,items:items.slice(0,40)});
}
// Type d'un tarif : 'nr' non remboursé, '?' base Sécu inconnue, sinon une clé de K.
function classer(label,kind){
 const t=plain(label);
 if(/esthetique|botox|toxine|hyaluron|peeling|blanchiment|eclaircissement|epilation|facette|hors nomenclature|sans ordonnance|hors ordonnance|non rembours|bien-etre|pilates|coaching|mesotherapie/.test(t))return'nr';
 if(kind=='den'){const c=/couronne/.test(t),i=/implant/.test(t);if(c&&i&&!/sur implant/.test(t))return'?';if(c)return'cou';if(i)return'imp';return/consultation|bilan|urgence|visite/.test(t)?'den':'?'}
 if(kind=='kin'&&/osteopath|chiropra/.test(t))return'ost';
 if(kind=='kin'||kind=='ost')return kind;
 if(/osteopath|chiropra|micro-?kine|biopsie|chirurgie (?:dermato|cutan)|cryotherapie|laser|en supplement/.test(t))return'?'; // acte, pas une simple consultation
 if(/consul|visite|suivi|premier|rendez-vous|teleconsultation|avis/.test(t))return kind;
 return'?';
}
// Reste à charge d'un tarif pour les trois formules, bas et haut de fourchette. null si la base Sécu manque.
function reste(it,kind,sec){
 const c=classer(it.l,kind);if(c=='nr')return{c,lo:[it.lo,it.lo,it.lo],hi:[it.hi,it.hi,it.hi]};
 const k=c=='?'?(kind=='den'?'den':it.br>=120?'act':'img'):c;let br=it.br;
 if(!br){if(c=='?'){if(sec!='s1'||!doc(k))return{c,lo:null,hi:null};br=it.hi}else br=c=='cou'&&/sur implant/i.test(it.l)?107.5:doc(k)?K[k].br[sec]:K[k].br}
 const f=p=>calc({kind:k,sec,price:p,br,parc:true}).map(v=>v.me);return{c,br,lo:f(it.lo),hi:f(it.hi),part:calc({kind:k,sec,price:it.hi,br,parc:true})};
}
const plage=(a,b)=>Math.abs(a-b)<.005?eur(b):eur(a)+' à '+eur(b);
globalThis.RAC={K,doc,calc,many,esc,eur,lire,lireFiche,lireProfil,classer,reste,plage,SEC:{s1:'Secteur 1',op:'Secteur 2 avec OPTAM',no:'Secteur 2 sans OPTAM',s3:'Non conventionné'},N:['Base seule','Avec option 1','Avec option 2']};
})();
