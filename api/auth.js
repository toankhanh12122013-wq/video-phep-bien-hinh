import { body, db, ipHash, signToken, validPin, verifyPin, verifyToken } from "./_auth.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const sql = db();
    const d = body(req);

    if (d.action === "pin") {
      const pin = String(d.pin || "").trim();
      if (!validPin(pin)) return res.status(400).json({ ok: false, error: "Mã PIN gồm 4 đến 6 chữ số." });
      const ip = ipHash(req);
      const recent = await sql`SELECT COUNT(*)::int AS n FROM pbh_pin_attempts
        WHERE ip_hash=${ip} AND thanh_cong=FALSE AND thoi_gian > now() - interval '10 minutes'`;
      if (recent[0].n >= 10) return res.status(429).json({ ok: false, error: "Em nhập sai PIN nhiều lần. Chờ 10 phút rồi thử lại nhé." });

      const classes = await sql`SELECT lop,pin_hash,pin_version FROM pbh_classes ORDER BY lop`;
      const found = classes.find((c) => verifyPin(pin, c.pin_hash));
      await sql`INSERT INTO pbh_pin_attempts(ip_hash,thanh_cong) VALUES (${ip},${!!found})`;
      if (!found) return res.status(401).json({ ok: false, error: "Mã PIN chưa đúng. Em kiểm tra lại mã PIN của lớp mình nhé." });

      const students = await sql`SELECT id,stt,ho_ten FROM pbh_students
        WHERE lop=${found.lop} AND dang_hoc=TRUE ORDER BY stt`;
      return res.json({
        ok: true,
        className: found.lop,
        token: signToken({ kind: "class", className: found.lop, pinVersion: found.pin_version }, 12 * 60 * 60),
        students: students.map((s) => ({ id: s.id, stt: s.stt, name: s.ho_ten })),
      });
    }

    if (d.action === "select") {
      const token = verifyToken(d.token, "class");
      if (!token) return res.status(401).json({ ok: false, error: "Phiên nhập PIN đã hết. Em nhập lại mã PIN của lớp nhé." });
      const classes = await sql`SELECT lop,pin_version FROM pbh_classes WHERE lop=${token.className}`;
      if (!classes.length || classes[0].pin_version !== token.pinVersion)
        return res.status(401).json({ ok: false, error: "Thầy vừa đổi mã PIN lớp. Em nhập mã PIN mới nhé." });
      const rows = await sql`SELECT id,lop,stt,ho_ten FROM pbh_students
        WHERE id=${String(d.studentId || "")} AND lop=${token.className} AND dang_hoc=TRUE`;
      if (!rows.length) return res.status(400).json({ ok: false, error: "Em chọn đúng tên của mình trong danh sách lớp nhé." });
      const s = rows[0];
      return res.json({
        ok: true,
        student: { id: s.id, className: s.lop, stt: s.stt, name: s.ho_ten },
        token: signToken({ kind: "student", studentId: s.id, className: s.lop, pinVersion: token.pinVersion }, 30 * 24 * 60 * 60),
      });
    }

    return res.status(400).json({ ok: false, error: "Yêu cầu chưa đúng." });
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e.message || e) });
  }
}
