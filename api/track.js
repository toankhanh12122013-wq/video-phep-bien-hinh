import { neon } from "@neondatabase/serverless";
export default async function handler(req,res){
 if(req.method!=="POST") return res.status(405).json({ok:false,error:"Method not allowed"});
 if(!process.env.DATABASE_URL) return res.status(500).json({ok:false,error:"Chưa đặt DATABASE_URL"});
 try{
  const sql=neon(process.env.DATABASE_URL);
  const d=typeof req.body==="string"?JSON.parse(req.body):req.body;
  const events=(d.events||[d]).slice(0,100);
  for(const x of events){
   await sql`INSERT INTO pbh_events(thoi_gian,ma_phien,ho_ten,lop,su_kien,bai,ten_bai,chi_tiet,dung,diem,phan_tram_xem,giay_xem)
   VALUES(${x.time||new Date().toISOString()},${x.session||""},${String(x.name||"").slice(0,120)},${String(x.className||"").slice(0,40)},
   ${x.type||""},${x.lesson||null},${x.lessonTitle||""},${String(x.detail||"").slice(0,300)},
   ${x.correct===true?1:(x.correct===false?0:null)},${x.score??null},${x.percent??null},${x.seconds??null})`;
  }
  res.json({ok:true,n:events.length});
 }catch(e){res.status(500).json({ok:false,error:String(e.message||e)})}
}
