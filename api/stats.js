import { body, db, hashPin, validPin } from "./_auth.js";
export default async function handler(req,res){
 if(req.method!=="POST")return res.status(405).json({ok:false,error:"Method not allowed"});
 try{
  if(!process.env.TEACHER_PASSWORD)return res.status(500).json({ok:false,error:"Chưa đặt TEACHER_PASSWORD trên Vercel"});
  const d=body(req);
  if(d.password!==process.env.TEACHER_PASSWORD)return res.status(401).json({ok:false,error:"Sai mật khẩu giáo viên"});
  const sql=db();
  if(d.action==="setPin"){
   const className=String(d.className||""), pin=String(d.pin||"").trim();
   if(!validPin(pin))return res.status(400).json({ok:false,error:"Mã PIN mới gồm 4 đến 6 chữ số."});
   const rows=await sql`UPDATE pbh_classes SET pin_hash=${hashPin(pin)},pin_version=pin_version+1,cap_nhat=now()
    WHERE lop=${className} RETURNING lop`;
   if(!rows.length)return res.status(404).json({ok:false,error:"Không tìm thấy lớp này."});
   return res.json({ok:true,className,message:"Đã đổi mã PIN lớp "+className+". Mã PIN cũ không dùng được nữa."});
  }
  const classes=await sql`SELECT c.lop,COUNT(s.id)::int AS so_hoc_sinh FROM pbh_classes c
   LEFT JOIN pbh_students s ON s.lop=c.lop AND s.dang_hoc=TRUE GROUP BY c.lop ORDER BY c.lop`;
  const students=await sql`SELECT id,lop,stt,ho_ten FROM pbh_students WHERE dang_hoc=TRUE ORDER BY lop,stt`;
  const rows=await sql`SELECT e.thoi_gian,e.ma_phien,e.hoc_sinh_id,e.ho_ten,e.lop,e.su_kien,e.bai,e.ten_bai,e.chi_tiet,
   e.dung,e.diem,e.phan_tram_xem,e.giay_xem,s.stt FROM pbh_events e
   LEFT JOIN pbh_students s ON s.id=e.hoc_sinh_id ORDER BY e.thoi_gian ASC LIMIT 50000`;
  return res.json({ok:true,
   classes:classes.map(c=>({className:c.lop,studentCount:c.so_hoc_sinh})),
   students:students.map(s=>({id:s.id,className:s.lop,stt:s.stt,name:s.ho_ten})),
   events:rows.map(r=>({time:r.thoi_gian,session:r.ma_phien,studentId:r.hoc_sinh_id,stt:r.stt,name:r.ho_ten,className:r.lop,
    type:r.su_kien,lesson:r.bai,lessonTitle:r.ten_bai,detail:r.chi_tiet,correct:r.dung,score:r.diem,percent:r.phan_tram_xem,seconds:r.giay_xem}))});
 }catch(e){return res.status(500).json({ok:false,error:String(e.message||e)})}
}
