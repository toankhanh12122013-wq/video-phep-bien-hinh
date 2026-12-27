import { neon } from "@neondatabase/serverless";
export default async function handler(req,res){
 if(req.method!=="POST") return res.status(405).json({ok:false,error:"Method not allowed"});
 if(!process.env.DATABASE_URL||!process.env.TEACHER_PASSWORD)
   return res.status(500).json({ok:false,error:"Chưa đặt DATABASE_URL hoặc TEACHER_PASSWORD trên Vercel"});
 const d=typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});
 if(d.password!==process.env.TEACHER_PASSWORD) return res.status(401).json({ok:false,error:"Sai mật khẩu giáo viên"});
 try{
  const sql=neon(process.env.DATABASE_URL);
  const rows=await sql`SELECT thoi_gian,ma_phien,ho_ten,lop,su_kien,bai,ten_bai,chi_tiet,dung,diem,phan_tram_xem,giay_xem
   FROM pbh_events ORDER BY thoi_gian ASC LIMIT 50000`;
  const events=rows.map(r=>({time:r.thoi_gian,session:r.ma_phien,name:r.ho_ten,className:r.lop,type:r.su_kien,
   lesson:r.bai,lessonTitle:r.ten_bai,detail:r.chi_tiet,correct:r.dung,score:r.diem,percent:r.phan_tram_xem,seconds:r.giay_xem}));
  res.json({ok:true,events});
 }catch(e){res.status(500).json({ok:false,error:String(e.message||e)})}
}
