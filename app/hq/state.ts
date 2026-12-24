export const tabs:Record<string,string>={overview:'Ringkasan',customers:'Pelanggan',subscriptions:'Langganan',finance:'Kewangan',nfc:'Kad NFC',analytics:'Analitik',support:'Sokongan',team:'Pasukan'}
export const roles:Record<string,string[]>={admin:Object.keys(tabs),finance:['overview','customers','subscriptions','finance'],support:['customers','nfc','analytics','support']}
export function seed(today:string){
const date=(n:number)=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10)
const customers=['Kopi Rimbun','Dapur Nuri','Warung Padi','Selera Timur','Kafe Bayu','Roti & Rempah','Kopi Sore','Kedai Seri','Saji Kota','Rumah Lada','Kopi Pasar','Bistro Sena'].map((name,i)=>{
const outlets=i===0?3:i===3?2:1
return {id:'C'+(101+i),name,outlets,plan:['pro','smart','lite'][i%3],monthly:[99,69,29][i%3]*outlets,status:[4,7].includes(i)?'trial':[5,9].includes(i)?'expired':'active',expires:date([3,20,5,18,7,-9,14,12,2,-16,28,23][i]),since:date(-[128,88,43,101,7,87,14,2,26,156,60,39][i]),last:date(-[0,2,13,0,5,21,1,1,10,34,24,2][i]),orders:[1540,380,51,892,9,28,108,8,35,0,15,120][i]}})
return {today,customers,payments:customers.filter(x=>x.status!=='trial').map((x,i)=>({id:'INV-'+(310+i),customer:x.id,amount:x.monthly,status:x.status==='expired'?'overdue':i===2?'pending':'paid',date:date(-i-1)})),stock:168,shipments:[{id:'N001',customer:'C101',qty:25,status:'pending',tracking:''},{id:'N002',customer:'C102',qty:12,status:'sent',tracking:'DEMO-431'}],tickets:[{id:'T001',customer:'C103',title:'Kod QR meja 8 sukar diimbas',priority:'high',status:'open'},{id:'T002',customer:'C105',title:'Panduan tambah kategori menu',priority:'normal',status:'working'}],team:[{id:'A1',name:'Pemilik HQ',role:'admin',active:true},{id:'A2',name:'Nadia',role:'finance',active:true},{id:'A3',name:'Farid',role:'support',active:true}],logs:[{id:'L0',date:today,text:'Sesi latihan HQ dimulakan'}],requests:[]}
}
export function change(state:any,actor:string,action:string,p:any){
 const d=structuredClone(state),user=d.team.find((x:any)=>x.id===actor&&x.active)
 const check=(ok:any)=>{if(!ok)throw Error('Semak maklumat dan akses anda.')}
 check(user)
 const id=String(d.logs.length+100),client=d.customers.find((x:any)=>x.id===p.customer)
 const valid=(v:string,n:number)=>typeof v==='string'&&v.trim()&&v.length<=n
 let log=''
 if(action==='request'){
 check(client&&valid(p.kind,100)&&typeof p.note==="string"&&p.note.length<=1000)
 d.requests.unshift({id,customer:p.customer,kind:p.kind,note:p.note,by:actor,status:'Draf'})
 log=p.kind+' · '+client.name
 }else if(action==='review'){
 const row=d.requests.find((x:any)=>x.id===p.id)
 check(user.role==='admin'&&row?.status==='Draf'&&['Disemak','Ditolak'].includes(p.status))
 row.status=p.status;log='Draf '+p.id+' · '+p.status
 }else if(action==='staff'){
 const x=d.team.find((x:any)=>x.id===p.id)
 check(user.id===d.team[0].id&&x&&x!==d.team[0]&&Object.hasOwn(roles,p.role)&&typeof p.active==='boolean')
 Object.assign(x,{role:p.role,active:p.active});log=x.name+' · '+p.role+(p.active?' aktif':' digantung')
 }else{
 check(['admin','support'].includes(user.role))
 if(action==='stock'||action==='shipNew'){
 check(Number.isInteger(p.qty)&&p.qty>0&&p.qty<=99999)
 if(action==='stock'){d.stock+=p.qty;log='Stok masuk +'+p.qty}
 else{check(client&&p.qty<=d.stock);d.stock-=p.qty;d.shipments.unshift({id:'N'+id,customer:p.customer,qty:p.qty,status:'pending',tracking:''});log='Tempahan NFC · '+client.name+' × '+p.qty}
 }else if(action==='ship'){
 const x=d.shipments.find((x:any)=>x.id===p.id)
 check(x&&((x.status==='pending'&&p.status==='sent'&&valid(p.tracking,64))||(x.status==='sent'&&p.status==='delivered')))
 if(p.status==='sent')x.tracking=p.tracking
 x.status=p.status;log=x.id+' · '+p.status
 }else if(action==='ticketNew'){
 check(client&&valid(p.title,160)&&['normal','high'].includes(p.priority))
 d.tickets.unshift({id:'T'+id,title:p.title,priority:p.priority,status:'open',customer:p.customer});log='Tiket · '+p.title
 }else if(action==='ticket'){
 const x=d.tickets.find((x:any)=>x.id===p.id);check(x&&['open','working','closed'].includes(p.status));x.status=p.status;log=x.id+' · '+p.status
 }else check(false)}
 d.logs.unshift({id:'L'+id,date:d.today,text:user.name+' · '+log});return d
}
