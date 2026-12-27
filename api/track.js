import { body, db, verifyToken } from "./_auth.js";
const TYPES=new Set(["bat_dau","mo_bai","cau_dung","phieu_cau","phieu_xong","phieu_lam_lai","xem_video","xem_tien_do","xem_xong"]);
const num=(v,min,max)=>{const n=Number(v);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):null};
export default async function handler(req,res){
 if(req.method!=="POST")return res.status(405).json({ok:false,error:"Method not allowed"});
 try{
  const auth=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
  const token=verifyToken(auth,"student");
  if(!token)return res.status(401).json({ok:false,error:"Em nhập lại mã PIN lớp và chọn đúng tên của mình nhé."});
  const sql=db();
  const rows=await sql`SELECT s.id,s.lop,s.stt,s.ho_ten,c.pin_version FROM pbh_students s
   JOIN pbh_classes c ON c.lop=s.lop WHERE s.id=${token.studentId} AND s.lop=${token.className} AND s.dang_hoc=TRUE`;
  if(!rows.length||rows[0].pin_version!==token.pinVersion)
   return res.status(401).json({ok:false,error:"Thầy vừa đổi mã PIN lớp. Em nhập mã PIN mới và chọn lại tên nhé."});
  const student=rows[0], d=body(req);
  const events=(Array.isArray(d.events)?d.events:[d]).slice(0,100).filter(x=>TYPES.has(x.type));
  for(const x of events){
   const when=new Date(x.time||Date.now());
   const safeTime=Number.isNaN(when.getTime())||Math.abs(Date.now()-when.getTime())>31*864e5?new Date().toISOString():when.toISOString();
   const lesson=num(x.lesson,1,7);
   await sql`INSERT INTO pbh_events(thoi_gian,ma_phien,hoc_sinh_id,ho_ten,lop,su_kien,bai,ten_bai,chi_tiet,dung,diem,phan_tram_xem,giay_xem)
    VALUES(${safeTime},${String(x.session||"").slice(0,80)},${student.id},${student.ho_ten},${student.lop},${x.type},
    ${lesson?Math.round(lesson):null},${String(x.lessonTitle||"").slice(0,120)},${String(x.detail||"").slice(0,300)},
    ${x.correct===true?1:(x.correct===false?0:null)},${num(x.score,0,10)},${num(x.percent,0,100)},${num(x.seconds,0,86400)})`;
  }
  return res.json({ok:true,n:events.length});
 }catch(e){return res.status(500).json({ok:false,error:String(e.message||e)})}
}
